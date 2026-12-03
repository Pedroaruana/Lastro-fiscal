import { Link } from 'react-router'
import { brl, dateBR, num } from '../../lib/format'
import { PageTitle } from './AppLayout'
import { STATUS_META, needsReview, useStore } from './store'

const MANUAL_MIN = 3

export const Dashboard = () => {
  const { docs, companies } = useStore()
  const done = docs.filter(d => ['conciliado', 'aprovado'].includes(d.status))
  const review = docs.filter(needsReview)
  const pct = docs.length ? (done.length / docs.length) * 100 : 0
  const savedHours = (done.length * MANUAL_MIN) / 60
  const volume = done.reduce((s, d) => s + d.amount, 0)

  const perDay = Array.from({ length: 30 }, (_, i) => {
    const day = `2026-11-${String(i + 1).padStart(2, '0')}`
    const ds = docs.filter(d => d.issuedAt === day)
    return { day, ok: ds.filter(d => !needsReview(d)).length, bad: ds.filter(needsReview).length }
  })
  const max = Math.max(...perDay.map(d => d.ok + d.bad), 1)

  const perCompany = companies.map(c => {
    const ds = docs.filter(d => d.companyId === c.id)
    const ok = ds.filter(d => ['conciliado', 'aprovado'].includes(d.status)).length
    return { ...c, total: ds.length, ok, open: ds.filter(needsReview).length }
  })

  return (
    <>
      <PageTitle
        title={
          <>
            Bom dia, <em>Marina.</em>
          </>
        }
        sub="Esse é o fechamento de novembro até agora."
      />

      <section className="border-t border-line pt-6">
        <div className="flex items-baseline justify-between">
          <p className="text-sm text-muted">Conciliado no mês</p>
          <p className="font-mono text-sm text-muted">
            {done.length} de {docs.length} documentos
          </p>
        </div>
        <p className="h-display mt-2 text-8xl text-sap">{pct.toFixed(1).replace('.', ',')}%</p>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-line-strong">
          <div className="h-full rounded-full bg-sap transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
      </section>

      <section className="mt-10 grid grid-cols-2 border-t border-line lg:grid-cols-4">
        {[
          ['Precisam de você', String(review.length), 'text-resin'],
          ['Tempo economizado', `${num(savedHours)} h`, 'text-ink'],
          ['Volume conciliado', brl(volume), 'text-ink'],
          ['Empresas clientes', String(companies.length), 'text-ink']
        ].map(([label, value, color], i) => (
          <div key={label} className={`border-b border-line py-5 ${i % 2 ? 'pl-5' : ''} ${i ? 'lg:border-l lg:pl-5' : ''}`}>
            <p className="text-sm text-muted">{label}</p>
            <p className={`mt-1 font-serif text-4xl ${color}`}>{value}</p>
          </div>
        ))}
      </section>

      <div className="mt-12 grid gap-12 xl:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-5 font-mono text-xs tracking-[.14em] text-muted uppercase">Documentos por dia de emissão</h2>
          <div className="flex h-44 items-end gap-[3px]">
            {perDay.map(d => (
              <div key={d.day} className="group relative flex flex-1 flex-col justify-end" style={{ height: '100%' }}>
                <div className="rounded-t-[2px] bg-resin" style={{ height: `${(d.bad / max) * 100}%` }} />
                <div className="bg-sap/80" style={{ height: `${(d.ok / max) * 100}%` }} />
                <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 rounded bg-panel-2 px-2 py-1 font-mono text-[10px] whitespace-nowrap group-hover:block">
                  {dateBR(d.day)}: {d.ok + d.bad}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between font-mono text-[10px] text-muted">
            <span>01/11</span>
            <span>15/11</span>
            <span>30/11</span>
          </div>
          <p className="mt-3 flex gap-5 font-mono text-[11px] text-muted">
            <span>
              <i className="mr-1.5 inline-block size-2 bg-sap/80" />
              conciliado
            </span>
            <span>
              <i className="mr-1.5 inline-block size-2 bg-resin" />
              precisa de revisão
            </span>
          </p>

          <h2 className="mt-12 mb-3 font-mono text-xs tracking-[.14em] text-muted uppercase">Por empresa</h2>
          {perCompany.map(c => (
            <div
              key={c.id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-6 border-b border-line py-3.5 md:grid-cols-[200px_1fr_auto]"
            >
              <Link to={`/app/empresas/${c.id}`} className="text-sm hover:text-sap">
                {c.name}
              </Link>
              <div className="order-3 col-span-2 mt-2 h-1 overflow-hidden rounded-full bg-line-strong md:order-none md:col-span-1 md:mt-0">
                <div className="h-full bg-sap" style={{ width: `${c.total ? (c.ok / c.total) * 100 : 0}%` }} />
              </div>
              <span className="font-mono text-xs text-muted">
                {c.ok}/{c.total}
                {c.open ? <span className="ml-2 text-resin">{c.open} abertas</span> : null}
              </span>
            </div>
          ))}
        </section>

        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-mono text-xs tracking-[.14em] text-muted uppercase">Precisam de você</h2>
            <Link to="/app/conciliacao" className="text-sm text-sap">
              Revisar todas
            </Link>
          </div>
          {review.slice(0, 8).map(d => (
            <Link
              key={d.id}
              to={`/app/conciliacao?doc=${d.id}`}
              className="grid grid-cols-[1fr_auto] gap-1 border-b border-line py-3.5 transition hover:bg-ink/3"
            >
              <span className="font-mono text-sm">
                {d.kind} {d.number} <span className="text-muted">/ {d.counterpart}</span>
              </span>
              <span className={`chip ${STATUS_META[d.status].chip}`}>{STATUS_META[d.status].label}</span>
              <span className="col-span-2 truncate text-xs text-muted">{d.explanation}</span>
            </Link>
          ))}
          {!review.length && <p className="py-6 text-muted">Nada pendente. Mês fechado.</p>}
        </section>
      </div>
    </>
  )
}
