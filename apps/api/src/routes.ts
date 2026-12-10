import { onlyDigits } from '@lastro/engine'
import type { FastifyInstance } from 'fastify'
import type pg from 'pg'
import { asOffice, audit } from './db.ts'
import { findCompany, importStatement, insertDocument, readNfe, reconcileCompany } from './ingest.ts'
import { drain, enqueue } from './queue.ts'

const uuid = { type: 'string', format: 'uuid' } as const
const params = { type: 'object', required: ['id'], properties: { id: uuid } } as const

type IdParams = { Params: { id: string } }

const notFound = { error: 'empresa não encontrada' }

export const routes = async (app: FastifyInstance, { pool, inlineQueue }: { pool: pg.Pool; inlineQueue: boolean }) => {
  const companyColumns = 'id, name, cnpj, bank, regime, contact, contact_email, created_at'
  const companyBody = {
    type: 'object',
    required: ['name', 'cnpj'],
    additionalProperties: false,
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 120 },
      cnpj: { type: 'string', maxLength: 18 },
      bank: { type: 'string', maxLength: 60 },
      regime: { type: 'string', maxLength: 40 },
      contact: { type: 'string', maxLength: 120 },
      contact_email: { type: 'string', maxLength: 200 }
    }
  } as const
  type CompanyBody = { name: string; cnpj: string; bank?: string; regime?: string; contact?: string; contact_email?: string }
  const companyValues = (b: CompanyBody, cnpj: string) => [
    b.name.trim(),
    cnpj,
    b.bank ?? 'Não informado',
    b.regime ?? 'Simples Nacional',
    b.contact ?? '',
    b.contact_email ?? ''
  ]

  app.put<{ Body: { name: string; cnpj: string } }>(
    '/office',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name', 'cnpj'],
          additionalProperties: false,
          properties: { name: { type: 'string', minLength: 2, maxLength: 120 }, cnpj: { type: 'string', maxLength: 30 } }
        }
      }
    },
    async request =>
      asOffice(pool, request.officeId, async db => {
        const { rows } = await db.query<{ name: string; cnpj: string }>('update offices set name = $2, cnpj = $3 where id = $1 returning name, cnpj', [
          request.officeId,
          request.body.name.trim(),
          onlyDigits(request.body.cnpj)
        ])
        await audit(db, request.officeId, 'usuário', 'atualizou o escritório', rows[0]!.name)
        return rows[0]
      })
  )

  app.get('/me', async request =>
    asOffice(pool, request.officeId, async db => {
      const office = (await db.query<{ name: string }>('select name from offices where id = $1', [request.officeId])).rows[0]
      const user = request.userId
        ? (await db.query('select name, email, totp_enabled from users where id = $1', [request.userId])).rows[0]
        : null
      return { office: office?.name ?? '', user }
    })
  )

  app.get('/companies', async request =>
    asOffice(pool, request.officeId, async db => (await db.query(`select ${companyColumns} from companies order by name`)).rows)
  )

  app.put<{ Params: { id: string }; Body: CompanyBody }>('/companies/:id', { schema: { params, body: companyBody } }, async (request, reply) => {
    const cnpj = onlyDigits(request.body.cnpj)
    if (cnpj.length !== 14) return reply.code(422).send({ error: 'o CNPJ tem 14 números' })
    const company = await asOffice(pool, request.officeId, async db => {
      const { rows } = await db.query(
        `update companies set name = $2, cnpj = $3, bank = $4, regime = $5, contact = $6, contact_email = $7
         where id = $1 returning ${companyColumns}`,
        [request.params.id, ...companyValues(request.body, cnpj)]
      )
      if (rows[0]) await audit(db, request.officeId, 'usuário', 'editou empresa', rows[0].name)
      return rows[0]
    })
    return company ?? reply.code(404).send(notFound)
  })

  app.get('/transactions', async request =>
    asOffice(pool, request.officeId, async db =>
      (await db.query('select id, company_id, posted_at, amount, memo from bank_transactions order by posted_at desc limit 2000')).rows
    )
  )

  app.post<{ Params: { id: string }; Body: { status: 'aprovado' | 'rejeitado'; note?: string } }>(
    '/documents/:id/decision',
    {
      schema: {
        params,
        body: {
          type: 'object',
          required: ['status'],
          additionalProperties: false,
          properties: { status: { type: 'string', enum: ['aprovado', 'rejeitado'] }, note: { type: 'string', maxLength: 500 } }
        }
      }
    },
    async (request, reply) => {
      const doc = await asOffice(pool, request.officeId, async db => {
        const { rows } = await db.query('update documents set status = $2 where id = $1 returning id, number, kind, status', [
          request.params.id,
          request.body.status
        ])
        if (rows[0]) {
          const verb = request.body.status === 'aprovado' ? 'aprovou conciliação' : 'rejeitou conciliação'
          await audit(db, request.officeId, 'usuário', verb, `${rows[0].kind} ${rows[0].number}`, request.body.note)
        }
        return rows[0]
      })
      return doc ?? reply.code(404).send({ error: 'documento não encontrado' })
    }
  )

  app.post<{ Body: CompanyBody }>(
    '/companies',
    { schema: { body: companyBody } },
    async (request, reply) => {
      const cnpj = onlyDigits(request.body.cnpj)
      if (cnpj.length !== 14) return reply.code(422).send({ error: 'o CNPJ tem 14 números' })
      const company = await asOffice(pool, request.officeId, async db => {
        const { rows } = await db.query(
          `insert into companies (office_id, name, cnpj, bank, regime, contact, contact_email)
           values ($1, $2, $3, $4, $5, $6, $7) returning ${companyColumns}`,
          [request.officeId, ...companyValues(request.body, cnpj)]
        )
        await audit(db, request.officeId, 'api', 'cadastrou empresa', request.body.name.trim())
        return rows[0]
      })
      return reply.code(201).send(company)
    }
  )

  app.post<IdParams>('/companies/:id/documents', { schema: { params } }, async (request, reply) => {
    const nfe = readNfe(request.body)
    const doc = await asOffice(pool, request.officeId, async db => {
      const company = await findCompany(db, request.params.id)
      return company ? insertDocument(db, request.officeId, company, nfe) : null
    })
    return doc ? reply.code(201).send(doc) : reply.code(404).send(notFound)
  })

  app.post<IdParams>('/companies/:id/statements', { schema: { params } }, async (request, reply) => {
    const ofx = typeof request.body === 'string' ? request.body : ''
    const result = await asOffice(pool, request.officeId, async db =>
      (await findCompany(db, request.params.id)) ? importStatement(db, request.officeId, request.params.id, ofx) : null
    )
    return result ? reply.code(201).send(result) : reply.code(404).send(notFound)
  })

  app.post<IdParams>('/companies/:id/reconcile', { schema: { params } }, async (request, reply) => {
    const summary = await asOffice(pool, request.officeId, db => reconcileCompany(db, request.officeId, request.params.id))
    return summary ?? reply.code(404).send(notFound)
  })

  // Entrada assíncrona (n8n, e-mail): o arquivo vai para a fila e a resposta sai na hora.
  app.post<{ Querystring: { company_id?: string } }>(
    '/inbox',
    { schema: { querystring: { type: 'object', additionalProperties: false, properties: { company_id: uuid } } } },
    async (request, reply) => {
      const body = typeof request.body === 'string' ? request.body : ''
      if (!body.trim()) return reply.code(422).send({ error: 'envie o XML da NF-e ou o extrato OFX no corpo' })
      const kind = body.includes('<STMTTRN>') ? 'ofx' : 'nfe'
      const companyId = request.query.company_id ?? null
      if (kind === 'ofx' && !companyId) return reply.code(422).send({ error: 'informe company_id para enviar extrato' })
      const id = await asOffice(pool, request.officeId, db => enqueue(db, request.officeId, kind, body, companyId))
      // Sem worker dedicado (função serverless), processa a fila antes de responder.
      if (inlineQueue) await drain(pool, 5)
      return reply.code(202).send({ id, status: 'queued' })
    }
  )

  app.get('/jobs', async request =>
    asOffice(pool, request.officeId, async db =>
      (await db.query('select id, kind, status, attempts, result, created_at, finished_at from jobs order by created_at desc limit 50')).rows
    )
  )

  app.get<{ Querystring: { status?: string; company_id?: string; limit: number } }>(
    '/documents',
    {
      schema: {
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: {
            status: { type: 'string', enum: ['recebido', 'conciliado', 'divergente', 'pendente', 'aprovado', 'rejeitado'] },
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
          `select id, company_id, number, kind, source, issued_at, issuer_cnpj, issuer_name, recipient_name, amount, status, tx_id,
                  diff, score, reason, created_at
           from documents
           where ($1::text is null or status = $1) and ($2::uuid is null or company_id = $2)
           order by created_at desc limit $3`,
          [status, company_id, limit]
        )
        return rows
      })
  )

  app.get('/audit', async request =>
    asOffice(pool, request.officeId, async db => (await db.query('select id, actor, action, target, detail, at from audit_events order by id desc limit 200')).rows)
  )
}
