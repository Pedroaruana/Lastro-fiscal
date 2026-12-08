import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { ParseError } from '@lastro/engine'
import Fastify, { type FastifyError } from 'fastify'
import type pg from 'pg'
import { officeByKey } from './db.ts'
import { routes } from './routes.ts'

declare module 'fastify' {
  interface FastifyRequest {
    officeId: string
  }
}

export type AppOptions = { pool: pg.Pool; logger?: boolean; rateLimitMax?: number }

export const buildApp = async ({ pool, logger = false, rateLimitMax = 300 }: AppOptions) => {
  const app = Fastify({
    bodyLimit: 1024 * 1024,
    logger: logger && { redact: ['req.headers.authorization'] }
  })

  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(rateLimit, { max: rateLimitMax, timeWindow: '1 minute' })
  await app.register(swagger, {
    openapi: {
      info: { title: 'Lastro API', version: '0.1.0', description: 'Conciliação fiscal com isolamento por escritório.' },
      components: { securitySchemes: { apiKey: { type: 'http', scheme: 'bearer' } } },
      security: [{ apiKey: [] }]
    }
  })
  await app.register(swaggerUi, { routePrefix: '/docs' })

  app.addContentTypeParser(['application/xml', 'text/xml', 'application/x-ofx'], { parseAs: 'string' }, (_req, body, done) =>
    done(null, body)
  )

  app.setErrorHandler((error: FastifyError & { code?: string }, request, reply) => {
    if (error instanceof ParseError) return reply.code(422).send({ error: error.message })
    if (error.code === '23505') return reply.code(409).send({ error: 'registro já existe' })
    if (error.statusCode && error.statusCode < 500) return reply.code(error.statusCode).send({ error: error.message })
    request.log.error(error)
    return reply.code(500).send({ error: 'erro interno' })
  })

  app.get('/health', { schema: { security: [] } }, async () => {
    await pool.query('select 1')
    return { ok: true }
  })

  await app.register(async scope => {
    scope.decorateRequest('officeId', '')
    scope.addHook('onRequest', async (request, reply) => {
      const key = request.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
      const officeId = key ? await officeByKey(pool, key) : null
      if (!officeId) return reply.code(401).send({ error: 'chave de API ausente ou inválida' })
      request.officeId = officeId
    })
    await scope.register(routes, { prefix: '/v1', pool })
  })

  return app
}
