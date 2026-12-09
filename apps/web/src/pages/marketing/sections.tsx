import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import bench from '../../data/benchmarks.json'
import { brl, num } from '../../lib/format'

const NAMES = [
  'Padaria Ipê',
  'Copel Energia',
  'Mercado Cerrado',
  'Oficina Jatobá',
  'Farmácia Aroeira',
  'Café Buriti',
  'Pet Sucupira',
  'Ótica Cedro',
  'Auto Peças Angico',
  'Gráfica Pequi'
]
const BANKS = ['Itaú 0912-3', 'Bradesco 221-0', 'Nubank 77-1', 'Sicredi 4410-2', 'Inter 0081-9']
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!

type Row = { id: string; name: string; bank: string; value: number; status: 'wait' | 'ok' | 'warn' }

export const LiveBoard = () => {
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(1284)
  const seq = useRef(4504)

  useEffect(() => {
    const timers = new Set<number>()
    const add = () => {
      const bad = Math.random() < 0.12
      const row: Row = {
        id: `${Math.random() < 0.7 ? 'NF' : 'BOL'} ${seq.current++}`,
        name: pick(NAMES),
        bank: pick(BANKS),
        value: Math.round(Math.random() * 480000) / 100,
        status: 'wait'
      }
      setRows(r => [row, ...r].slice(0, 7))
      const t = window.setTimeout(
        () => {
          setRows(r => r.map(x => (x.id === row.id ? { ...x, status: bad ? 'warn' : 'ok' } : x)))
          if (!bad) setTotal(n => n + 1)
          timers.delete(t)
        },
        900 + Math.random() * 900
      )
      timers.add(t)
    }
    for (let i = 0; i < 6; i++) add()
    const iv = window.setInterval(add, 1400)
    return () => {
      window.clearInterval(iv)
      timers.forEach(clearTimeout)
    }
  }, [])

  const chip = { wait: ['chip-wait', 'agente lendo'], ok: ['chip-ok', 'conciliado'], warn: ['chip-warn', 'valor divergente'] } as const

  return (
    <div className="reveal mt-12 overflow-hidden rounded-2xl border border-line bg-panel/80">
      <header className="flex justify-between border-b border-line px-6 py-4 font-mono text-xs text-muted">
        <span>
          <i className="mr-2 inline-block size-[7px] animate-pulse rounded-full bg-sap" />
          novembro 2026 (simulação)
        </span>
        <span>
          <b className="font-medium text-sap">{num(total)}</b> documentos conciliados
        </span>
      </header>
      <div className="h-[336px] overflow-hidden font-mono text-[13px]">
        {rows.map(r => (
          <div
            key={r.id}
            className="anim-row grid grid-cols-[90px_1fr_110px] items-center border-b border-line px-6 py-4 md:grid-cols-[110px_1.3fr_1fr_130px_140px]"
          >
            <span>{r.id}</span>
            <span>{r.name}</span>
            <span className="hidden text-muted md:block">{r.bank}</span>
            <span className="hidden md:block">{brl(r.value)}</span>
            <span className={`chip justify-self-end ${chip[r.status][0]}`}>{chip[r.status][1]}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const COMPARE = [
  ['Tempo por documento', '2 a 5 minutos', 'segundos, revisão só no que diverge'],
  ['Erros de digitação', 'comuns em fechamento apertado', 'leitura direta do XML, sem redigitar'],
  ['Rastreabilidade', 'planilha e memória da equipe', 'trilha de auditoria de cada decisão'],
  ['Divergências', 'descobertas no fim do mês', 'apontadas no dia, com explicação'],
  ['Escala', 'mais clientes, mais contratações', 'mais clientes, mesmo time']
]

export const Comparison = () => (
  <div className="reveal mt-12 overflow-x-auto" tabIndex={0} role="region" aria-label="Comparativo entre conciliação manual e com o Lastro">
    <table className="w-full min-w-[640px] text-left">
      <thead className="font-mono text-xs tracking-wider text-muted uppercase">
        <tr className="border-b border-line">
          <th className="py-4 pr-6 font-normal" />
          <th className="py-4 pr-6 font-normal">Manual</th>
          <th className="py-4 font-normal text-sap">Com o Lastro</th>
        </tr>
      </thead>
      <tbody>
        {COMPARE.map(([k, a, b]) => (
          <tr key={k} className="border-b border-line">
            <td className="py-5 pr-6 font-serif text-2xl">{k}</td>
            <td className="py-5 pr-6 text-muted">{a}</td>
            <td className="py-5 text-ink">{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

export const ListGrid = ({ items }: { items: [string, string][] }) => (
  <div className="mt-12 grid gap-x-12 md:grid-cols-2">
    {items.map(([label, tag], i) => (
      <div key={label} className="reveal flex items-baseline gap-4.5 border-t border-line py-5 text-[17px]">
        <small className="min-w-7 font-mono text-xs text-sap">{String(i + 1).padStart(2, '0')}</small>
        {label}
        <span className="ml-auto font-mono text-sm text-muted">{tag}</span>
      </div>
    ))}
  </div>
)

type Metric = { key: string; label: string; unit: string; value: number | null; baseline: number | null; how: string }

export const Engineering = () => {
  const metrics = bench.metrics as Metric[]
  const measured = bench.measuredAt !== null
  return (
    <>
      <div className="reveal mt-12 grid border-t border-line md:grid-cols-4">
        {metrics.map((m, i) => (
          <div key={m.key} className={`border-b border-line py-7 md:pr-6 ${i ? 'md:border-l md:pl-6' : ''}`}>
            <p className="text-sm text-muted">{m.label}</p>
            <p className="mt-2 font-serif text-5xl">
              {m.value === null ? (
                <span className="text-muted/50">--</span>
              ) : (
                <>{m.unit === 'R$' ? brl(m.value) : `${m.value.toLocaleString('pt-BR')} ${m.unit}`}</>
              )}
            </p>
            {m.baseline !== null && m.value !== null && (
              <p className="mt-1 font-mono text-xs text-sap">
                antes {m.baseline.toLocaleString('pt-BR')} {m.unit}
              </p>
            )}
            <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted">{m.how}</p>
          </div>
        ))}
      </div>
      <div className="reveal mt-6 flex flex-wrap items-center justify-between gap-4 font-mono text-xs text-muted">
        <span>
          {measured
            ? `última medição ${bench.measuredAt} / commit ${bench.commit}`
            : 'aguardando a primeira medição: os números entram aqui direto do CI, sem edição manual'}
        </span>
        <a
          href="https://github.com/Pedroaruana/Lastro-fiscal/tree/main/docs/benchmarks"
          target="_blank"
          rel="noreferrer"
          className="text-sap hover:underline"
        >
          ver metodologia no GitHub
        </a>
      </div>
    </>
  )
}

const SNIPPETS = {
  curl: `# chave em Configurações > Chaves de API
curl -X POST https://d3f2v11kh1v87k.cloudfront.net/v1/companies/$EMPRESA/documents \\
  -H "Authorization: Bearer $LASTRO_API_KEY" \\
  -H "Content-Type: application/xml" \\
  --data-binary @nfe-4471.xml

# 201 Created
{ "number": "4471", "amount": 1240, "status": "recebido" }`,
  sdk: `# entrada assíncrona: o arquivo vai para a fila (n8n, e-mail)
curl -X POST https://d3f2v11kh1v87k.cloudfront.net/v1/inbox \\
  -H "Authorization: Bearer $LASTRO_API_KEY" \\
  -H "Content-Type: application/xml" \\
  --data-binary @nfe-4471.xml

# 202 Accepted
{ "id": "b1c2...", "status": "queued" }`,
  mcp: `// claude_desktop_config.json
{
  "mcpServers": {
    "lastro": {
      "command": "node",
      "args": ["/caminho/Lastro-fiscal/apps/mcp/src/index.ts"],
      "env": { "LASTRO_API_KEY": "lst_..." }
    }
  }
}

> Quais notas de novembro do Café Buriti não bateram?`
}

type Tab = keyof typeof SNIPPETS

const ArchDiagram = () => {
  const box = (x: number, y: number, w: number, t: string, s: string, hot = false) => (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={56}
        rx={10}
        fill={hot ? 'rgba(28,48,20,.95)' : 'rgba(10,22,15,.92)'}
        stroke={hot ? '#C8F56A' : 'rgba(238,242,230,.2)'}
      />
      <text x={x + w / 2} y={y + 24} textAnchor="middle" className="fill-ink font-mono text-[12px]">
        {t}
      </text>
      <text x={x + w / 2} y={y + 42} textAnchor="middle" className="fill-muted font-mono text-[10px]">
        {s}
      </text>
    </g>
  )
  const line = (d: string) => <path d={d} fill="none" stroke="rgba(200,245,106,.55)" strokeWidth={1.2} markerEnd="url(#arr)" />
  return (
    <svg
      viewBox="0 0 560 420"
      className="h-auto w-full"
      role="img"
      aria-label="Arquitetura: entradas, API, fila, workers, agente, banco e MCP"
    >
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#C8F56A" />
        </marker>
      </defs>
      {box(10, 10, 160, 'web (React)', 'painel do escritório')}
      {box(200, 10, 160, 'n8n', 'e-mail e WhatsApp')}
      {box(390, 10, 160, 'clientes MCP', 'Claude, agentes')}
      {box(105, 120, 160, 'api (Fastify)', 'auth, RLS, OpenAPI', true)}
      {box(390, 120, 160, 'mcp-server', 'tools tipadas')}
      {box(105, 230, 160, 'fila', 'Postgres, SKIP LOCKED')}
      {box(10, 340, 160, 'worker', 'parse e conciliação', true)}
      {box(200, 340, 160, 'agente IA', 'extração e explicação', true)}
      {box(390, 340, 160, 'PostgreSQL', 'RDS, RLS por tenant')}
      {line('M90 66 L160 120')}
      {line('M280 66 L215 120')}
      {line('M470 66 L470 120')}
      {line('M390 148 L265 148')}
      {line('M185 176 L185 230')}
      {line('M150 286 L95 340')}
      {line('M170 368 L200 368')}
      {line('M360 368 L390 368')}
      {line('M265 160 C 380 200, 450 280, 465 340')}
    </svg>
  )
}

export const Developers = () => {
  const [tab, setTab] = useState<Tab>('curl')
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(SNIPPETS[tab])
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className="mt-12 grid gap-10 lg:grid-cols-[1.15fr_1fr]">
      <div className="reveal overflow-hidden rounded-2xl border border-line bg-[#050c08]">
        <div className="flex items-center border-b border-line px-3">
          {(['curl', 'sdk', 'mcp'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`cursor-pointer border-b-2 px-4 py-3.5 font-mono text-xs transition ${tab === t ? 'border-sap text-ink' : 'border-transparent text-muted hover:text-ink'}`}
            >
              {{ curl: 'REST', sdk: 'Fila', mcp: 'MCP' }[t]}
            </button>
          ))}
          <button onClick={() => void copy()} className="ml-auto cursor-pointer px-3 font-mono text-xs text-muted hover:text-sap">
            {copied ? 'copiado' : 'copiar'}
          </button>
        </div>
        <pre className="overflow-x-auto p-6 font-mono text-[13px] leading-relaxed text-soft" tabIndex={0} aria-label={`Exemplo ${tab}`}>
          <code>{SNIPPETS[tab]}</code>
        </pre>
      </div>
      <div className="reveal">
        <ArchDiagram />
        <p className="mt-4 font-mono text-xs leading-relaxed text-muted">
          Monorepo com pnpm. Docker, Kubernetes (EKS) com Helm e ArgoCD, Terraform na AWS, OpenTelemetry em todos os serviços.
        </p>
      </div>
    </div>
  )
}

const PLANS = [
  {
    name: 'Semente',
    price: 'R$ 0 / mês',
    items: ['até 200 documentos por mês', '1 usuário', 'XML e OFX', 'suporte pela comunidade'],
    cta: 'Começar grátis',
    hot: false
  },
  {
    name: 'Muda',
    price: 'R$ 290 / mês',
    items: ['até 3.000 documentos por mês', 'usuários ilimitados', 'PDF, e-mail e WhatsApp', 'agente explica divergências'],
    cta: 'Testar 14 dias',
    hot: true
  },
  {
    name: 'Floresta',
    price: 'sob consulta',
    items: ['volume ilimitado', 'SSO e papéis personalizados', 'API, webhooks e MCP', 'SLA de 99,9% e DPA assinado'],
    cta: 'Falar com a gente',
    hot: false
  }
]

export const Pricing = () => (
  <div className="reveal mt-14 grid border-t border-line md:grid-cols-3">
    {PLANS.map((p, i) => (
      <div
        key={p.name}
        className={`py-8 pr-7 ${i ? 'border-t border-line md:border-t-0 md:border-l md:pl-7' : ''} ${p.hot ? '-mt-px border-t-2 !border-t-sap' : ''}`}
      >
        <h3 className="font-serif text-4xl">{p.name}</h3>
        <p className="mt-2 mb-5 font-mono text-[15px] text-sap">{p.price}</p>
        <ul className="mb-7 space-y-2 text-[15px] text-muted">
          {p.items.map(x => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <Link to="/cadastro" className={`btn ${p.hot ? 'btn-primary' : ''}`}>
          {p.cta}
        </Link>
      </div>
    ))}
  </div>
)

const QA = [
  [
    'A IA pode errar a conciliação?',
    'Pode, por isso ela nunca decide sozinha nos casos duvidosos. Tudo que fica abaixo do limite de confiança vai para revisão humana com a explicação do agente, e cada decisão fica registrada na trilha de auditoria.'
  ],
  [
    'Preciso trocar meu sistema contábil?',
    'Não. O Lastro conversa com o que você já usa e exporta o resultado em planilha, CSV ou via API.'
  ],
  [
    'Como fica a LGPD com os dados dos meus clientes?',
    'Seu escritório é o controlador e o Lastro é o operador. Assinamos um acordo de tratamento de dados (DPA), armazenamos tudo no Brasil e excluímos os documentos ao fim do prazo de retenção que você definir.'
  ],
  [
    'A demo acima envia meus arquivos para algum servidor?',
    'Não. A demo da página roda inteira no seu navegador, com o mesmo algoritmo de conciliação determinística usado pelo worker.'
  ],
  [
    'Quanto tempo leva para começar?',
    'Uns 10 minutos: crie a conta, envie um lote de XML e um extrato OFX e veja a primeira conciliação acontecer.'
  ],
  ['Posso cancelar quando quiser?', 'Sim, sem multa. Você exporta todos os seus dados antes e nós apagamos o restante em até 30 dias.']
]

export const Faq = () => (
  <div className="reveal mt-12 max-w-[820px]">
    {QA.map(([q, a]) => (
      <details key={q} className="group border-t border-line py-5.5 last:border-b">
        <summary className="flex cursor-pointer list-none justify-between gap-4 text-[19px]">
          {q}
          <span className="font-mono text-sap transition group-open:rotate-45">+</span>
        </summary>
        <p className="mt-3.5 max-w-[680px] leading-relaxed text-muted">{a}</p>
      </details>
    ))}
  </div>
)
