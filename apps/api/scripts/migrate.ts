import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'

export const migrate = async (url: string) => {
  const dir = join(import.meta.dirname, '..', 'migrations')
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    // Trava para duas instâncias não migrarem ao mesmo tempo.
    await client.query('select pg_advisory_lock(4815162342)')
    await client.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())')
    const done = new Set((await client.query<{ name: string }>('select name from schema_migrations')).rows.map(r => r.name))
    for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
      if (done.has(file)) continue
      await client.query('begin')
      try {
        await client.query(readFileSync(join(dir, file), 'utf8'))
        await client.query('insert into schema_migrations (name) values ($1)', [file])
        await client.query('commit')
        console.log(`migrado: ${file}`)
      } catch (error) {
        await client.query('rollback')
        throw error
      }
    }
    // A senha do papel da aplicação nunca fica no repositório. O padrão serve só para o ambiente local.
    const password = process.env.APP_DB_PASSWORD ?? 'lastro_app'
    await client.query(`alter role lastro_app login password ${client.escapeLiteral(password)}`)
  } finally {
    await client.end()
  }
}

if (process.argv[1] === import.meta.filename) {
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url) throw new Error('defina MIGRATION_DATABASE_URL')
  await migrate(url)
}
