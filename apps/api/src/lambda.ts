import awsLambdaFastify from '@fastify/aws-lambda'
import { buildApp } from './app.ts'
import { createPool } from './db.ts'

const url = process.env.DATABASE_URL
if (!url) throw new Error('defina DATABASE_URL')

type Proxy = (event: unknown, context: unknown) => Promise<unknown>
let proxy: Promise<Proxy> | undefined

const start = async () => {
  // Poucas conexões por instância: o pooler do Neon cuida do resto.
  const app = await buildApp({ pool: createPool(url, 2), logger: true, docs: false, originSecret: process.env.ORIGIN_SECRET, inlineQueue: true })
  const handler = awsLambdaFastify(app) as unknown as Proxy
  await app.ready()
  return handler
}

export const handler = async (event: unknown, context: unknown) => (await (proxy ??= start()))(event, context)
