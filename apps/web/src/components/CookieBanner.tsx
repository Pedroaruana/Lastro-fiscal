import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { OPEN_EVENT, readConsent, saveConsent } from '../lib/consent'

export const CookieBanner = () => {
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const [marketing, setMarketing] = useState(false)

  useEffect(() => {
    const show = () => {
      const c = readConsent()
      setAnalytics(!!c?.analytics)
      setMarketing(!!c?.marketing)
      setOpen(true)
    }
    const timer = readConsent() ? undefined : window.setTimeout(show, 2400)
    window.addEventListener(OPEN_EVENT, show)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener(OPEN_EVENT, show)
    }
  }, [])

  const close = (a: boolean, m: boolean) => {
    saveConsent(a, m)
    setOpen(false)
    setCustom(false)
  }

  const toggles = [
    { label: 'Necessários', hint: 'login, segurança e suas preferências', checked: true, disabled: true, set: () => {} },
    { label: 'Análise', hint: 'uso agregado e anônimo das páginas', checked: analytics, disabled: false, set: setAnalytics },
    { label: 'Marketing', hint: 'medir campanhas e anúncios', checked: marketing, disabled: false, set: setMarketing }
  ]

  return (
    <div
      role="dialog"
      aria-label="Preferências de cookies"
      inert={!open}
      className={`fixed bottom-6 left-6 z-50 w-[min(400px,calc(100vw-48px))] rounded-2xl border border-line-strong bg-panel p-5 text-sm leading-relaxed text-soft transition duration-500 ${open ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-5 opacity-0'}`}
    >
      <p className="mb-1.5 font-medium text-ink">Cookies</p>
      <p>
        Usamos cookies necessários para o site funcionar. Com a sua permissão, usamos também cookies de análise para melhorar o produto.{' '}
        <Link to="/legal#cookies" className="text-sap underline-offset-2 hover:underline">
          Saiba mais
        </Link>
      </p>
      {custom && (
        <div className="mt-3 border-t border-line">
          {toggles.map(t => (
            <label key={t.label} className="flex items-center justify-between gap-3 border-b border-line py-3">
              <span>
                {t.label}
                <small className="block text-xs text-muted">{t.hint}</small>
              </span>
              <input
                type="checkbox"
                className="size-4.5 accent-sap"
                checked={t.checked}
                disabled={t.disabled}
                onChange={e => t.set(e.target.checked)}
              />
            </label>
          ))}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn btn-sm" onClick={() => close(false, false)}>
          Rejeitar opcionais
        </button>
        <button className="btn btn-sm" onClick={() => (custom ? close(analytics, marketing) : setCustom(true))}>
          {custom ? 'Salvar escolhas' : 'Personalizar'}
        </button>
        <button className="btn btn-sm btn-primary" onClick={() => close(true, true)}>
          Aceitar todos
        </button>
      </div>
    </div>
  )
}
