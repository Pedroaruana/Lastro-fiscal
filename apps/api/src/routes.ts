import { isValidCnpj, onlyDigits, parseNfe, ParseError, parseOfx, reconcile, type BankTx, type FiscalDoc } from '@lastro/engine'
import type { FastifyInstance } from 'fastify'
import { DOMParser } from 'linkedom'
import type pg from 'pg'
import { asOffice, audit } from './db.ts'

const uuid = { type: 'string', format: 'uuid' } as const
const params = { type: 'object', required: ['id'], properties: { id: uuid } } as const

type IdParams = { Params: { id: string } }

const notFound = { error: 'empresa não encontrada' }

const findCompany = async (db: pg.PoolClient, id: string) =>
  (await db.query<{ id: string; name: string; cnpj: string }>('select id, name, cnpj from companies where id = $1', [id])).rows[0]

const readNfe = (body: unknown) => {
  if (typeof body !== 'string' || !body.trim()) throw new ParseError('envie o XML no corpo, com content-type application/xml')
  // Sem DTD: evita entidades externas e expansão de entidades.
  if (/<!DOCTYPE|<!ENTITY/i.test(body)) throw new ParseError('XML com DOCTYPE não é aceito')
  return parseNfe(body, new DOMParser() as unknown as Parameters<typeof parseNfe>[1])
}

export const routes = async (app: FastifyInstance, { pool }: { pool: pg.Pool }) => {
  app.get('/companies', async request =>
    asOffice(pool, request.officeId, async db => (await db.query('select id, name, cnpj, created_at from companies order by name')).rows)
  )

  app.post<{ Body: { name: string; cnpj: string } }>(
    '/companies',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name', 'cnpj'],
          additionalProperties: false,
          properties: { name: { type: 'string', minLength: 2, maxLength: 120 }, cnpj: { type: 'string', maxLength: 18 } }
        }
      }
    },
    async (request, reply) => {
      const cnpj = onlyDigits(request.body.cnpj)
      if (!isValidCnpj(cnpj)) return reply.code(422).send({ error: 'CNPJ inválido' })
      const company = await asOffice(pool, request.officeId, async db => {
        const { rows } = await db.query('insert into companies (office_id, name, cnpj) values ($1, $2, $3) returning id, name, cnpj', [
          request.officeId,
          request.body.name.trim(),
          cnpj
        ])
        await audit(db, request.officeId, 'api', 'cadastrou empresa', request.body.name.trim())
        return rows[0]
      })
      return reply.code(201).send(company)
    }
  )

  app.post<IdParams>('/companies/:id/documents', { schema: { params } }, async (request, reply) => {
    const nfe = readNfe(request.body)
    const result = await asOffice(pool, request.officeId, async db => {
      const company = await findCompany(db, request.params.id)
      if (!company) return null
      if (nfe.issuerCnpj !== company.cnpj && nfe.recipientCnpj !== company.cnpj) return 'alheia' as const
      const { rows } = await db.query(
        `insert into documents (office_id, company_id, access_key, number, issued_at, issuer_cnpj, issuer_name, recipient_cnpj, recipient_name, amount)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id, number, amount, status`,
        [
          request.officeId,
          company.id,
          nfe.id,
          nfe.number,
          nfe.issuedAt,
          nfe.issuerCnpj,
          nfe.issuerName,
          nfe.recipientCnpj,
          nfe.recipientName,
          nfe.amount
        ]
      )
      await audit(db, request.officeId, 'api', 'recebeu documento', `NF-e ${nfe.number}`)
      return rows[0]
    })
    if (!result) return reply.code(404).send(notFound)
    if (result === 'alheia') return reply.code(422).send({ error: 'a nota não é desta empresa (CNPJ não confere)' })
    return reply.code(201).send(result)
  })

  app.post<IdParams>('/companies/:id/statements', { schema: { params } }, async (request, reply) => {
    const txs = parseOfx(typeof request.body === 'string' ? request.body : '')
    const result = await asOffice(pool, request.officeId, async db => {
      if (!(await findCompany(db, request.params.id))) return null
      let imported = 0
      for (const t of txs) {
        const r = await db.query(
          `insert into bank_transactions (office_id, company_id, fitid, posted_at, amount, memo) values ($1, $2, $3, $4, $5, $6)
           on conflict (office_id, company_id, fitid) do nothing`,
          [request.officeId, request.params.id, t.id, t.postedAt, t.amount, t.memo]
        )
        imported += r.rowCount ?? 0
      }
      await audit(db, request.officeId, 'api', 'importou extrato', request.params.id, `${imported} lançamentos novos`)
      return { received: txs.length, imported }
    })
    return result ? reply.code(201).send(result) : reply.code(404).send(notFound)
  })

  app.post<IdParams>('/companies/:id/reconcile', { schema: { params } }, async (request, reply) => {
    const summary = await asOffice(pool, request.officeId, async db => {
      // Trava a empresa: duas conciliações simultâneas não disputam os mesmos lançamentos.
      const company = (await db.query<{ id: string; cnpj: string }>('select id, cnpj from companies where id = $1 for update', [request.params.id]))
        .rows[0]
      if (!company) return null
      const docs = (
        await db.query<FiscalDoc>(
          `select id, number, issued_at as "issuedAt", issuer_cnpj as "issuerCnpj", issuer_name as "issuerName",
                  recipient_cnpj as "recipientCnpj", recipient_name as "recipientName", amount
           from documents where company_id = $1 order by issued_at, number`,
          [company.id]
        )
      ).rows
      const txs = (
        await db.query<BankTx>(
          'select id, posted_at as "postedAt", amount, memo from bank_transactions where company_id = $1 order by posted_at, id',
          [company.id]
        )
      ).rows
      const { matches, orphanTxs } = reconcile(docs, txs, company.cnpj)
      for (const m of matches) {
        await db.query('update documents set status = $2, tx_id = $3, score = $4, diff = $5, reason = $6 where id = $1', [
          m.doc.id,
          m.status,
          m.tx?.id ?? null,
          m.score,
          m.diff,
          m.reason
        ])
      }
      const count = (s: string) => matches.filter(m => m.status === s).length
      const result = {
        conciliado: count('conciliado'),
        divergente: count('divergente'),
        pendente: count('pendente'),
        lancamentosSemNota: orphanTxs.length
      }
      await audit(db, request.officeId, 'motor', 'conciliou empresa', company.id, JSON.stringify(result))
      return result
    })
    return summary ?? reply.code(404).send(notFound)
  })

  app.get<{ Querystring: { status?: string; company_id?: string; limit: number } }>(
    '/documents',
    {
      schema: {
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: {
            status: { type: 'string', enum: ['recebido', 'conciliado', 'divergente', 'pendente'] },
            company_id: uuid,
            limit: { type: 'integer', minimum: 1, maximum: 200, default: 50 }
          }
        }
      }
    },
    async request =>
      asOffice(pool, request.officeId, async db => {
        const { status = null, company_id = null, limit } = request.query
        const { rows } = await db.query(
          `select id, company_id, number, issued_at, issuer_name, recipient_name, amount, status, diff, score, reason
           from documents
           where ($1::text is null or status = $1) and ($2::uuid is null or company_id = $2)
           order by created_at desc limit $3`,
          [status, company_id, limit]
        )
        return rows
      })
  )

  app.get('/audit', async request =>
    asOffice(pool, request.officeId, async db => (await db.query('select actor, action, target, detail, at from audit_events order by id desc limit 100')).rows)
  )
}
