import { randomBytes } from 'node:crypto'
import { generateSecret, otpauthUri, passwordStrength, recoveryCodes, verifyTotp } from '@lastro/engine'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type pg from 'pg'
import { asOffice, audit, hashKey } from './db.ts'
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.ts'

export const COOKIE = 'lastro_session'
export const DEMO_EMAIL = 'demo@lastro.demo'

const SESSION_HOURS = 8
const MFA_MINUTES = 5

export type Session = { userId: string; officeId: string; mfaPending: boolean }

export const readSession = async (pool: pg.Pool, token: string | undefined): Promise<Session | null> => {
  if (!token) return null
  const { rows } = await pool.query<{ user_id: string; office_id: string; mfa_pending: boolean }>('select * from auth_session($1)', [
    hashKey(token)
  ])
  const row = rows[0]
  return row ? { userId: row.user_id, officeId: row.office_id, mfaPending: row.mfa_pending } : null
}

const openSession = async (pool: pg.Pool, reply: FastifyReply, userId: string, officeId: string, mfaPending = false) => {
  const token = randomBytes(32).toString('base64url')
  const seconds = mfaPending ? MFA_MINUTES * 60 : SESSION_HOURS * 3600
  await asOffice(pool, officeId, db =>
    db.query(
      'insert into sessions (token_hash, user_id, office_id, mfa_pending, expires_at) values ($1, $2, $3, $4, now() + make_interval(secs => $5))',
      [hashKey(token), userId, officeId, mfaPending, seconds]
    )
  )
  reply.setCookie(COOKIE, token, { path: '/', httpOnly: true, secure: true, sameSite: 'strict', maxAge: seconds })
}

const dropSession = async (pool: pg.Pool, request: FastifyRequest, reply: FastifyReply, officeId: string) => {
  const token = request.cookies[COOKIE]
  if (token) await asOffice(pool, officeId, db => db.query('delete from sessions where token_hash = $1', [hashKey(token)]))
  reply.clearCookie(COOKIE, { path: '/' })
}

type UserRow = { id: string; office_id: string; name: string; password_hash: string; totp_enabled: boolean }

const findByEmail = async (pool: pg.Pool, email: string) =>
  (await pool.query<UserRow>('select * from auth_user_by_email($1)', [email])).rows[0]

const text = (min: number, max: number) => ({ type: 'string', minLength: min, maxLength: max }) as const
const body = (properties: Record<string, object>) =>
  ({ type: 'object', required: Object.keys(properties), additionalProperties: false, properties }) as const

const strict = { rateLimit: { max: 10, timeWindow: '1 minute' } }

