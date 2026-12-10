import { parseNfe, ParseError, parseOfx, reconcile, type BankTx, type FiscalDoc, type Match } from '@lastro/engine'
import { DOMParser } from 'linkedom'
import type pg from 'pg'
import { audit } from './db.ts'

/** Erro que não adianta repetir: o arquivo ou o destino estão errados. */
export class IngestError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const readNfe = (body: unknown) => {
  if (typeof body !== 'string' || !body.trim()) throw new ParseError('envie o XML no corpo, com content-type application/xml')
  // Sem DTD: evita entidades externas e expansão de entidades.
  if (/<!DOCTYPE|<!ENTITY/i.test(body)) throw new ParseError('XML com DOCTYPE não é aceito')
  return parseNfe(body, new DOMParser() as unknown as Parameters<typeof parseNfe>[1])
}

type Company = { id: string; cnpj: string }

export const findCompany = async (db: pg.PoolClient, id: string) =>
  (await db.query<Company>('select id, cnpj from companies where id = $1', [id])).rows[0]

/** Descobre a empresa pela nota: o emitente ou o destinatário precisa ser cliente do escritório. */
export const companyForNfe = async (db: pg.PoolClient, nfe: FiscalDoc) =>
  (
    await db.query<Company>('select id, cnpj from companies where cnpj = any($1::text[]) order by created_at limit 1', [
      [nfe.issuerCnpj, nfe.recipientCnpj]
    ])
  ).rows[0]

export const insertDocument = async (
  db: pg.PoolClient,
  officeId: string,
  company: Company,
  nfe: FiscalDoc,
  source = 'api'
) => {
  if (nfe.issuerCnpj !== company.cnpj && nfe.recipientCnpj !== company.cnpj)
    throw new IngestError(422, 'a nota não é desta empresa (CNPJ não confere)')
  const { rows } = await db.query<{ id: string; number: string; amount: number; status: string }>(
    `insert into documents (office_id, company_id, access_key, number, issued_at, issuer_cnpj, issuer_name, recipient_cnpj, recipient_name, amount, source)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id, number, amount, status`,
    [officeId, company.id, nfe.id, nfe.number, nfe.issuedAt, nfe.issuerCnpj, nfe.issuerName, nfe.recipientCnpj, nfe.recipientName, nfe.amount, source]
  )
  await audit(db, officeId, 'api', 'recebeu documento', `NF-e ${nfe.number}`)
  return rows[0]!
}

export const importStatement = async (db: pg.PoolClient, officeId: string, companyId: string, ofx: string) => {
  const txs = parseOfx(ofx)
  let imported = 0
  for (const t of txs) {
    const r = await db.query(
      `insert into bank_transactions (office_id, company_id, fitid, posted_at, amount, memo) values ($1, $2, $3, $4, $5, $6)
       on conflict (office_id, company_id, fitid) do nothing`,
      [officeId, companyId, t.id, t.postedAt, t.amount, t.memo]
    )
    imported += r.rowCount ?? 0
  }
  await audit(db, officeId, 'api', 'importou extrato', companyId, `${imported} lançamentos novos`)
  return { received: txs.length, imported }
}

/** Grava todos os resultados num único UPDATE, em vez de uma ida ao banco por documento. */
export const saveMatches = (db: pg.PoolClient, matches: Match[]) =>
  db.query(
    `update documents d set status = u.status, tx_id = u.tx_id, score = u.score, diff = u.diff, reason = u.reason
     from unnest($1::uuid[], $2::text[], $3::uuid[], $4::numeric[], $5::numeric[], $6::text[])
       as u(id, status, tx_id, score, diff, reason)
     where d.id = u.id`,
    [
      matches.map(m => m.doc.id),
      matches.map(m => m.status),
      matches.map(m => m.tx?.id ?? null),
      matches.map(m => m.score),
      matches.map(m => m.diff),
      matches.map(m => m.reason)
    ]
  )

export const reconcileCompany = async (db: pg.PoolClient, officeId: string, companyId: string) => {
  // Trava a empresa: duas conciliações simultâneas não disputam os mesmos lançamentos.
  const company = (await db.query<Company>('select id, cnpj from companies where id = $1 for update', [companyId])).rows[0]
  if (!company) return null
  const docs = (
    await db.query<FiscalDoc>(
      `select id, number, issued_at as "issuedAt", issuer_cnpj as "issuerCnpj", issuer_name as "issuerName",
              recipient_cnpj as "recipientCnpj", recipient_name as "recipientName", amount
       from documents where company_id = $1 and status not in ('aprovado', 'rejeitado') order by issued_at, number`,
      [company.id]
    )
  ).rows
  const txs = (
    await db.query<BankTx>(
      `select id, posted_at as "postedAt", amount, memo from bank_transactions
       where company_id = $1
         and id not in (select tx_id from documents where tx_id is not null and status in ('aprovado', 'rejeitado'))
       order by posted_at, id`,
      [company.id]
    )
  ).rows
  const { matches, orphanTxs } = reconcile(docs, txs, company.cnpj)
  await saveMatches(db, matches)
  const count = (s: string) => matches.filter(m => m.status === s).length
  const result = {
    conciliado: count('conciliado'),
    divergente: count('divergente'),
    pendente: count('pendente'),
    lancamentosSemNota: orphanTxs.length
  }
  await audit(db, officeId, 'motor', 'conciliou empresa', company.id, JSON.stringify(result))
  return result
}
