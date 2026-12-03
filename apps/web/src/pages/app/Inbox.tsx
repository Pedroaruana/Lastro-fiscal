import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { DocStatus, Source } from '../../data/mock'
import { brl, timeBR } from '../../lib/format'
import { PageTitle } from './AppLayout'
import { STATUS_META, useStore } from './store'

const FILTERS: { key: 'todos' | DocStatus; label: string }[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'lendo', label: 'Em leitura' },
  { key: 'conciliado', label: 'Conciliados' },
  { key: 'divergente', label: 'Divergentes' },
  { key: 'pendente', label: 'Pendentes' }
]

const SOURCE_ICON: Record<Source, string> = { 'e-mail': '@', whatsapp: 'wa', upload: 'up', api: '{}' }

export const Inbox = () => {
  const { docs, companies, companyName } = useStore()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('todos')
  const [company, setCompany] = useState('todas')
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return docs.filter(d => {
      if (filter === 'lendo' && d.status !== 'lendo' && d.status !== 'recebido') return false
      if (filter !== 'todos' && filter !== 'lendo' && d.status !== filter) return false
      if (company !== 'todas' && d.companyId !== company) return false
      if (term && !`${d.number} ${d.counterpart}`.toLowerCase().includes(term)) return false
      return true
    })
  }, [docs, filter, company, q])

  return (
    <>
      <PageTitle
        title={
          <>
            Inbox de <em>documentos.</em>
          </>
        }
        sub="Tudo que chega por e-mail, WhatsApp, upload ou API, em tempo real."
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm transition ${filter === f.key ? 'bg-ink/10 text-ink' : 'text-muted hover:text-ink'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          className="field ml-auto w-auto py-2"
          value={company}
          onChange={e => setCompany(e.target.value)}
          aria-label="Filtrar por empresa"
        >
          <option value="todas">Todas as empresas</option>
          {companies.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input className="field w-56 py-2" placeholder="Buscar número ou nome" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line" tabIndex={0} role="region" aria-label="Lista de documentos">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="text-left font-mono text-[11px] text-muted">
            <tr className="border-b border-line">
              {['origem', 'documento', 'empresa', 'contraparte', 'valor', 'recebido', 'status'].map(h => (
                <th key={h} className="px-5 py-3 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(0, 80).map(d => (
              <tr key={d.id} className={`border-b border-line last:border-0 ${d.id.startsWith('live') ? 'anim-row' : ''}`}>
                <td className="px-5 py-3.5">
                  <span className="grid size-7 place-items-center rounded-md bg-ink/6 font-mono text-[10px] text-muted" title={d.source}>
                    {SOURCE_ICON[d.source]}
                  </span>
                </td>
                <td className="px-5 py-3.5 font-mono">
                  <Link to={`/app/documentos/${d.id}`} className="hover:text-sap">
                    {d.kind} {d.number}
                  </Link>
                </td>
                <td className="px-5 py-3.5 text-soft">{companyName(d.companyId)}</td>
                <td className="px-5 py-3.5 text-soft">{d.counterpart}</td>
                <td className="px-5 py-3.5 font-mono">{brl(d.amount)}</td>
                <td className="px-5 py-3.5 font-mono text-muted">
                  {new Date(d.receivedAt).toLocaleDateString('pt-BR')} {timeBR(new Date(d.receivedAt)).slice(0, 5)}
                </td>
                <td className="px-5 py-3.5">
                  <span className={`chip ${STATUS_META[d.status].chip}`}>{STATUS_META[d.status].label}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="p-8 text-center text-muted">Nenhum documento com esses filtros.</p>}
      </div>
      <p className="mt-3 font-mono text-xs text-muted">
        {list.length} documentos{list.length > 80 ? ', mostrando os 80 mais recentes' : ''}
      </p>
    </>
  )
}
