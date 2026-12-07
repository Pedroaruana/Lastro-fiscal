import { buildMessages, cleanCompanies, MAX_QUESTION, parseToolCall } from '../../../packages/agent-core/src/index.ts'

export type Env = {
  AI: { run: (model: string, input: Record<string, unknown>) => Promise<unknown> }
  MODEL: string
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

const readBody = async (request: Request) => {
  try {
    const body = (await request.json()) as { question?: unknown; companies?: unknown }
    return { question: typeof body.question === 'string' ? body.question.trim() : '', companies: cleanCompanies(body.companies) }
  } catch {
    return { question: '', companies: [] }
  }
}

export const handle = async (request: Request, env: Env) => {
  const { pathname } = new URL(request.url)
  if (pathname === '/api/health') return json({ ok: true, model: env.MODEL })
  if (pathname !== '/api/route') return json({ error: 'rota inexistente' }, 404)
  if (request.method !== 'POST') return json({ error: 'use POST' }, 405)

  const { question, companies } = await readBody(request)
  if (!question || question.length > MAX_QUESTION) return json({ error: `pergunta vazia ou acima de ${MAX_QUESTION} caracteres` }, 400)

  try {
    const result = (await env.AI.run(env.MODEL, { messages: buildMessages(question, companies), max_tokens: 80, temperature: 0 })) as {
      response?: unknown
    }
    const call = parseToolCall(result.response)
    return call ? json({ call, model: env.MODEL }) : json({ error: 'o modelo não devolveu uma ferramenta válida' }, 502)
  } catch (error) {
    // Cota diária gratuita esgotada ou modelo indisponível: o site cai no roteador local.
    console.error(error)
    return json({ error: 'modelo indisponível' }, 503)
  }
}

export default { fetch: handle }
