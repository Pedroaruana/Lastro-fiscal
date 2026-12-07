// Uso:
//   node eval/run.ts baseline
//   node eval/run.ts worker https://lastro-agent.SEU.workers.dev
//   node eval/run.ts ollama qwen2.5:7b
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildMessages, keywordRoute, parseToolCall, type ToolCall } from '../../../packages/agent-core/src/index.ts'
import { isCorrect, type Case } from './score.ts'

const COMPANIES = ['Café Buriti Ltda', 'Oficina Jatobá ME', 'Farmácia Aroeira', 'Pet Sucupira', 'Gráfica Pequi', 'Ótica Cedro']
const cases = JSON.parse(readFileSync(join(import.meta.dirname, 'questions.json'), 'utf8')) as Case[]
const [provider = 'baseline', target = ''] = process.argv.slice(2)

const providers: Record<string, (q: string) => Promise<{ call: ToolCall | null; model: string }>> = {
  baseline: async q => ({ call: keywordRoute(q, COMPANIES), model: 'palavras-chave' }),
  worker: async q => {
    const res = await fetch(`${target}/api/route`, { method: 'POST', body: JSON.stringify({ question: q, companies: COMPANIES }) })
    const body = (await res.json()) as { call?: ToolCall; model?: string; error?: string }
    if (res.status >= 500 && !body.call && body.error === 'modelo indisponível') throw new Error('modelo indisponível')
    return { call: body.call ?? null, model: body.model ?? 'workers-ai' }
  },
  ollama: async q => {
    const model = target || 'qwen2.5:7b'
    const res = await fetch('http://127.0.0.1:11434/api/chat', {
      method: 'POST',
      body: JSON.stringify({ model, messages: buildMessages(q, COMPANIES), stream: false, options: { temperature: 0 } })
    })
    const body = (await res.json()) as { message?: { content?: string } }
    return { call: parseToolCall(body.message?.content), model }
  }
}

const route = providers[provider]
if (!route) throw new Error(`provedor desconhecido: ${provider}`)

let correct = 0
let model = ''
const times: number[] = []
const misses: string[] = []
for (const c of cases) {
  const t0 = performance.now()
  const r = await route(c.q)
  times.push(performance.now() - t0)
  model = r.model
  if (isCorrect(c.expect, r.call)) correct++
  else misses.push(`${c.q} -> ${JSON.stringify(r.call)}`)
}
times.sort((a, b) => a - b)

const result = {
  provider,
  model,
  cases: cases.length,
  correct,
  accuracy: Math.round((correct / cases.length) * 1000) / 10,
  medianMs: Math.round(times[Math.floor(times.length / 2)]!),
  misses
}
console.log(JSON.stringify(result, null, 2))
