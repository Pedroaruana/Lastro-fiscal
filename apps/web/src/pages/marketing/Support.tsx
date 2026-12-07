import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ForestScene } from '../../components/ForestScene'
import { Seo } from '../../lib/seo'

const CHANGES = [
  {
    version: '0.1.0',
    date: '30 nov 2026',
    tag: 'Início',
    items: [
      'Landing com demo interativa: parse real de NF-e e OFX no navegador',
      'Motor de conciliação determinística com testes automatizados',
      'Calculadora de economia e seção de engenharia aberta',
      'Painel, inbox, conciliação, agente, auditoria e configurações (dados de demonstração)',
      'Empresas clientes, detalhe do documento com exportação de XML e conta com 2FA TOTP real (RFC 6238)',
      'Benchmark ao vivo do motor em Web Worker, com precisão e recall de 99,57% no lote sintético',
      'Agente de IA com Workers AI: 94,6% de acerto na escolha da ferramenta, contra 59,5% do roteador por palavras-chave',
      'Termos, privacidade, cookies e LGPD com consentimento granular'
    ]
  }
]

const PageHead = ({ eyebrow, title, sub }: { eyebrow: string; title: ReactNode; sub: string }) => (
  <header className="mb-14">
    <p className="eyebrow">{eyebrow}</p>
    <h1 className="h-display mt-3.5 text-[clamp(48px,6vw,84px)]">{title}</h1>
    <p className="mt-4 max-w-[560px] text-lg text-muted">{sub}</p>
  </header>
)

export const Changelog = () => (
  <main className="relative z-10 mx-auto max-w-[900px] px-5 pt-36 pb-28 md:px-10">
    <Seo title="Changelog" description="Todas as versões publicadas do Lastro e o que mudou em cada uma." path="/changelog" />
    <PageHead
      eyebrow="Changelog"
      title={
        <>
          O que <em>cresceu</em> por aqui.
        </>
      }
      sub="Cada versão publicada, do mais recente para o mais antigo."
    />
    {CHANGES.map(c => (
      <article key={c.version} className="grid gap-4 border-t border-line py-10 md:grid-cols-[180px_1fr]">
        <div className="font-mono text-sm">
          <p className="text-ink">v{c.version}</p>
          <p className="text-muted">{c.date}</p>
          <span className="chip chip-ok mt-3">{c.tag}</span>
        </div>
        <ul className="space-y-2.5 text-lg text-soft">
          {c.items.map(i => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      </article>
    ))}
  </main>
)

const SERVICES = ['API', 'Painel web', 'Workers de conciliação', 'Agente de IA', 'Servidor MCP', 'Ingestão por e-mail e WhatsApp']

const bars = (seed: number) => {
  let s = seed
  return Array.from({ length: 90 }, () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647 > 0.985 ? 'warn' : 'ok'
  })
}

export const Status = () => (
  <main className="relative z-10 mx-auto max-w-[1000px] px-5 pt-36 pb-28 md:px-10">
    <Seo title="Status" description="Disponibilidade dos componentes do Lastro nos últimos 90 dias." path="/status" />
    <PageHead
      eyebrow="Status"
      title={
        <>
          Todos os sistemas <em>operando.</em>
        </>
      }
      sub="Disponibilidade dos últimos 90 dias por componente."
    />
    <p className="mb-8 rounded-xl border border-resin/30 bg-resin/8 px-4 py-3 font-mono text-xs text-resin">
      Demonstração: dados simulados até o primeiro deploy. Depois, esta página lê o monitoramento real.
    </p>
    {SERVICES.map((name, i) => {
      const b = bars(i * 97 + 13)
      const up = ((b.filter(x => x === 'ok').length / b.length) * 100).toFixed(2)
      return (
        <div key={name} className="border-t border-line py-6">
          <div className="mb-3 flex justify-between">
            <span>{name}</span>
            <span className="font-mono text-sm text-muted">{up.replace('.', ',')}%</span>
          </div>
          <div className="flex h-8 gap-[2px]">
            {b.map((x, j) => (
              <i
                key={j}
                title={x === 'ok' ? 'sem incidentes' : 'degradação parcial'}
                className={`flex-1 rounded-[2px] ${x === 'ok' ? 'bg-sap/70' : 'bg-resin'}`}
              />
            ))}
          </div>
        </div>
      )
    })}
  </main>
)

export const NotFound = () => (
  <main className="relative">
    <Seo title="Página não encontrada" description="Essa página não existe." path="/404" noindex />
    <ForestScene />
    <section className="relative z-10 flex h-screen flex-col items-center justify-center px-6 text-center">
      <p className="eyebrow [text-shadow:0_1px_2px_rgba(0,0,0,.8)]">Erro 404</p>
      <h1 className="h-display mt-4 text-[clamp(56px,9vw,128px)]">
        Você se perdeu <em>na mata.</em>
      </h1>
      <p className="mt-5 max-w-[480px] text-lg text-[#E3EADC] [text-shadow:0_1px_2px_rgba(0,0,0,.8)]">
        Essa trilha não existe ou foi replantada em outro lugar.
      </p>
      <Link to="/" className="btn btn-primary mt-8">
        Voltar para o início
      </Link>
    </section>
  </main>
)
