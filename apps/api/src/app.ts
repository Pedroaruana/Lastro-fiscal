import cookie from '@fastify/cookie'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import { ParseError } from '@lastro/engine'
import Fastify, { type FastifyError } from 'fastify'
import type pg from 'pg'
import { authRoutes, COOKIE, readSession } from './auth.ts'
import { officeByKey } from './db.ts'
import { IngestError } from './ingest.ts'
import { observe } from './observe.ts'
import { routes } from './routes.ts'

declare module 'fastify' {
  interface FastifyRequest {
    officeId: string
    userId: string | null
  }
}

export type AppOptions = {
  pool: pg.Pool
  logger?: boolean
  rateLimitMax?: number
  docs?: boolean
  originSecret?: string
  inlineQueue?: boolean
}

export const buildApp = async ({ pool, logger = false, rateLimitMax = 300, docs = true, originSecret, inlineQueue = false }: AppOptions) => {
  const app = Fastify({
    bodyLimit: 1024 * 1024,
    trustProxy: true,
    logger: logger && { redact: ['req.headers.authorization'] }
  })

  observe(app)

  // Em produção só o CloudFront conhece o segredo: o endereço direto da função recusa.
  if (originSecret)
    app.addHook('onRequest', async (request, reply) => {
      if (request.headers['x-origin-secret'] !== originSecret) return reply.code(403).send({ error: 'acesso direto não permitido' })
    })

  await app.register(cookie)
  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(rateLimit, { max: rateLimitMax, timeWindow: '1 minute' })
  await app.register(swagger, {
    openapi: {
      info: { title: 'Lastro API', version: '0.1.0', description: 'Conciliação fiscal com isolamento por escritório.' },
      components: { securitySchemes: { apiKey: { type: 'http', scheme: 'bearer' } } },
      security: [{ apiKey: [] }]
    }
  })
  if (docs) await app.register((await import('@fastify/swagger-ui')).default, { routePrefix: '/docs' })

  app.addContentTypeParser(['application/xml', 'text/xml', 'application/x-ofx'], { parseAs: 'string' }, (_req, body, done) =>
    done(null, body)
  )

  app.setErrorHandler((error: FastifyError & { code?: string }, request, reply) => {
    if (error instanceof ParseError) return reply.code(422).send({ error: error.message })
    if (error instanceof IngestError) return reply.code(error.status).send({ error: error.message })
    if (error.code === '23505') return reply.code(409).send({ error: 'registro já existe' })
    if (error.statusCode && error.statusCode < 500) return reply.code(error.statusCode).send({ error: error.message })
    request.log.error(error)
    return reply.code(500).send({ error: 'erro interno' })
  })

  app.get('/health', { schema: { security: [] } }, async () => {
    await pool.query('select 1')
    return { ok: true }
  })

  await app.register(authRoutes, { prefix: '/v1/auth', pool })

  await app.register(async scope => {
    scope.decorateRequest('officeId', '')
    scope.decorateRequest('userId', null)
    // Duas formas de entrar: sessão do site (cookie) ou chave de API (integrações).
    scope.addHook('onRequest', async (request, reply) => {
      const key = request.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
      const session = key ? null : await readSession(pool, request.cookies[COOKIE])
      const officeId = key ? await officeByKey(pool, key) : session && !session.mfaPending ? session.officeId : null
      if (!officeId) return reply.code(401).send({ error: 'autenticação ausente ou inválida' })
      request.officeId = officeId
      request.userId = session?.userId ?? null
    })
    await scope.register(routes, { prefix: '/v1', pool, inlineQueue })
  })

  return app
}
