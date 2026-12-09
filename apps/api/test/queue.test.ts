import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import type pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { migrate } from '../scripts/migrate.ts'
import { createOffice } from '../scripts/seed.ts'
import { buildApp } from '../src/app.ts'
import { asOffice, createPool } from '../src/db.ts'
import { drain, enqueue, processNext } from '../src/queue.ts'

const ADMIN = process.env.MIGRATION_DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5433/lastro'
const APP = process.env.DATABASE_URL ?? 'postgres://lastro_app:lastro_app@127.0.0.1:5433/lastro'
const samples = join(import.meta.dirname, '..', '..', 'web', 'public', 'samples')
const sample = (file: string) => readFileSync(join(samples, file), 'utf8')

let app: FastifyInstance
let pool: pg.Pool
let office: { id: string; key: string }
let other: { id: string; key: string }
let companyId: string

const auth = () => ({ authorization: `Bearer ${office.key}` })
const send = (body: string, query = '', type = 'application/xml') =>
  app.inject({ method: 'POST', url: `/v1/inbox${query}`, headers: { ...auth(), 'content-type': type }, payload: body })
const jobs = async () => (await app.inject({ method: 'GET', url: '/v1/jobs', headers: auth() })).json()
const job = async (id: string) => (await jobs()).find((j: { id: string }) => j.id === id)
// A fila é compartilhada com os outros arquivos de teste: esvazia antes de conferir.
const empty = () => drain(pool, 100)

beforeAll(async () => {
  await migrate(ADMIN)
  office = await createOffice(ADMIN, 'Fila')
  other = await createOffice(ADMIN, 'Outro')
  pool = createPool(APP)
  app = await buildApp({ pool })
  const res = await app.inject({ method: 'POST', url: '/v1/companies', headers: auth(), payload: { name: 'Café Buriti', cnpj: '12345678000195' } })
  companyId = res.json().id
})

afterAll(async () => {
  await app?.close()
  await pool?.end()
})

describe('fila de processamento', () => {
  it('aceita na hora e o worker processa, achando a empresa pelo CNPJ', async () => {
    const res = await send(sample('nfe-4471.xml'))
    expect(res.statusCode).toBe(202)
    expect((await job(res.json().id)).status).toBe('queued')

    await empty()
    expect(await job(res.json().id)).toMatchObject({ status: 'done', result: 'NF-e 4471 conciliada', attempts: 1 })
  })

  it('importa o extrato e concilia sozinho', async () => {
    await send(sample('extrato-novembro.ofx'), `?company_id=${companyId}`, 'application/x-ofx')
    await empty()
    const docs = (await app.inject({ method: 'GET', url: '/v1/documents', headers: auth() })).json()
    expect(docs.find((d: { number: string }) => d.number === '4471').status).toBe('conciliado')
  })

  it('reenviar o mesmo arquivo não duplica nem falha', async () => {
    const res = await send(sample('nfe-4471.xml'))
    await empty()
    expect(await job(res.json().id)).toMatchObject({ status: 'done', result: 'arquivo já recebido antes' })
  })

  it('arquivo inválido falha de vez, sem repetir', async () => {
    const res = await send('<nada/>')
    await empty()
    expect(await job(res.json().id)).toMatchObject({ status: 'failed', attempts: 1 })
  })

  it('falha passageira volta para a fila e desiste depois de três tentativas', async () => {
    const id = await asOffice(pool, office.id, db => enqueue(db, office.id, 'nfe', sample('nfe-4472.xml'), companyId))
    const boom = async () => {
      throw new Error('banco ocupado')
    }
    await processNext(pool, boom)
    expect(await job(id)).toMatchObject({ status: 'queued', attempts: 1, result: 'banco ocupado' })
    for (let i = 0; i < 2; i++) {
      await asOffice(pool, office.id, db => db.query('update jobs set run_after = now() where id = $1', [id]))
      await processNext(pool, boom)
    }
    expect(await job(id)).toMatchObject({ status: 'failed', attempts: 3 })
  })

  it('dois workers não pegam o mesmo trabalho', async () => {
    await send(sample('nfe-4473.xml'))
    const results = await Promise.all([processNext(pool), processNext(pool)])
    expect(results.filter(Boolean)).toHaveLength(1)
  })

  it('outro escritório não vê a fila', async () => {
    const res = await app.inject({ method: 'GET', url: '/v1/jobs', headers: { authorization: `Bearer ${other.key}` } })
    expect(res.json()).toEqual([])
    expect((await pool.query('select * from jobs')).rows).toEqual([])
  })
})
