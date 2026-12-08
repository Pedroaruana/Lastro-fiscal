import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { inboxAddress, REGIMES, type Company, type Regime } from '../../data/mock'
import { isValidCnpj, maskCnpj, onlyDigits } from '@lastro/engine'
import { message } from '../../lib/api'
import { brl, dateBR } from '../../lib/format'
import { PageTitle } from './AppLayout'
import { needsReview, STATUS_META, useStore, type CompanyInput } from './store'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const BANKS = ['Itaú', 'Bradesco', 'Banco do Brasil', 'Caixa', 'Santander', 'Nubank', 'Inter', 'Sicredi', 'C6 Bank']

type Errors = Partial<Record<keyof CompanyInput, string>>

const empty: CompanyInput = { name: '', cnpj: '', bank: 'Itaú', regime: 'Simples Nacional', contact: '', contactEmail: '' }

const CompanyForm = ({ initial, id, onDone }: { initial: CompanyInput; id?: string; onDone: (c: Company | null) => void }) => {
  const { companies, saveCompany } = useStore()
  const [form, setForm] = useState<CompanyInput>({ ...initial, cnpj: maskCnpj(initial.cnpj) })
  const [errors, setErrors] = useState<Errors>({})
  const set = <K extends keyof CompanyInput>(k: K, v: CompanyInput[K]) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const err: Errors = {}
    const cnpj = onlyDigits(form.cnpj)
    if (form.name.trim().length < 2) err.name = 'Digite a razão social'
    if (!isValidCnpj(cnpj)) err.cnpj = 'CNPJ inválido. Confira os dígitos verificadores.'
    else if (companies.some(c => c.cnpj === cnpj && c.id !== id)) err.cnpj = 'Essa empresa já está cadastrada'
    if (form.contact.trim().length < 2) err.contact = 'Digite o nome do responsável'
    if (!EMAIL.test(form.contactEmail)) err.contactEmail = 'Digite um e-mail válido'
    setErrors(err)
    if (Object.keys(err).length) return
    try {
      onDone(await saveCompany({ ...form, name: form.name.trim(), cnpj }, id))
    } catch (error) {
      setErrors({ name: message(error) })
    }
  }

  const field = (k: 'name' | 'contact' | 'contactEmail', label: string, extra: Record<string, string> = {}) => (
    <label className="block">
      <span className="mb-1.5 block text-sm text-soft">{label}</span>
      <input className={`field ${errors[k] ? 'border-rust' : ''}`} value={form[k]} onChange={e => set(k, e.target.value)} {...extra} />
      {errors[k] && (
        <span className="mt-1.5 block text-xs text-rust" role="alert">
          {errors[k]}
        </span>
      )}
    </label>
  )

  return (
    <form
      onSubmit={e => void submit(e)}
      noValidate
      className="rounded-2xl border border-line-strong bg-panel/70 p-6"
      aria-label={id ? 'Editar empresa' : 'Nova empresa'}
    >
      <div className="grid gap-5 md:grid-cols-2">
        {field('name', 'Razão social', { autoComplete: 'organization' })}
        <label className="block">
          <span className="mb-1.5 block text-sm text-soft">CNPJ</span>
          <input
            className={`field font-mono ${errors.cnpj ? 'border-rust' : ''}`}
            inputMode="numeric"
            placeholder="00.000.000/0000-00"
            value={form.cnpj}
            onChange={e => set('cnpj', maskCnpj(e.target.value))}
          />
          {errors.cnpj && (
            <span className="mt-1.5 block text-xs text-rust" role="alert">
              {errors.cnpj}
            </span>
          )}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-soft">Regime tributário</span>
          <select className="field" value={form.regime} onChange={e => set('regime', e.target.value as Regime)}>
            {REGIMES.map(r => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-soft">Banco principal</span>
          <select
            className="field"
            value={BANKS.find(b => form.bank.startsWith(b)) ?? BANKS[0]}
            onChange={e => set('bank', e.target.value)}
          >
            {BANKS.map(b => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        {field('contact', 'Responsável na empresa', { autoComplete: 'name' })}
        {field('contactEmail', 'E-mail do responsável', { type: 'email', autoComplete: 'email' })}
      </div>
      <p className="mt-5 font-mono text-xs text-muted">caixa de entrada: {inboxAddress({ name: form.name || 'empresa' })}</p>
      <div className="mt-6 flex gap-2">
        <button className="btn btn-primary">{id ? 'Salvar alterações' : 'Cadastrar empresa'}</button>
        <button type="button" className="btn" onClick={() => onDone(null)}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

export const Companies = () => {
  const { companies, docs } = useStore()
  const nav = useNavigate()
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return companies
      .filter(c => !t || c.name.toLowerCase().includes(t) || c.cnpj.includes(onlyDigits(t) || '#'))
      .map(c => {
        const ds = docs.filter(d => d.companyId === c.id)
        const ok = ds.filter(d => d.status === 'conciliado' || d.status === 'aprovado').length
        return { c, total: ds.length, ok, open: ds.filter(needsReview).length }
      })
  }, [companies, docs, q])

  return (
    <>
      <PageTitle
        title={
          <>
            Empresas <em>clientes.</em>
          </>
        }
        sub="Cada empresa tem sua caixa de entrada, seus bancos e seu fechamento."
      >
        {!adding && (
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            Adicionar empresa
          </button>
        )}
      </PageTitle>

      {adding && (
        <div className="mb-10">
          <CompanyForm
            initial={empty}
            onDone={c => {
              setAdding(false)
              if (c) nav(`/app/empresas/${c.id}`)
            }}
          />
        </div>
      )}

      <div className="mb-5 flex justify-end">
        <input
          className="field w-72 py-2"
          placeholder="Buscar por nome ou CNPJ"
          aria-label="Buscar empresa"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line" tabIndex={0} role="region" aria-label="Lista de empresas">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="text-left font-mono text-[11px] text-muted">
            <tr className="border-b border-line">
              {['empresa', 'CNPJ', 'regime', 'banco', 'novembro', 'abertas'].map(h => (
                <th key={h} className="px-5 py-3 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ c, total, ok, open }) => (
              <tr key={c.id} className="border-b border-line transition last:border-0 hover:bg-ink/3">
                <td className="px-5 py-4">
                  <Link to={`/app/empresas/${c.id}`} className="hover:text-sap">
                    {c.name}
                  </Link>
                </td>
                <td className="px-5 py-4 font-mono text-soft">{maskCnpj(c.cnpj)}</td>
                <td className="px-5 py-4 text-soft">{c.regime}</td>
                <td className="px-5 py-4 text-soft">{c.bank}</td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="h-1 w-24 overflow-hidden rounded-full bg-line-strong">
                      <div className="h-full bg-sap" style={{ width: `${total ? (ok / total) * 100 : 0}%` }} />
                    </div>
                    <span className="font-mono text-xs text-muted">
                      {ok}/{total}
                    </span>
                  </div>
                </td>
                <td className="px-5 py-4 font-mono">
                  {open ? <span className="text-resin">{open}</span> : <span className="text-muted">0</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-8 text-center text-muted">Nenhuma empresa encontrada.</p>}
      </div>
    </>
  )
}

export const CompanyDetail = () => {
  const { id } = useParams()
  const { companies, docs, txs } = useStore()
  const [editing, setEditing] = useState(false)
  const [copied, setCopied] = useState(false)
  const company = companies.find(c => c.id === id)

  if (!company) {
    return (
      <div className="py-20 text-center">
        <p className="h-display text-5xl">Empresa não encontrada.</p>
        <Link to="/app/empresas" className="btn mt-8">
          Voltar para empresas
        </Link>
      </div>
    )
  }

  const ds = docs.filter(d => d.companyId === company.id)
  const ok = ds.filter(d => d.status === 'conciliado' || d.status === 'aprovado')
  const open = ds.filter(needsReview)
  const accountTxs = txs.filter(t => t.companyId === company.id)
  const inbox = inboxAddress(company)

  const copy = async () => {
    await navigator.clipboard.writeText(inbox)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <>
      <Link to="/app/empresas" className="font-mono text-xs text-muted hover:text-ink">
        ← empresas
      </Link>
      <PageTitle title={company.name} sub={`${maskCnpj(company.cnpj)} / ${company.regime} / cliente desde ${dateBR(company.since)}`}>
        {!editing && (
          <button className="btn" onClick={() => setEditing(true)}>
            Editar
          </button>
        )}
      </PageTitle>

      {editing && (
        <div className="mb-10">
          <CompanyForm initial={company} id={company.id} onDone={() => setEditing(false)} />
        </div>
      )}

      <section className="grid grid-cols-2 border-t border-line lg:grid-cols-4">
        {[
          ['Documentos no mês', String(ds.length)],
          ['Conciliados', `${ds.length ? Math.round((ok.length / ds.length) * 100) : 0}%`],
          ['Precisam de revisão', String(open.length)],
          ['Volume conciliado', brl(ok.reduce((s, d) => s + d.amount, 0))]
        ].map(([label, value], i) => (
          <div key={label} className={`border-b border-line py-5 ${i % 2 ? 'pl-5' : ''} ${i ? 'lg:border-l lg:pl-5' : ''}`}>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 font-serif text-4xl">{value}</p>
          </div>
        ))}
      </section>

      <div className="mt-12 grid gap-12 xl:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 font-mono text-xs tracking-[.14em] text-muted uppercase">Documentos de novembro</h2>
          {ds.slice(0, 30).map(d => (
            <Link
              key={d.id}
              to={`/app/documentos/${d.id}`}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 border-b border-line py-3 transition hover:bg-ink/3 md:grid-cols-[130px_1fr_120px_auto]"
            >
              <span className="font-mono text-sm">
                {d.kind} {d.number}
              </span>
              <span className="hidden truncate text-sm text-soft md:block">{d.counterpart}</span>
              <span className="hidden font-mono text-sm md:block">{brl(d.amount)}</span>
              <span className={`chip ${STATUS_META[d.status].chip}`}>{STATUS_META[d.status].label}</span>
            </Link>
          ))}
          {!ds.length && <p className="py-6 text-muted">Nenhum documento recebido ainda. Compartilhe a caixa de entrada com a empresa.</p>}
        </section>

        <aside className="space-y-10">
          <div>
            <h2 className="mb-3 font-mono text-xs tracking-[.14em] text-muted uppercase">Caixa de entrada</h2>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line-strong bg-panel px-4 py-3 font-mono text-sm">
              <span className="truncate">{inbox}</span>
              <button className="shrink-0 cursor-pointer text-sap" onClick={() => void copy()}>
                {copied ? 'copiado' : 'copiar'}
              </button>
            </div>
            <p className="mt-2 text-sm text-muted">XML, PDF e boletos enviados para cá entram na fila desta empresa.</p>
          </div>
          <div>
            <h2 className="mb-3 font-mono text-xs tracking-[.14em] text-muted uppercase">Conta bancária</h2>
            <p>{company.bank}</p>
            <p className="mt-1 text-sm text-muted">{accountTxs.length} lançamentos importados em novembro (OFX)</p>
          </div>
          <div>
            <h2 className="mb-3 font-mono text-xs tracking-[.14em] text-muted uppercase">Responsável</h2>
            <p>{company.contact}</p>
            <a href={`mailto:${company.contactEmail}`} className="text-sm text-sap">
              {company.contactEmail}
            </a>
          </div>
        </aside>
      </div>
    </>
  )
}
