import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { openConsent } from '../lib/consent'
import { CommandPalette, PaletteHint } from './CommandPalette'
import { CookieBanner } from './CookieBanner'
import { Logo } from './Logo'

const NAV = [
  { href: '/#demo', label: 'Demo' },
  { href: '/#integracoes', label: 'Integrações' },
  { href: '/#desenvolvedores', label: 'Desenvolvedores' },
  { href: '/#precos', label: 'Preços' },
  { href: '/#faq', label: 'FAQ' }
]

const MarketingNav = () => {
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const on = () => setScrolled(pathname !== '/' || window.scrollY > window.innerHeight * 0.6)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [pathname])

  return (
    <nav
      className={`fixed inset-x-0 top-0 z-40 flex items-center gap-8 border-b px-5 py-5 text-sm transition duration-500 md:px-10 ${scrolled ? 'border-line bg-bg/85 backdrop-blur-md' : 'border-transparent'}`}
    >
      <span className="mr-auto flex items-center gap-3">
        <Logo />
        <Link
          to="/changelog"
          className="hidden rounded-full border border-line-strong px-2 py-0.5 font-mono text-[10px] text-muted transition hover:text-sap sm:block"
        >
          v0.1.0
        </Link>
      </span>
      {NAV.map(n => (
        <a key={n.href} href={n.href} className="hidden text-muted transition hover:text-ink lg:block">
          {n.label}
        </a>
      ))}
      <PaletteHint />
      <Link to="/entrar" className="hidden text-muted transition hover:text-ink sm:block">
        Entrar
      </Link>
      <Link to="/cadastro" className="btn">
        Criar conta
      </Link>
    </nav>
  )
}

const FOOTER = [
  {
    title: 'Produto',
    links: [
      ['/#raizes', 'Como funciona'],
      ['/#demo', 'Demo'],
      ['/#calculadora', 'Calculadora'],
      ['/#seguranca', 'Segurança'],
      ['/#precos', 'Preços']
    ]
  },
  {
    title: 'Desenvolvedores',
    links: [
      ['/#desenvolvedores', 'API e MCP'],
      ['/#engenharia', 'Engenharia aberta'],
      ['/changelog', 'Changelog'],
      ['/status', 'Status'],
      ['https://github.com/Pedroaruana/Lastro-fiscal', 'GitHub']
    ]
  },
  {
    title: 'Legal',
    links: [
      ['/legal#termos', 'Termos de uso'],
      ['/legal#privacidade', 'Política de privacidade'],
      ['/legal#cookies', 'Política de cookies'],
      ['/legal#lgpd', 'LGPD e seus direitos']
    ]
  }
]

const Footer = () => (
  <footer className="relative z-10 border-t border-line bg-[#030805] pt-18 pb-9 text-sm">
    <div className="mx-auto max-w-[1180px] px-5 md:px-10">
      <div className="grid grid-cols-2 gap-10 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Logo size="text-[28px]" />
          <p className="mt-3 max-w-[300px] leading-relaxed text-muted">
            Conciliação fiscal com agentes de IA para escritórios de contabilidade.
          </p>
        </div>
        {FOOTER.map(col => (
          <div key={col.title}>
            <h4 className="mb-4 font-mono text-xs tracking-[0.14em] text-muted uppercase">{col.title}</h4>
            {col.links.map(([href, label]) =>
              href!.startsWith('http') ? (
                <a key={href} href={href} target="_blank" rel="noreferrer" className="block py-1.5 text-soft hover:text-sap">
                  {label}
                </a>
              ) : (
                <a key={href} href={href} className="block py-1.5 text-soft hover:text-sap">
                  {label}
                </a>
              )
            )}
            {col.title === 'Legal' && (
              <button onClick={openConsent} className="block cursor-pointer py-1.5 text-left text-soft hover:text-sap">
                Preferências de cookies
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="mt-14 flex flex-col gap-2.5 border-t border-line pt-6 font-mono text-xs text-muted md:flex-row md:justify-between">
        <span>© 2026 Lastro. Encarregado de dados: privacidade@lastro.app</span>
        <a href="https://github.com/Pedroaruana/Lastro-fiscal" target="_blank" rel="noreferrer" className="hover:text-ink">
          projetado e construído por Pedroaruana / React, Node, AWS
        </a>
        <Link to="/status" className="hover:text-ink">
          <i className="mr-2 inline-block size-[7px] rounded-full bg-sap" />
          Todos os sistemas operando
        </Link>
      </div>
    </div>
  </footer>
)

export const MarketingLayout = () => {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) {
        requestAnimationFrame(() => el.scrollIntoView())
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <MarketingNav />
      <Outlet />
      <Footer />
      <CookieBanner />
      <CommandPalette />
    </>
  )
}
