import { randomBytes } from 'node:crypto'
import pg from 'pg'
import { hashKey } from '../src/db.ts'

export const createOffice = async (url: string, name: string) => {
  const key = `lst_${randomBytes(24).toString('hex')}`
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    const { rows } = await client.query<{ id: string }>('insert into offices (name, api_key_hash) values ($1, $2) returning id', [
      name,
      hashKey(key)
    ])
    return { id: rows[0]!.id, key }
  } finally {
    await client.end()
  }
}

if (process.argv[1] === import.meta.filename) {
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url) throw new Error('defina MIGRATION_DATABASE_URL')
  const office = await createOffice(url, process.argv[2] ?? 'Escritório de demonstração')
  console.log(`escritório criado: ${office.id}\nchave de API (aparece só agora): ${office.key}`)
}
