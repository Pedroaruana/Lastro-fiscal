import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { AppDoc } from '../../data/mock'
import { answerFor } from '../../features/agent/answer'
import { routeQuestion } from '../../features/agent/route'
import { brl } from '../../lib/format'
import { PageTitle } from './AppLayout'
import { useStore } from './store'

type Msg = { id: number; role: 'user' | 'agent'; text: string; cites: AppDoc[]; tools: string[]; done: boolean; source?: string }

const SUGGESTIONS = [
  'Resuma o fechamento de novembro',
  'Quais notas estão divergentes?',
  'O que está pendente sem lançamento?',
  'Como está o Café Buriti?'
]

export const Agent = () => {
  const { docs, log, companies } = useStore()
  const [params] = useSearchParams()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const id = useRef(0)
  const end = useRef<HTMLDivElement>(null)
  const asked = useRef(false)
  const stream = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearInterval(stream.current), [])

  const ask = async (q: string) => {
    if (!q.trim() || busy) return
    const userId = id.current++
    const agentId = id.current++
    setMsgs(m => [
      ...m,
      { id: userId, role: 'user', text: q, cites: [], tools: [], done: true },
      { id: agentId, role: 'agent', text: '', cites: [], tools: [], done: false }
    ])
    setInput('')
    setBusy(true)
    log('consultou o agente', 'chat', q)

    const { call, source } = await routeQuestion(
      q,
      companies.map(c => c.name)
    )
    const a = answerFor(call, docs, companies)
    setMsgs(m => m.map(x => (x.id === agentId ? { ...x, cites: a.cites, tools: a.tools, source } : x)))
    const words = a.text.split(' ')
    let i = 0
    stream.current = window.setInterval(() => {
      i++
      setMsgs(m => m.map(x => (x.id === agentId ? { ...x, text: words.slice(0, i).join(' '), done: i >= words.length } : x)))
      if (i >= words.length) {
        window.clearInterval(stream.current)
        setBusy(false)
      }
    }, 28)
  }

  useEffect(() => {
    const docId = params.get('doc')
    if (!docId || asked.current) return
    const d = docs.find(x => x.id === docId)
    if (!d) return
    asked.current = true
    void ask(`Explique a ${d.kind} ${d.number}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void ask(input)
  }

  return (
    <>
      <PageTitle
        title={
          <>
            Pergunte ao <em>agente.</em>
          </>
        }
        sub="Ele consulta os documentos e extratos do escritório e cita as fontes."
      />
      <div className="flex min-h-[60vh] flex-col rounded-2xl border border-line">
        <div className="flex-1 space-y-8 overflow-y-auto p-6 md:p-8">
          {!msgs.length && (
            <div>
              <p className="font-serif text-3xl text-soft">Comece por aqui:</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {SUGGESTIONS.map(s => (
                  <button key={s} className="btn" onClick={() => void ask(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs.map(m =>
            m.role === 'user' ? (
              <p key={m.id} className="ml-auto max-w-[560px] rounded-2xl bg-ink/8 px-5 py-3 text-right">
                {m.text}
              </p>
            ) : (
              <div key={m.id} className="max-w-[720px]">
                {m.source && <p className="mb-1 font-mono text-[11px] text-sap">ferramenta escolhida por: {m.source}</p>}
                {m.tools.map(t => (
                  <p key={t} className="mb-1 font-mono text-[11px] text-muted">
                    tool: {t}
                  </p>
                ))}
                <p className="mt-2 text-lg leading-relaxed">
                  {m.text}
                  {!m.done && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-sap align-middle" />}
                </p>
                {m.done && m.cites.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {m.cites.map(c => (
                      <Link
                        key={c.id}
                        to={`/app/conciliacao?doc=${c.id}`}
                        className="rounded-lg border border-line-strong px-3 py-1.5 font-mono text-xs text-soft transition hover:border-sap hover:text-sap"
                      >
                        {c.kind} {c.number} / {brl(c.amount)}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )
          )}
          <div ref={end} />
        </div>
        <form onSubmit={submit} className="flex gap-2 border-t border-line p-4">
          <input
            className="field"
            placeholder="Pergunte sobre uma nota, empresa, divergências ou pendências"
            value={input}
            onChange={e => setInput(e.target.value)}
          />
          <button className="btn btn-primary shrink-0" disabled={busy || !input.trim()}>
            Enviar
          </button>
        </form>
      </div>
      <p className="mt-3 font-mono text-[11px] text-muted">
        O modelo de IA entende a pergunta e escolhe a ferramenta; os valores vêm dos dados do painel (demonstração). Se o modelo não
        responder, um roteador local assume.
      </p>
    </>
  )
}
