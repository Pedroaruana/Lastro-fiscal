import { totp } from '@lastro/engine'
import type { FastifyInstance } from 'fastify'
import type pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { migrate } from '../scripts/migrate.ts'
import { seedDemo } from '../scripts/seed-demo.ts'
import { buildApp } from '../src/app.ts'
import { COOKIE } from '../src/auth.ts'
import { createPool } from '../src/db.ts'

const ADMIN = process.env.MIGRATION_DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5433/lastro'
const APP = process.env.DATABASE_URL ?? 'postgres://lastro_app:lastro_app@127.0.0.1:5433/lastro'

let app: FastifyInstance
let pool: pg.Pool
const email = `ana-${Date.now()}@escritorio.com.br`
const password = 'Floresta#2026-segura'

type Res = Awaited<ReturnType<FastifyInstance['inject']>>
const cookieOf = (res: Res) => res.cookies.find(c => c.name === COOKIE && c.value)?.value ?? ''
const post = (url: string, payload: object = {}, session = '') =>
  app.inject({ method: 'POST', url, payload, cookies: session ? { [COOKIE]: session } : {} })
const get = (url: string, session: string) => app.inject({ method: 'GET', url, cookies: { [COOKIE]: session } })

beforeAll(async () => {
  await migrate(ADMIN)
  await seedDemo(ADMIN)
  pool = createPool(APP)
  app = await buildApp({ pool, rateLimitMax: 1000 })
})

afterAll(async () => {
  await app?.close()
  await pool?.end()
})

describe('conta e sessão', () => {
  let session = ''

  it('recusa senha fraca e cria a conta com cookie protegido', async () => {
    expect((await post('/v1/auth/signup', { office: 'Silva', name: 'Ana', email, password: 'abcdefgh' })).statusCode).toBe(422)
    const res = await post('/v1/auth/signup', { office: 'Silva', name: 'Ana', email, password })
    expect(res.statusCode).toBe(201)
    expect(res.cookies[0]).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict' })
    session = cookieOf(res)
    expect((await get('/v1/me', session)).json()).toMatchObject({ office: 'Silva', user: { name: 'Ana', totp_enabled: false } })
    expect((await get('/v1/companies', session)).json()).toEqual([])
  })

  it('não guarda a senha em texto', async () => {
    const { rows } = await pool.query('select * from auth_user_by_email($1)', [email])
    expect(rows[0].password_hash).toMatch(/^scrypt\$32768\$/)
    expect(rows[0].password_hash).not.toContain(password)
  })

  it('dá a mesma resposta para senha errada e e-mail inexistente', async () => {
    const wrong = await post('/v1/auth/login', { email, password: 'Errada#123456' })
    const unknown = await post('/v1/auth/login', { email: 'ninguem@x.com', password })
    expect([wrong.statusCode, unknown.statusCode]).toEqual([401, 401])
    expect(wrong.json()).toEqual(unknown.json())
  })

  it('ativa o 2FA e passa a exigir o segundo fator', async () => {
    const { secret } = (await post('/v1/auth/2fa/setup', {}, session)).json()
    expect((await post('/v1/auth/2fa/enable', { code: '000000' }, session)).statusCode).toBe(422)
    const { recoveryCodes } = (await post('/v1/auth/2fa/enable', { code: await totp(secret) }, session)).json()
    expect(recoveryCodes).toHaveLength(10)

    const login = await post('/v1/auth/login', { email, password })
    expect(login.json()).toEqual({ mfaRequired: true })
    const pending = cookieOf(login)
    expect((await get('/v1/companies', pending)).statusCode).toBe(401)

    const verified = await post('/v1/auth/2fa/verify', { code: recoveryCodes[0] }, pending)
    expect(verified.statusCode).toBe(200)
    expect((await get('/v1/companies', cookieOf(verified))).statusCode).toBe(200)

    // código de recuperação vale uma vez
    const again = cookieOf(await post('/v1/auth/login', { email, password }))
    expect((await post('/v1/auth/2fa/verify', { code: recoveryCodes[0] }, again)).statusCode).toBe(401)
  })

  it('gera chave de API que funciona e substitui a anterior', async () => {
    const verified = await post('/v1/auth/login', { email, password })
    expect(verified.json()).toEqual({ mfaRequired: true })
    // a sessão original continua válida
    const first = (await post('/v1/auth/api-key', {}, session)).json().key
    const call = (key: string) => app.inject({ method: 'GET', url: '/v1/companies', headers: { authorization: `Bearer ${key}` } })
    expect((await call(first)).statusCode).toBe(200)
    await post('/v1/auth/api-key', {}, session)
    expect((await call(first)).statusCode).toBe(401)
  })

  it('logout invalida a sessão no servidor', async () => {
    expect((await post('/v1/auth/logout', {}, session)).statusCode).toBe(200)
    expect((await get('/v1/me', session)).statusCode).toBe(401)
  })
})

describe('conta de demonstração', () => {
  it('entra sem senha, vê os dados e não altera a segurança', async () => {
    const session = cookieOf(await post('/v1/auth/demo'))
    const docs = (await get('/v1/documents?limit=200', session)).json()
    expect(docs.length).toBeGreaterThan(40)
    expect((await get('/v1/companies', session)).json()).toHaveLength(6)
    expect((await post('/v1/auth/2fa/setup', {}, session)).statusCode).toBe(422)
    expect((await post('/v1/auth/api-key', {}, session)).statusCode).toBe(422)

    const open = docs.find((d: { status: string }) => d.status === 'pendente')
    const decided = await post(`/v1/documents/${open.id}/decision`, { status: 'aprovado', note: 'ok' }, session)
    expect(decided.json()).toMatchObject({ status: 'aprovado' })
  })
})

describe('origem', () => {
  it('com segredo configurado, recusa acesso direto', async () => {
    const locked = await buildApp({ pool, originSecret: 'segredo', docs: false })
    expect((await locked.inject({ method: 'GET', url: '/health' })).statusCode).toBe(403)
    expect((await locked.inject({ method: 'GET', url: '/health', headers: { 'x-origin-secret': 'segredo' } })).statusCode).toBe(200)
    await locked.close()
  })
})
