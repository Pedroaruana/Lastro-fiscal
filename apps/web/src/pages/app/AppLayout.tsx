import type { ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { CommandPalette, PaletteHint } from '../../components/CommandPalette'
import { Logo } from '../../components/Logo'
import { AppStoreProvider, needsReview, useStore } from './store'
import { api } from '../../lib/api'
import { Seo } from '../../lib/seo'

const NAV = [
  { to: '/app', label: 'Painel', end: true },
  { to: '/app/inbox', label: 'Inbox' },
  { to: '/app/conciliacao', label: 'Conciliação' },
  { to: '/app/empresas', label: 'Empresas' },
  { to: '/app/agente', label: 'Agente' },
  { to: '/app/auditoria', label: 'Auditoria' },
  { to: '/app/configuracoes', label: 'Configurações' }
]

const Sidebar = () => {
  const { docs, live, setLive } = useStore()
  const review = docs.filter(needsReview).length
  const incoming = docs.filter(d => d.status === 'recebido' || d.status === 'lendo').length

  return (
    <aside className="flex shrink-0 flex-col border-line bg-panel/60 md:sticky md:top-0 md:h-screen md:w-60 md:border-r">
      <div className="flex items-center justify-between border-b border-line px-5 py-5 md:border-0 md:pb-8">
        <Logo to="/app" size="text-[26px]" />
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 py-2 md:flex-col md:py-0">
        {NAV.map(n => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `flex shrink-0 items-center justify-between rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-ink/8 text-ink' : 'text-muted hover:text-ink'}`
            }
          >
            {n.label}
            {n.label === 'Conciliação' && review > 0 && <span className="ml-2 font-mono text-[11px] text-resin">{review}</span>}
            {n.label === 'Inbox' && incoming > 0 && <span className="ml-2 size-1.5 animate-pulse rounded-full bg-sap" />}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto hidden border-t border-line p-5 md:block">
        <label className="flex cursor-pointer items-center justify-between text-xs text-muted">
          Ingestão em tempo real
          <input type="checkbox" className="accent-sap" checked={live} onChange={e => setLive(e.target.checked)} />
        </label>
        <Link to="/app/conta" className="-mx-2 mt-5 flex items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-ink/6">
          <span className="grid size-8 place-items-center rounded-full bg-sap/15 font-mono text-xs text-sap">MC</span>
          <span className="text-sm leading-tight">
            <span className="block">Marina Costa</span>
            <span className="block text-xs text-muted">conta e segurança</span>
          </span>
        </Link>
      </div>
    </aside>
  )
}

const Shell = () => {
  const { me, error } = useStore()
  const nav = useNavigate()
  const logout = () =>
    api('/auth/logout', { method: 'POST' })
      .catch(() => {})
      .finally(() => nav('/entrar'))

  return (
    <div className="min-h-screen bg-bg md:flex">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 md:px-10">
          <p className="font-mono text-xs text-muted">{me?.office ?? 'Silva Contabilidade'} / novembro 2026</p>
          <div className="flex items-center gap-3">
            <PaletteHint />
            {me ? (
              <>
                <span className="chip chip-ok">conectado à API</span>
                <button className="btn btn-sm" onClick={() => void logout()}>
                  Sair
                </button>
              </>
            ) : (
              <span className="chip chip-warn">modo demonstração</span>
            )}
          </div>
        </header>
        {error && (
          <p className="border-b border-rust/30 bg-rust/8 px-5 py-2 text-sm text-rust md:px-10" role="alert">
            Não foi possível salvar: {error}
          </p>
        )}
        <div className="px-5 py-8 md:px-10 md:py-10">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export const AppLayout = () => (
  <AppStoreProvider>
    <Seo title="Painel" description="Área logada do Lastro." path="/app" noindex />
    <Shell />
    <CommandPalette />
  </AppStoreProvider>
)

export const PageTitle = ({ title, sub, children }: { title: ReactNode; sub?: string; children?: ReactNode }) => (
  <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="h-display text-5xl md:text-6xl">{title}</h1>
      {sub && <p className="mt-2 text-muted">{sub}</p>}
    </div>
    {children}
  </div>
)
