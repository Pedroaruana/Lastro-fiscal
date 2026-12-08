// Popula a conta pública de demonstração com os mesmos dados que o site mostra sem login.
import { randomBytes } from 'node:crypto'
import pg from 'pg'
import { COMPANIES, INITIAL_DOCS, INITIAL_TXS } from '../../web/src/data/mock.ts'
import { DEMO_EMAIL } from '../src/auth.ts'
import { hashPassword } from '../src/password.ts'

export const seedDemo = async (url: string) => {
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    await client.query('begin')
    await client.query('delete from offices where id in (select office_id from users where email = $1)', [DEMO_EMAIL])
    const created = await client.query<{ user_id: string; office_id: string }>('select * from auth_create_account($1, $2, $3, $4)', [
      'Silva Contabilidade (demonstração)',
      DEMO_EMAIL,
      'Marina Costa',
      await hashPassword(randomBytes(32).toString('hex'))
    ])
    const office = created.rows[0]!.office_id

    const companyIds = new Map<string, string>()
    for (const c of COMPANIES) {
      const { rows } = await client.query<{ id: string }>(
        `insert into companies (office_id, name, cnpj, bank, regime, contact, contact_email)
         values ($1, $2, $3, $4, $5, $6, $7) returning id`,
        [office, c.name, c.cnpj, c.bank, c.regime, c.contact, c.contactEmail]
      )
      companyIds.set(c.id, rows[0]!.id)
    }

    const txIds = new Map<string, string>()
    for (const t of INITIAL_TXS) {
      const { rows } = await client.query<{ id: string }>(
        'insert into bank_transactions (office_id, company_id, fitid, posted_at, amount, memo) values ($1, $2, $3, $4, $5, $6) returning id',
        [office, companyIds.get(t.companyId), t.id, t.postedAt, t.amount, t.memo]
      )
      txIds.set(t.id, rows[0]!.id)
    }

    for (const d of INITIAL_DOCS) {
      const company = COMPANIES.find(c => c.id === d.companyId)!
      const out = d.direction === 'saida'
      await client.query(
        `insert into documents (office_id, company_id, access_key, number, kind, source, issued_at, issuer_cnpj, issuer_name,
           recipient_cnpj, recipient_name, amount, status, tx_id, score, diff, reason, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
        [
          office,
          companyIds.get(d.companyId),
          `demo-${d.id}`,
          d.number,
          d.kind,
          d.source,
          d.issuedAt,
          out ? company.cnpj : '00000000000000',
          out ? company.name : d.counterpart,
          out ? '00000000000000' : company.cnpj,
          out ? d.counterpart : company.name,
          d.amount,
          d.status,
          d.txId ? txIds.get(d.txId) : null,
          d.confidence,
          d.diff,
          d.explanation,
          d.receivedAt
        ]
      )
    }
    await client.query("insert into audit_events (office_id, actor, action, target) values ($1, 'sistema', 'preparou demonstração', 'conta')", [
      office
    ])
    await client.query('commit')
    return { companies: COMPANIES.length, documents: INITIAL_DOCS.length, transactions: INITIAL_TXS.length }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    await client.end()
  }
}

if (process.argv[1] === import.meta.filename) {
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url) throw new Error('defina MIGRATION_DATABASE_URL')
  console.log('demonstração criada:', await seedDemo(url))
}
