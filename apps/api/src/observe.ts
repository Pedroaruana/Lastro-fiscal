import { metrics, SpanKind, SpanStatusCode, trace, type Counter, type Span } from '@opentelemetry/api'
import type { FastifyInstance, FastifyRequest } from 'fastify'

const tracer = trace.getTracer('lastro')
const seen = new WeakMap<FastifyRequest, { span: Span; started: number }>()

/** Um span e uma medida de duração por requisição. Sem SDK ligado, tudo vira operação vazia. */
export const observe = (app: FastifyInstance) => {
  const duration = metrics.getMeter('lastro').createHistogram('http.server.request.duration', {
    unit: 's',
    advice: { explicitBucketBoundaries: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5] }
  })

  app.addHook('onRequest', async request => {
    seen.set(request, { span: tracer.startSpan(request.method, { kind: SpanKind.SERVER }), started: performance.now() })
  })

  app.addHook('onResponse', async (request, reply) => {
    const current = seen.get(request)
    if (!current) return
    // O padrão da rota, nunca a URL: ids na URL explodiriam a cardinalidade e vazariam dados.
    const route = request.routeOptions.url ?? 'desconhecida'
    const attributes = { 'http.request.method': request.method, 'http.route': route, 'http.response.status_code': reply.statusCode }
    duration.record((performance.now() - current.started) / 1000, attributes)
    current.span.updateName(`${request.method} ${route}`)
    current.span.setAttributes(attributes)
    if (reply.statusCode >= 500) current.span.setStatus({ code: SpanStatusCode.ERROR })
    current.span.end()
  })
}

let jobCounter: Counter | undefined

export const countJob = (kind: string, status: string) => {
  jobCounter ??= metrics.getMeter('lastro').createCounter('lastro.jobs.processed')
  jobCounter.add(1, { kind, status })
}
