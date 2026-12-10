// Compara gravar o resultado da conciliação linha a linha (como era) com um único UPDATE (como é).
// Roda dentro de uma transação desfeita no final: não deixa dados.
import type { Match } from '@lastro/engine'
import pg from 'pg'
import { saveMatches } from '../src/ingest.ts'

const SIZE = 1000
const RUNS = 5

const url = process.env.MIGRATION_DATABASE_URL
if (!url) throw new Error('defina MIGRATION_DATABASE_URL')
const client = new pg.Client({ connectionString: url })
await client.connect()

const median = async (work: () => Promise<unknown>) => {
  const times: number[] = []
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now()
    await work()
    times.push(performance.now() - start)
  }
  return times.sort((a, b) => a - b)[Math.floor(RUNS / 2)]!
}

try {
  await client.query('begin')
  const office = (await client.query<{ id: string }>("insert into offices (name, api_key_hash) values ('bench', gen_random_uuid()::text) returning id"))
    .rows[0]!.id
  const company = (
    await client.query<{ id: string }>("insert into companies (office_id, name, cnpj) values ($1, 'bench', '12345678000195') returning id", [office])
  ).rows[0]!.id
  const { rows } = await client.query<{ id: string }>(
    `insert into documents (office_id, company_id, access_key, number, issued_at, issuer_cnpj, issuer_name, recipient_cnpj, recipient_name, amount)
     select $1, $2, 'bench-' || n, n::text, '2026-11-01', '12345678000195', 'a', '00000000000000', 'b', 100
     from generate_series(1, $3::int) n returning id`,
    [office, company, SIZE]
  )
  const matches = rows.map(r => ({ doc: { id: r.id }, status: 'conciliado', tx: null, score: 1, diff: 0, reason: 'bench' })) as unknown as Match[]

  const before = await median(async () => {
    for (const m of matches)
      await client.query('update documents set status = $2, tx_id = $3, score = $4, diff = $5, reason = $6 where id = $1', [
        m.doc.id,
        m.status,
        null,
        m.score,
        m.diff,
        m.reason
      ])
  })
  const after = await median(() => saveMatches(client as unknown as pg.PoolClient, matches))
  console.log(`BENCH ${JSON.stringify({ documents: SIZE, runs: RUNS, rowByRowMs: Math.round(before), batchMs: Math.round(after) })}`)
} finally {
  await client.query('rollback')
  await client.end()
}
