import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { AppDoc, Company } from '../../data/mock'
import { brl, dateBR } from '../../lib/format'
import { PageTitle } from './AppLayout'
import { needsReview, useStore } from './store'

type Msg = { id: number; role: 'user' | 'agent'; text: string; cites: AppDoc[]; tools: string[]; done: boolean }

const SUGGESTIONS = [
  'Resuma o fechamento de novembro',
  'Quais notas estão divergentes?',
  'O que está pendente sem lançamento?',
  'Como está o Café Buriti?'
]

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

const explainDoc = (d: AppDoc, companies: Company[]) => {
  const companyName = (id: string) => companies.find(c => c.id === id)?.name ?? id
  const base = `${d.kind} ${d.number}, de ${companyName(d.companyId)} com ${d.counterpart}, valor ${brl(d.amount)}, emitida em ${dateBR(d.issuedAt)}.`
  if (d.status === 'divergente')
    return `${base} Encontrei o lançamento, mas o valor no extrato difere em ${brl(d.diff)}. Diferenças abaixo de 2% nesse padrão costumam ser tarifa bancária ou desconto concedido. Sugiro aprovar se houver tarifa prevista em contrato, ou pedir o comprovante ao cliente.`
  if (d.status === 'pendente')
    return `${base} Não achei nenhum ${d.direction === 'saida' ? 'crédito' : 'débito'} com valor compatível até 15 dias após a emissão. Pode ser pagamento ainda não feito, pago por outra conta ou parcelado. Sugiro perguntar ao cliente antes do fechamento.`
  return `${base} Está ${d.status}, com confiança de ${Math.round(d.confidence * 100)}%. ${d.explanation}`
}

const answer = (q: string, docs: AppDoc[], companies: Company[]): Omit<Msg, 'id' | 'role' | 'done'> => {
  const n = norm(q)
  const num = n.match(/\b(\d{4})\b/)?.[1]
  if (num) {
    const d = docs.find(x => x.number === num)
    if (d)
      return {
        text: explainDoc(d, companies),
        cites: [d],
        tools: [`get_document(number="${num}")`, `get_bank_transaction(id="${d.txId ?? 'null'}")`]
      }
    return { text: `Não encontrei nenhum documento com o número ${num} em novembro.`, cites: [], tools: [`get_document(number="${num}")`] }
  }
  const company = companies.find(c =>
    norm(c.name)
      .split(' ')
      .some(w => w.length > 3 && n.includes(w))
  )
  if (company) {
    const ds = docs.filter(d => d.companyId === company.id)
    const open = ds.filter(needsReview)
    return {
      text: `${company.name} tem ${ds.length} documentos em novembro. ${ds.length - open.length} já estão conciliados e ${open.length} precisam de revisão${open.length ? `, somando ${brl(open.reduce((s, d) => s + d.amount, 0))}` : ''}.${open.length ? ' Os itens abertos estão citados abaixo.' : ' Pode fechar o mês dessa empresa.'}`,
      cites: open.slice(0, 5),
      tools: [`list_documents(company="${company.cnpj}", period="2026-11")`]
    }
  }
  if (n.includes('diverg')) {
    const ds = docs.filter(d => d.status === 'divergente')
    const total = ds.reduce((s, d) => s + Math.abs(d.diff), 0)
    return {
      text: ds.length
        ? `São ${ds.length} documentos divergentes, com diferença total de ${brl(total)}. Todos ficaram dentro da tolerância de 2%, o padrão típico de tarifa ou desconto. Os maiores estão abaixo.`
        : 'Nenhum documento divergente agora.',
      cites: [...ds].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).slice(0, 5),
      tools: ['list_documents(status="divergente", period="2026-11")']
    }
  }
  if (n.includes('pendent') || n.includes('sem lanc') || n.includes('sem nota')) {
    const ds = docs.filter(d => d.status === 'pendente')
    return {
      text: ds.length
        ? `${ds.length} documentos estão sem lançamento correspondente, somando ${brl(ds.reduce((s, d) => s + d.amount, 0))}. Vale cobrar os clientes antes do dia 5.`
        : 'Nenhum documento pendente.',
      cites: ds.slice(0, 5),
      tools: ['list_documents(status="pendente", period="2026-11")']
    }
  }
  const open = docs.filter(needsReview)
  const done = docs.length - open.length
  const worst = companies.map(c => ({ c, n: open.filter(d => d.companyId === c.id).length })).sort((a, b) => b.n - a.n)[0]
  return {
    text: `Novembro tem ${docs.length} documentos. ${done} estão resolvidos (${Math.round((done / Math.max(docs.length, 1)) * 100)}%) e ${open.length} precisam de você.${worst?.n ? ` A empresa com mais itens abertos é ${worst.c.name}, com ${worst.n}.` : ''} Posso detalhar divergências, pendências ou uma nota específica pelo número.`,
    cites: open.slice(0, 3),
    tools: ['get_period_summary(period="2026-11")']
  }
}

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

  const ask = (q: string) => {
    if (!q.trim() || busy) return
    const a = answer(q, docs, companies)
    const userId = id.current++
    const agentId = id.current++
    setMsgs(m => [
      ...m,
      { id: userId, role: 'user', text: q, cites: [], tools: [], done: true },
      { id: agentId, role: 'agent', text: '', cites: a.cites, tools: a.tools, done: false }
    ])
    setInput('')
    setBusy(true)
    log('consultou o agente', 'chat', q)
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
    ask(`Explique a ${d.kind} ${d.number}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(input)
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
                  <button key={s} className="btn" onClick={() => ask(s)}>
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
        Modo demonstração: respostas montadas localmente a partir dos dados do painel. Com a API, o agente usa Claude com as mesmas tools
        tipadas do servidor MCP.
      </p>
    </>
  )
}
