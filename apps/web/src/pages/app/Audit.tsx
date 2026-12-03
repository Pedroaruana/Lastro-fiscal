import { useMemo, useState } from 'react'
import type { Actor } from '../../data/mock'
import { PageTitle } from './AppLayout'
import { useStore } from './store'

const ACTOR_STYLE: Record<Actor['type'], string> = { humano: 'chip-ok', agente: 'chip-warn', sistema: 'chip-wait' }

const toCsv = (rows: string[][]) => rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')

export const Audit = () => {
  const { audit } = useStore()
  const [type, setType] = useState<'todos' | Actor['type']>('todos')
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const t = q.toLowerCase()
    return audit.filter(
      e =>
        (type === 'todos' || e.actor.type === type) &&
        (!t || `${e.actor.name} ${e.action} ${e.target} ${e.detail ?? ''}`.toLowerCase().includes(t))
    )
  }, [audit, type, q])

  const exportCsv = () => {
    const csv = toCsv([
      ['data', 'tipo', 'ator', 'ação', 'alvo', 'detalhe'],
      ...list.map(e => [e.at, e.actor.type, e.actor.name, e.action, e.target, e.detail ?? ''])
    ])
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'lastro-auditoria-2026-11.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageTitle
        title={
          <>
            Trilha de <em>auditoria.</em>
          </>
        }
        sub="Quem fez o quê, quando. Humano, agente ou sistema. Imutável."
      >
        <button className="btn" onClick={exportCsv}>
          Exportar CSV
        </button>
      </PageTitle>
      <div className="mb-6 flex flex-wrap gap-3">
        {(['todos', 'humano', 'agente', 'sistema'] as const).map(t => (
          <button
            key={t}
            onClick={() => setType(t)}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm capitalize transition ${type === t ? 'bg-ink/10 text-ink' : 'text-muted hover:text-ink'}`}
          >
            {t}
          </button>
        ))}
        <input className="field ml-auto w-64 py-2" placeholder="Filtrar" value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <ol className="relative border-l border-line pl-6">
        {list.slice(0, 120).map(e => (
          <li key={e.id} className="relative pb-6">
            <span
              className={`absolute top-1.5 -left-[29px] size-2 rounded-full ${e.actor.type === 'humano' ? 'bg-sap' : e.actor.type === 'agente' ? 'bg-resin' : 'bg-muted'}`}
            />
            <p className="font-mono text-xs text-muted">{new Date(e.at).toLocaleString('pt-BR')}</p>
            <p className="mt-1">
              <span className={`chip mr-2 ${ACTOR_STYLE[e.actor.type]}`}>{e.actor.type}</span>
              <b className="font-medium">{e.actor.name}</b> <span className="text-soft">{e.action}</span>{' '}
              <span className="font-mono text-sm">{e.target}</span>
            </p>
            {e.detail && <p className="mt-1 max-w-[720px] text-sm text-muted">{e.detail}</p>}
          </li>
        ))}
      </ol>
      {!list.length && <p className="text-muted">Nenhum evento com esses filtros.</p>}
    </>
  )
}
