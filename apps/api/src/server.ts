import './telemetry.ts'
import { buildApp } from './app.ts'
import { createPool } from './db.ts'

const url = process.env.DATABASE_URL
if (!url) throw new Error('defina DATABASE_URL')

const pool = createPool(url)
const app = await buildApp({ pool, logger: true, inlineQueue: process.env.INLINE_QUEUE === 'true', rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 300) })

const stop = async () => {
  await app.close()
  await pool.end()
  process.exit(0)
}
process.on('SIGTERM', () => void stop())
process.on('SIGINT', () => void stop())

await app.listen({ port: Number(process.env.PORT ?? 3333), host: '0.0.0.0' })