export const authRoutes = async (app: FastifyInstance, { pool }: { pool: pg.Pool }) => {
  const session = async (request: FastifyRequest, reply: FastifyReply, allowPending = false) => {
    const s = await readSession(pool, request.cookies[COOKIE])
    if (!s || (s.mfaPending && !allowPending)) {
      await reply.code(401).send({ error: 'sessão inválida ou expirada' })
      return null
    }
    return s
  }

  /** Confere um código do aplicativo ou consome um código de recuperação. */
  const checkSecondFactor = (s: Session, code: string) =>
    asOffice(pool, s.officeId, async db => {
      const user = (
        await db.query<{ totp_secret: string | null; recovery_hashes: string[] }>(
          'select totp_secret, recovery_hashes from users where id = $1 for update',
          [s.userId]
        )
      ).rows[0]
      if (!user?.totp_secret) return false
      if (await verifyTotp(user.totp_secret, code)) return true
      const hash = hashKey(code.trim().toLowerCase())
      if (!user.recovery_hashes.includes(hash)) return false
      await db.query('update users set recovery_hashes = array_remove(recovery_hashes, $2) where id = $1', [s.userId, hash])
      return true
    })

  app.post<{ Body: { office: string; name: string; email: string; password: string } }>(
    '/signup',
    {
      config: strict,
      schema: {
        security: [],
        body: body({
          office: text(2, 120),
          name: text(2, 120),
          email: { type: 'string', format: 'email', maxLength: 200 },
          password: text(8, 200)
        })
      }
    },
    async (request, reply) => {
      const { office, name, email, password } = request.body
      if (passwordStrength(password) < 2) return reply.code(422).send({ error: 'senha fraca: misture maiúsculas, números e símbolos' })
      const { rows } = await pool.query<{ user_id: string; office_id: string }>('select * from auth_create_account($1, $2, $3, $4)', [
        office.trim(),
        email,
        name.trim(),
        await hashPassword(password)
      ])
      await openSession(pool, reply, rows[0]!.user_id, rows[0]!.office_id)
      return reply.code(201).send({ ok: true })
    }
  )

  app.post<{ Body: { email: string; password: string } }>(
    '/login',
    { config: strict, schema: { security: [], body: body({ email: text(3, 200), password: text(1, 200) }) } },
    async (request, reply) => {
      const user = await findByEmail(pool, request.body.email)
      const ok = await verifyPassword(request.body.password, user?.password_hash ?? DUMMY_HASH)
      if (!user || !ok || request.body.email.toLowerCase() === DEMO_EMAIL)
        return reply.code(401).send({ error: 'e-mail ou senha incorretos' })
      await openSession(pool, reply, user.id, user.office_id, user.totp_enabled)
      return { mfaRequired: user.totp_enabled }
    }
  )

  app.post('/demo', { config: strict, schema: { security: [] } }, async (_request, reply) => {
    const user = await findByEmail(pool, DEMO_EMAIL)
    if (!user) return reply.code(503).send({ error: 'conta de demonstração indisponível' })
    await openSession(pool, reply, user.id, user.office_id)
    return { mfaRequired: false }
  })

  app.post<{ Body: { code: string } }>('/2fa/verify', { config: strict, schema: { body: body({ code: text(6, 20) }) } }, async (request, reply) => {
    const s = await session(request, reply, true)
    if (!s) return reply
    if (!(await checkSecondFactor(s, request.body.code))) return reply.code(401).send({ error: 'código inválido' })
    await dropSession(pool, request, reply, s.officeId)
    await openSession(pool, reply, s.userId, s.officeId)
    return { ok: true }
  })

  app.post('/logout', async (request, reply) => {
    const s = await session(request, reply, true)
    if (!s) return reply
    await dropSession(pool, request, reply, s.officeId)
    return { ok: true }
  })

  const notDemo = (email: string) => email !== DEMO_EMAIL

  app.post('/2fa/setup', async (request, reply) => {
    const s = await session(request, reply)
    if (!s) return reply
    return asOffice(pool, s.officeId, async db => {
      const user = (await db.query<{ email: string; totp_enabled: boolean }>('select email, totp_enabled from users where id = $1', [s.userId]))
        .rows[0]!
      if (!notDemo(user.email)) return reply.code(422).send({ error: 'a conta de demonstração é compartilhada e não altera a segurança' })
      if (user.totp_enabled) return reply.code(409).send({ error: 'verificação em duas etapas já está ativa' })
      const secret = generateSecret()
      await db.query('update users set totp_secret = $2 where id = $1', [s.userId, secret])
      return { secret, uri: otpauthUri(secret, user.email) }
    })
  })

  app.post<{ Body: { code: string } }>('/2fa/enable', { config: strict, schema: { body: body({ code: text(6, 6) }) } }, async (request, reply) => {
    const s = await session(request, reply)
    if (!s) return reply
    return asOffice(pool, s.officeId, async db => {
      const secret = (await db.query<{ totp_secret: string | null }>('select totp_secret from users where id = $1', [s.userId])).rows[0]
        ?.totp_secret
      if (!secret || !(await verifyTotp(secret, request.body.code))) return reply.code(422).send({ error: 'código incorreto' })
      const codes = recoveryCodes()
      await db.query('update users set totp_enabled = true, recovery_hashes = $2 where id = $1', [s.userId, codes.map(hashKey)])
      await audit(db, s.officeId, 'usuário', 'ativou verificação em duas etapas', 'conta')
      return { recoveryCodes: codes }
    })
  })

  app.post<{ Body: { code: string } }>('/2fa/disable', { config: strict, schema: { body: body({ code: text(6, 20) }) } }, async (request, reply) => {
    const s = await session(request, reply)
    if (!s) return reply
    if (!(await checkSecondFactor(s, request.body.code))) return reply.code(422).send({ error: 'código inválido' })
    await asOffice(pool, s.officeId, async db => {
      await db.query("update users set totp_enabled = false, totp_secret = null, recovery_hashes = '{}' where id = $1", [s.userId])
      await audit(db, s.officeId, 'usuário', 'desativou verificação em duas etapas', 'conta')
    })
    return { ok: true }
  })

  // Uma chave por escritório: gerar outra invalida a anterior. Só o hash fica no banco.
  app.post('/api-key', { config: strict }, async (request, reply) => {
    const s = await session(request, reply)
    if (!s) return reply
    const key = `lst_${randomBytes(24).toString('hex')}`
    return asOffice(pool, s.officeId, async db => {
      const user = (await db.query<{ email: string }>('select email from users where id = $1', [s.userId])).rows[0]!
      if (!notDemo(user.email)) return reply.code(422).send({ error: 'a conta de demonstração não gera chave de API' })
      await db.query('update offices set api_key_hash = $2 where id = $1', [s.officeId, hashKey(key)])
      await audit(db, s.officeId, 'usuário', 'gerou chave de API', 'integrações')
      return { key }
    })
  })

  app.post<{ Body: { current: string; next: string } }>(
    '/password',
    { config: strict, schema: { body: body({ current: text(1, 200), next: text(8, 200) }) } },
    async (request, reply) => {
      const s = await session(request, reply)
      if (!s) return reply
      if (passwordStrength(request.body.next) < 2) return reply.code(422).send({ error: 'senha fraca' })
      const user = await asOffice(pool, s.officeId, async db =>
        (await db.query<{ email: string; password_hash: string }>('select email, password_hash from users where id = $1', [s.userId])).rows[0]!
      )
      if (!notDemo(user.email)) return reply.code(422).send({ error: 'a conta de demonstração é compartilhada e não altera a senha' })
      if (!(await verifyPassword(request.body.current, user.password_hash))) return reply.code(422).send({ error: 'senha atual incorreta' })
      const hash = await hashPassword(request.body.next)
      await asOffice(pool, s.officeId, async db => {
        await db.query('update users set password_hash = $2 where id = $1', [s.userId, hash])
        // Trocar a senha derruba as outras sessões.
        await db.query('delete from sessions where user_id = $1 and token_hash <> $2', [s.userId, hashKey(request.cookies[COOKIE]!)])
        await audit(db, s.officeId, 'usuário', 'alterou a senha', 'conta')
      })
      return { ok: true }
    }
  )
}
