import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { openConsent } from '../lib/consent'

type Cmd = { label: string; group: string; run: (nav: ReturnType<typeof useNavigate>) => void }

const go = (path: string) => (nav: ReturnType<typeof useNavigate>) => nav(path)
const anchor = (hash: string) => () => {
  window.location.href = `/${hash}`
}

const COMMANDS: Cmd[] = [
  { label: 'Painel do mês', group: 'App', run: go('/app') },
  { label: 'Inbox de documentos', group: 'App', run: go('/app/inbox') },
  { label: 'Conciliação assistida', group: 'App', run: go('/app/conciliacao') },
  { label: 'Empresas clientes', group: 'App', run: go('/app/empresas') },
  { label: 'Conta e segurança (2FA, sessões, senha)', group: 'App', run: go('/app/conta') },
  { label: 'Perguntar ao agente', group: 'App', run: go('/app/agente') },
  { label: 'Trilha de auditoria', group: 'App', run: go('/app/auditoria') },
  { label: 'Configurações', group: 'App', run: go('/app/configuracoes') },
  { label: 'Testar a demo', group: 'Site', run: anchor('#demo') },
  { label: 'Calculadora de economia', group: 'Site', run: anchor('#calculadora') },
  { label: 'API e MCP', group: 'Site', run: anchor('#desenvolvedores') },
  { label: 'Engenharia aberta', group: 'Site', run: anchor('#engenharia') },
  { label: 'Preços', group: 'Site', run: anchor('#precos') },
  { label: 'Changelog', group: 'Site', run: go('/changelog') },
  { label: 'Status dos sistemas', group: 'Site', run: go('/status') },
  { label: 'Entrar', group: 'Conta', run: go('/entrar') },
  { label: 'Criar conta', group: 'Conta', run: go('/cadastro') },
  { label: 'Política de privacidade', group: 'Legal', run: go('/legal#privacidade') },
  { label: 'Preferências de cookies', group: 'Legal', run: () => openConsent() },
  {
    label: 'Código no GitHub',
    group: 'Legal',
    run: () => window.open('https://github.com/Pedroaruana/Lastro-fiscal', '_blank', 'noopener')
  }
]

export const PALETTE_EVENT = 'lastro:palette'
export const openPalette = () => window.dispatchEvent(new Event(PALETTE_EVENT))

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export const CommandPalette = () => {
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const list = useMemo(() => {
    const t = norm(q.trim())
    return t ? COMMANDS.filter(c => norm(`${c.label} ${c.group}`).includes(t)) : COMMANDS
  }, [q])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(o => !o)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener(PALETTE_EVENT, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(PALETTE_EVENT, onOpen)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setQ('')
    setIdx(0)
    requestAnimationFrame(() => input.current?.focus())
  }, [open])

  const run = (c: Cmd | undefined) => {
    if (!c) return
    setOpen(false)
    c.run(nav)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[14vh]">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Fechar paleta de comandos"
        className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos"
        className="relative w-full max-w-[560px] overflow-hidden rounded-2xl border border-line-strong bg-panel"
      >
        <input
          ref={input}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={list[idx] ? `palette-${idx}` : undefined}
          aria-label="Buscar comando"
          value={q}
          onChange={e => {
            setQ(e.target.value)
            setIdx(0)
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setIdx(i => Math.min(i + 1, list.length - 1))
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault()
              setIdx(i => Math.max(i - 1, 0))
            }
            if (e.key === 'Enter') run(list[idx])
          }}
          placeholder="Ir para..."
          className="w-full border-b border-line bg-transparent px-5 py-4 text-ink placeholder:text-muted focus:outline-none"
        />
        <ul id="palette-list" className="max-h-[50vh] overflow-y-auto py-2" role="listbox">
          {list.map((c, i) => (
            <li
              key={c.label}
              id={`palette-${i}`}
              role="option"
              aria-selected={i === idx}
              onMouseEnter={() => setIdx(i)}
              onClick={() => run(c)}
              onKeyDown={e => e.key === 'Enter' && run(c)}
              className={`flex cursor-pointer items-center justify-between px-5 py-2.5 text-sm ${i === idx ? 'bg-ink/8 text-ink' : 'text-soft'}`}
            >
              <span>{c.label}</span>
              <span className="font-mono text-[11px] text-muted">{c.group}</span>
            </li>
          ))}
          {!list.length && <li className="px-5 py-6 text-center text-sm text-muted">Nada encontrado.</li>}
        </ul>
        <div className="flex gap-4 border-t border-line px-5 py-2.5 font-mono text-[11px] text-muted">
          <span>↑↓ navegar</span>
          <span>enter abrir</span>
          <span>esc fechar</span>
        </div>
      </div>
    </div>
  )
}

export const PaletteHint = () => {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <button
      onClick={openPalette}
      className="hidden cursor-pointer items-center gap-2 rounded-lg border border-line-strong px-2.5 py-1.5 font-mono text-[11px] text-muted transition hover:text-ink md:flex"
      title="Abrir paleta de comandos"
      aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}
    >
      {mac ? '⌘' : 'Ctrl'} K<span className="sr-only">, abrir paleta de comandos</span>
    </button>
  )
}
