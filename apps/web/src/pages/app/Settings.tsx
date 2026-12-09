import type { ReactNode } from 'react'
import { useState } from 'react'
import { TEAM } from '../../data/mock'
import { api, message } from '../../lib/api'
import { PageTitle } from './AppLayout'
import { useStore } from './store'

const TABS = ['Equipe', 'Dados e LGPD', 'Chaves de API', 'Webhooks', 'Plano'] as const
type Tab = (typeof TABS)[number]
const ROLES = ['Administrador', 'Contador', 'Assistente', 'Somente leitura']
const EVENTS = ['document.received', 'reconciliation.matched', 'reconciliation.diverged', 'reconciliation.approved']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const Row = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) => (
  <div className="grid gap-3 border-b border-line py-5 md:grid-cols-[1fr_auto] md:items-center">
    <div>
      <p>{title}</p>
      {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
    </div>
    <div>{children}</div>
  </div>
)

const Team = () => {
  const { log } = useStore()
  const [members, setMembers] = useState(
    TEAM.map((name, i) => ({
      name,
      email: `${name.split(' ')[0]!.toLowerCase()}@silvacontabil.com.br`,
      role: ROLES[Math.min(i, 2)]!,
      pending: false
    }))
  )
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  const invite = () => {
    if (!EMAIL.test(email)) return setError('Digite um e-mail válido')
    if (members.some(m => m.email === email)) return setError('Essa pessoa já está na equipe')
    setMembers([...members, { name: email.split('@')[0]!, email, role: 'Assistente', pending: true }])
    log('convidou membro', email, 'papel Assistente')
    setEmail('')
    setError('')
  }

  return (
    <>
      {members.map(m => (
        <Row key={m.email} title={m.name} sub={`${m.email}${m.pending ? ' / convite pendente' : ''}`}>
          <select
            className="field w-48 py-2"
            value={m.role}
            aria-label={`Papel de ${m.name}`}
            onChange={e => {
              setMembers(ms => ms.map(x => (x.email === m.email ? { ...x, role: e.target.value } : x)))
              log('alterou papel', m.email, `${m.role} para ${e.target.value}`)
            }}
          >
            {ROLES.map(r => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Row>
      ))}
      <div className="mt-6 flex max-w-lg gap-2">
        <input className="field" placeholder="email@escritorio.com.br" value={email} onChange={e => setEmail(e.target.value)} />
        <button className="btn btn-primary shrink-0" onClick={invite}>
          Convidar
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-rust">{error}</p>}
    </>
  )
}

const Data = () => {
  const { log } = useStore()
  const [years, setYears] = useState('5')
  const [mask, setMask] = useState(true)
  const [confirm, setConfirm] = useState('')
  const [requested, setRequested] = useState(false)

  return (
    <>
      <Row title="Retenção de documentos fiscais" sub="Depois desse prazo, documentos e extratos são excluídos automaticamente.">
        <select
          className="field w-40 py-2"
          value={years}
          onChange={e => {
            setYears(e.target.value)
            log('alterou retenção', 'documentos', `${e.target.value} anos`)
          }}
        >
          {['1', '2', '5', '10'].map(y => (
            <option key={y} value={y}>
              {y} {y === '1' ? 'ano' : 'anos'}
            </option>
          ))}
        </select>
      </Row>
      <Row title="Mascarar CPF e CNPJ nos logs" sub="Os registros técnicos guardam só os 4 últimos dígitos.">
        <input
          type="checkbox"
          className="size-5 accent-sap"
          checked={mask}
          onChange={e => {
            setMask(e.target.checked)
            log('alterou mascaramento de logs', 'privacidade', e.target.checked ? 'ativado' : 'desativado')
          }}
        />
      </Row>
      <Row
        title="Exportar todos os dados (portabilidade)"
        sub="Arquivo com documentos, conciliações e auditoria. Fica pronto em alguns minutos."
      >
        <button
          className="btn"
          disabled={requested}
          onClick={() => {
            setRequested(true)
            log('solicitou exportação completa', 'escritório', 'LGPD art. 18, V')
          }}
        >
          {requested ? 'Solicitado' : 'Solicitar exportação'}
        </button>
      </Row>
      <Row title="Acordo de tratamento de dados (DPA)" sub="Contrato entre o escritório (controlador) e o Lastro (operador).">
        <a href="/legal#privacidade" className="btn">
          Ver DPA
        </a>
      </Row>
      <div className="mt-10 rounded-2xl border border-rust/30 p-6">
        <p className="text-rust">Excluir escritório</p>
        <p className="mt-1 text-sm text-muted">
          Apaga todos os dados em até 30 dias, exceto o que a lei obriga a guardar. Não dá para desfazer.
        </p>
        <div className="mt-4 flex max-w-lg gap-2">
          <input
            className="field"
            placeholder='Digite "excluir" para confirmar'
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
          />
          <button
            className="btn shrink-0 border-rust/50 text-rust"
            disabled={confirm !== 'excluir'}
            onClick={() => {
              log('solicitou exclusão do escritório', 'escritório')
              setConfirm('')
            }}
          >
            Excluir
          </button>
        </div>
      </div>
    </>
  )
}

const randomKey = () => `lst_live_${Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('')}`

const Keys = () => {
  const { log, me } = useStore()
  const [keys, setKeys] = useState(me ? [] : [{ id: 'k1', name: 'integração ERP', last4: 'a91f', created: '28/11/2026' }])
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [fresh, setFresh] = useState<string | null>(null)

  const create = async () => {
    const label = name.trim() || 'nova chave'
    let key: string
    try {
      // Com sessão, a chave vale de verdade na API e substitui a anterior.
      key = me ? (await api<{ key: string }>('/auth/api-key', { method: 'POST', body: {} })).key : randomKey()
    } catch (e) {
      setError(message(e))
      return
    }
    setError('')
    setKeys([...keys, { id: crypto.randomUUID(), name: label, last4: key.slice(-4), created: new Date().toLocaleDateString('pt-BR') }])
    setFresh(key)
    setName('')
    log('criou chave de API', label)
  }

  return (
    <>
      {fresh && (
        <div className="mb-6 rounded-2xl border border-sap/40 bg-sap/5 p-5">
          <p className="text-sm">Copie agora. Por segurança, ela não aparece de novo.</p>
          <div className="mt-3 flex items-center gap-3 font-mono text-sm">
            <code className="truncate">{fresh}</code>
            <button className="shrink-0 cursor-pointer text-sap" onClick={() => void navigator.clipboard.writeText(fresh)}>
              copiar
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="mb-4 text-sm text-rust" role="alert">
          {error}
        </p>
      )}
      {me && <p className="mb-4 text-sm text-muted">Uma chave por escritório. Gerar outra invalida a anterior. Use no n8n e no MCP.</p>}
      {keys.map(k => (
        <Row key={k.id} title={k.name} sub={`lst_live_...${k.last4} / criada em ${k.created}`}>
          <button
            className="btn btn-sm"
            onClick={() => {
              setKeys(keys.filter(x => x.id !== k.id))
              log('revogou chave de API', k.name)
            }}
          >
            Revogar
          </button>
        </Row>
      ))}
      <div className="mt-6 flex max-w-lg gap-2">
        <input className="field" placeholder="Nome da chave" value={name} onChange={e => setName(e.target.value)} />
        <button className="btn btn-primary shrink-0" onClick={() => void create()}>
          Criar chave
        </button>
      </div>
    </>
  )
}

const isHttps = (raw: string) => {
  try {
    return new URL(raw).protocol === 'https:'
  } catch {
    return false
  }
}

const Webhooks = () => {
  const { log } = useStore()
  const [hooks, setHooks] = useState([
    { url: 'https://erp.silvacontabil.com.br/hooks/lastro', events: ['reconciliation.matched', 'reconciliation.diverged'] }
  ])
  const [url, setUrl] = useState('')
  const [events, setEvents] = useState<string[]>([EVENTS[1]!])
  const [error, setError] = useState('')

  const add = () => {
    if (!isHttps(url)) return setError('Use uma URL https válida')
    if (!events.length) return setError('Escolha pelo menos um evento')
    setHooks([...hooks, { url, events }])
    log('criou webhook', url, events.join(', '))
    setUrl('')
    setError('')
  }

  return (
    <>
      {hooks.map(h => (
        <Row key={h.url} title={h.url} sub={h.events.join(', ')}>
          <button
            className="btn btn-sm"
            onClick={() => {
              setHooks(hooks.filter(x => x.url !== h.url))
              log('removeu webhook', h.url)
            }}
          >
            Remover
          </button>
        </Row>
      ))}
      <div className="mt-6 max-w-xl space-y-3">
        <input
          className="field font-mono"
          placeholder="https://seu-sistema.com/webhooks/lastro"
          value={url}
          onChange={e => setUrl(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          {EVENTS.map(ev => {
            const on = events.includes(ev)
            return (
              <button
                key={ev}
                onClick={() => setEvents(on ? events.filter(x => x !== ev) : [...events, ev])}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 font-mono text-xs transition ${on ? 'border-sap text-sap' : 'border-line-strong text-muted'}`}
              >
                {ev}
              </button>
            )
          })}
        </div>
        {error && <p className="text-sm text-rust">{error}</p>}
        <button className="btn btn-primary" onClick={add}>
          Adicionar webhook
        </button>
        <p className="font-mono text-[11px] text-muted">
          Cada entrega é assinada com HMAC-SHA256 no header Lastro-Signature e reenviada com backoff exponencial.
        </p>
      </div>
    </>
  )
}

const Plan = () => {
  const { docs } = useStore()
  const used = docs.length
  const limit = 3000
  return (
    <>
      <Row title="Plano Muda" sub="R$ 290 por mês, renova em 01/12/2026">
        <button className="btn">Mudar para Floresta</button>
      </Row>
      <div className="py-6">
        <div className="flex justify-between text-sm">
          <span>Documentos neste mês</span>
          <span className="font-mono">
            {used} / {limit.toLocaleString('pt-BR')}
          </span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line-strong">
          <div className="h-full bg-sap" style={{ width: `${Math.min((used / limit) * 100, 100)}%` }} />
        </div>
      </div>
      <Row title="Forma de pagamento" sub="Boleto bancário">
        <button className="btn">Alterar</button>
      </Row>
    </>
  )
}

export const Settings = () => {
  const [tab, setTab] = useState<Tab>('Equipe')
  return (
    <>
      <PageTitle
        title={
          <>
            Configurações do <em>escritório.</em>
          </>
        }
      />
      <div className="mb-8 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`shrink-0 cursor-pointer border-b-2 px-4 py-3 text-sm transition ${tab === t ? 'border-sap text-ink' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="max-w-[860px]">
        {tab === 'Equipe' && <Team />}
        {tab === 'Dados e LGPD' && <Data />}
        {tab === 'Chaves de API' && <Keys />}
        {tab === 'Webhooks' && <Webhooks />}
        {tab === 'Plano' && <Plan />}
      </div>
    </>
  )
}
