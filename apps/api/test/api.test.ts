import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { migrate } from '../scripts/migrate.ts'
import { createOffice } from '../scripts/seed.ts'
import { buildApp } from '../src/app.ts'
import { createPool } from '../src/db.ts'

const ADMIN = process.env.MIGRATION_DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5433/lastro'
const APP = process.env.DATABASE_URL ?? 'postgres://lastro_app:lastro_app@127.0.0.1:5433/lastro'

const samples = join(import.meta.dirname, '..', '..', 'web', 'public', 'samples')
const sample = (file: string) => readFileSync(join(samples, file), 'utf8')

let app: FastifyInstance
let pool: pg.Pool
let a: { id: string; key: string }
let b: { id: string; key: string }
let companyId: string

const call = (office: { key: string }, method: 'GET' | 'POST', url: string, payload?: object | string, type = 'application/json') =>
  app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${office.key}`, ...(typeof payload === 'string' ? { 'content-type': type } : {}) },
    payload
  })

const upload = (office: { key: string }, id: string, xml: string) => call(office, 'POST', `/v1/companies/${id}/documents`, xml, 'application/xml')

beforeAll(async () => {
  await migrate(ADMIN)
  a = await createOffice(ADMIN, 'Escritório A')
  b = await createOffice(ADMIN, 'Escritório B')
  pool = createPool(APP)
  app = await buildApp({ pool })
  companyId = (await call(a, 'POST', '/v1/companies', { name: 'Café Buriti', cnpj: '12.345.678/0001-95' })).json().id
})

afterAll(async () => {
  await app?.close()
  await pool?.end()
})

describe('autenticação', () => {
  it('recusa sem chave ou com chave errada', async () => {
    expect((await app.inject({ method: 'GET', url: '/v1/companies' })).statusCode).toBe(401)
    expect((await call({ key: 'lst_errada' }, 'GET', '/v1/companies')).statusCode).toBe(401)
  })

  it('deixa health e documentação abertos', async () => {
    expect((await app.inject({ method: 'GET', url: '/health' })).json()).toEqual({ ok: true })
    const spec = (await app.inject({ method: 'GET', url: '/docs/json' })).json()
    expect(Object.keys(spec.paths)).toContain('/v1/companies/{id}/reconcile')
  })
})

describe('escritório', () => {
  it('salva nome e CNPJ do cadastro, só no próprio escritório', async () => {
    const c = await createOffice(ADMIN, 'Escritório C')
    const res = await app.inject({
      method: 'PUT',
      url: '/v1/office',
      headers: { authorization: `Bearer ${c.key}` },
      payload: { name: 'Contabilidade Nova', cnpj: '48.431.548/0001-00' }
    })
    expect(res.json()).toEqual({ name: 'Contabilidade Nova', cnpj: '48431548000100' })
    expect((await call(c, 'GET', '/v1/me')).json().office).toBe('Contabilidade Nova')
    expect((await call(a, 'GET', '/v1/me')).json().office).toBe('Escritório A')
  })
})

describe('fluxo de conciliação', () => {
  it('valida CNPJ e não duplica empresa', async () => {
    expect((await call(a, 'POST', '/v1/companies', { name: 'X Ltda', cnpj: '123' })).statusCode).toBe(422)
    expect((await call(a, 'POST', '/v1/companies', { name: 'Outro', cnpj: '12345678000195' })).statusCode).toBe(409)
  })

  it('importa notas e extrato de forma idempotente', async () => {
    for (const n of [4471, 4472, 4473, 4474, 4475]) expect((await upload(a, companyId, sample(`nfe-${n}.xml`))).statusCode).toBe(201)
    expect((await upload(a, companyId, sample('nfe-4471.xml'))).statusCode).toBe(409)

    const first = await call(a, 'POST', `/v1/companies/${companyId}/statements`, sample('extrato-novembro.ofx'), 'application/x-ofx')
    expect(first.json()).toEqual({ received: 6, imported: 6 })
    const again = await call(a, 'POST', `/v1/companies/${companyId}/statements`, sample('extrato-novembro.ofx'), 'application/x-ofx')
    expect(again.json()).toEqual({ received: 6, imported: 0 })
  })

  it('concilia com o mesmo resultado do motor no navegador', async () => {
    const res = await call(a, 'POST', `/v1/companies/${companyId}/reconcile`)
    expect(res.json()).toEqual({ conciliado: 3, divergente: 1, pendente: 1, lancamentosSemNota: 2 })
    const diverged = (await call(a, 'GET', '/v1/documents?status=divergente')).json()
    expect(diverged).toHaveLength(1)
    expect(diverged[0]).toMatchObject({ number: '4473', diff: -12.4 })
  })

  it('recusa XML com DOCTYPE, XML sem NF-e e nota de outra empresa', async () => {
    expect((await upload(a, companyId, '<!DOCTYPE x [<!ENTITY y "z">]><infNFe/>')).statusCode).toBe(422)
    expect((await upload(a, companyId, '<nada/>')).statusCode).toBe(422)
    const alheia = sample('nfe-4471.xml').replaceAll('12345678000195', '99888777000166').replace(/Id="[^"]+"/, 'Id="NFe-alheia"')
    expect((await upload(a, companyId, alheia)).statusCode).toBe(422)
  })
})

describe('isolamento entre escritórios', () => {
  it('o escritório B não vê nem toca nada do A', async () => {
    expect((await call(b, 'GET', '/v1/companies')).json()).toEqual([])
    expect((await call(b, 'GET', '/v1/documents')).json()).toEqual([])
    expect((await call(b, 'GET', `/v1/documents?company_id=${companyId}`)).json()).toEqual([])
    expect((await call(b, 'GET', '/v1/audit')).json()).toEqual([])
    expect((await call(b, 'POST', `/v1/companies/${companyId}/reconcile`)).statusCode).toBe(404)
    expect((await upload(b, companyId, sample('nfe-4471.xml'))).statusCode).toBe(404)
  })

  it('o banco barra mesmo sem a API: sem contexto não há linhas', async () => {
    expect((await pool.query('select * from companies')).rows).toEqual([])
    expect((await pool.query('select * from documents')).rows).toEqual([])
  })

  it('o banco barra gravar em nome de outro escritório e apontar para empresa alheia', async () => {
    const client = await pool.connect()
    try {
      await client.query('begin')
      await client.query("select set_config('app.office_id', $1, true)", [b.id])
      await expect(
        client.query("insert into companies (office_id, name, cnpj) values ($1, 'x', '12345678000195')", [a.id])
      ).rejects.toThrow(/row-level security/)
      await client.query('rollback')

      await client.query('begin')
      await client.query("select set_config('app.office_id', $1, true)", [b.id])
      await expect(
        client.query(
          "insert into bank_transactions (office_id, company_id, fitid, posted_at, amount) values ($1, $2, 'f', '2026-11-01', 1)",
          [b.id, companyId]
        )
      ).rejects.toThrow(/foreign key/)
      await client.query('rollback')
    } finally {
      client.release()
    }
  })

  it('a auditoria não pode ser alterada nem apagada pela aplicação', async () => {
    await expect(pool.query('delete from audit_events')).rejects.toThrow(/permission denied/)
    await expect(pool.query("update audit_events set actor = 'x'")).rejects.toThrow(/permission denied/)
  })
})
