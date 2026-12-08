import { createHash } from 'node:crypto'
import pg from 'pg'

// date como string AAAA-MM-DD e numeric como number: o motor de conciliação espera assim.
pg.types.setTypeParser(1082, v => v)
pg.types.setTypeParser(1700, v => Number(v))

export const createPool = (url: string, max = 10) => new pg.Pool({ connectionString: url, max })

export const hashKey = (key: string) => createHash('sha256').update(key).digest('hex')

export const officeByKey = async (pool: pg.Pool, key: string) => {
  const { rows } = await pool.query<{ id: string | null }>('select office_by_api_key($1) as id', [hashKey(key)])
  return rows[0]?.id ?? null
}

/**
 * Roda `work` numa transação com o escritório fixado para o RLS.
 * `set_config(..., true)` vale só até o fim da transação, então a conexão volta limpa ao pool.
 */
export const asOffice = async <T>(pool: pg.Pool, officeId: string, work: (db: pg.PoolClient) => Promise<T>) => {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query("select set_config('app.office_id', $1, true)", [officeId])
    const result = await work(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export const audit = (db: pg.PoolClient, officeId: string, actor: string, action: string, target: string, detail?: string) =>
  db.query('insert into audit_events (office_id, actor, action, target, detail) values ($1, $2, $3, $4, $5)', [
    officeId,
    actor,
    action,
    target,
    detail ?? null
  ])
