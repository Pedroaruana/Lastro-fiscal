import { keywordRoute, toToolCall, type ToolCall } from '@lastro/agent-core'

export type Routed = { call: ToolCall; source: string }

const LOCAL = 'roteador local'
// A primeira chamada ao modelo pode levar uns 5 s.
const TIMEOUT_MS = 12_000

/** Pergunta ao modelo qual ferramenta usar. Sem resposta válida, decide localmente. */
export const routeQuestion = async (question: string, companies: string[], request: typeof fetch = fetch): Promise<Routed> => {
  try {
    const res = await request('/api/route', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question, companies }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    if (res.ok) {
      const body = (await res.json()) as { call?: unknown; model?: unknown }
      const call = toToolCall(body.call)
      if (call) return { call, source: typeof body.model === 'string' ? body.model : 'modelo' }
    }
  } catch {
    // sem rede, tempo esgotado ou resposta que não é JSON: segue no roteador local
  }
  return { call: keywordRoute(question, companies), source: LOCAL }
}
