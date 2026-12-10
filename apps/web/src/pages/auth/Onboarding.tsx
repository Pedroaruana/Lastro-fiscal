import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Logo } from '../../components/Logo'
import { maskCnpj } from '@lastro/engine'
import { api, ApiError, message, unavailable } from '../../lib/api'
import { useSeo } from '../../lib/seo'

const STEPS = ['Escritório', 'Equipe', 'E-mail', 'Banco'] as const
const BANKS = ['Itaú', 'Bradesco', 'Banco do Brasil', 'Caixa', 'Santander', 'Nubank', 'Inter', 'Sicredi']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const Onboarding = () => {
  const nav = useNavigate()
  useSeo({
    title: 'Configurar escritório',
    description: 'Configuração inicial do escritório no Lastro.',
    path: '/onboarding',
    noindex: true
  })
  const [step, setStep] = useState(0)
  const [office, setOffice] = useState({ name: '', cnpj: '', clients: '50' })
  const [invites, setInvites] = useState<string[]>([])
  const [invite, setInvite] = useState('')
  const [banks, setBanks] = useState<string[]>([])
  const [error, setError] = useState('')

  const slug =
    office.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'seu-escritorio'

  const next = async () => {
    if (step === 0) {
      if (office.name.trim().length < 2) return setError('Digite o nome do escritório')
      if (!office.cnpj.trim()) return setError('Digite o CNPJ')
    }
    setError('')
    if (step === 0) {
      // Sem API (modo demonstração) não há onde salvar: segue sem travar.
      try {
        await api('/office', { method: 'PUT', body: { name: office.name.trim(), cnpj: office.cnpj } })
      } catch (e) {
        if (!unavailable(e) && !(e instanceof ApiError && e.status === 401)) return setError(message(e))
      }
    }
    if (step === STEPS.length - 1) return nav('/app')
    setStep(s => s + 1)
  }

  const addInvite = () => {
    if (!EMAIL.test(invite)) return setError('Digite um e-mail válido')
    if (invites.includes(invite)) return setError('Esse e-mail já foi adicionado')
    setInvites([...invites, invite])
    setInvite('')
    setError('')
  }

  return (
    <main className="min-h-screen bg-bg px-5 py-8 md:px-10">
      <Logo />
      <div className="mx-auto mt-16 max-w-[640px]">
        <ol className="mb-14 grid grid-cols-4 gap-2">
          {STEPS.map((s, i) => (
            <li key={s}>
              <div className={`h-[3px] rounded-full transition-colors duration-500 ${i <= step ? 'bg-sap' : 'bg-line-strong'}`} />
              <p className={`mt-3 font-mono text-xs ${i === step ? 'text-ink' : 'text-muted'}`}>
                {String(i + 1).padStart(2, '0')} {s}
              </p>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <section>
            <h1 className="h-display text-5xl">
              Como se chama o <em>escritório?</em>
            </h1>
            <p className="mt-3 mb-9 text-muted">Cada escritório é um espaço isolado, com seus próprios clientes e dados.</p>
            <div className="space-y-5">
              <label className="block">
                <span className="mb-1.5 block text-sm text-soft">Nome</span>
                <input
                  className="field"
                  value={office.name}
                  placeholder="Silva Contabilidade"
                  onChange={e => setOffice({ ...office, name: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-soft">CNPJ</span>
                <input
                  className="field font-mono"
                  inputMode="numeric"
                  value={office.cnpj}
                  placeholder="00.000.000/0000-00"
                  onChange={e => setOffice({ ...office, cnpj: maskCnpj(e.target.value) })}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-soft">Quantos clientes vocês atendem?</span>
                <select className="field" value={office.clients} onChange={e => setOffice({ ...office, clients: e.target.value })}>
                  {['até 20', '50', '100', '300', 'mais de 300'].map(o => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            </div>
          </section>
        )}

        {step === 1 && (
          <section>
            <h1 className="h-display text-5xl">
              Quem vai cuidar <em>da mata?</em>
            </h1>
            <p className="mt-3 mb-9 text-muted">Convide a equipe. Você define os papéis depois, nas configurações.</p>
            <div className="flex gap-2">
              <input
                className="field"
                type="email"
                placeholder="colega@escritorio.com.br"
                value={invite}
                onChange={e => setInvite(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addInvite()}
              />
              <button className="btn shrink-0" onClick={addInvite}>
                Adicionar
              </button>
            </div>
            <ul className="mt-5">
              {invites.map(i => (
                <li key={i} className="flex justify-between border-b border-line py-3 font-mono text-sm">
                  {i}
                  <button className="cursor-pointer text-muted hover:text-rust" onClick={() => setInvites(invites.filter(x => x !== i))}>
                    remover
                  </button>
                </li>
              ))}
            </ul>
            {!invites.length && <p className="text-sm text-muted">Pode pular e convidar depois.</p>}
          </section>
        )}

        {step === 2 && (
          <section>
            <h1 className="h-display text-5xl">
              Uma caixa de entrada <em>só para notas.</em>
            </h1>
            <p className="mt-3 mb-9 text-muted">
              Peça aos seus clientes para enviar XML, PDF e boletos para este endereço. O n8n recebe e coloca tudo na fila.
            </p>
            <div className="flex items-center justify-between rounded-2xl border border-line-strong bg-panel px-5 py-4 font-mono text-sm">
              <span className="truncate">notas+{slug}@entrada.lastro.app</span>
              <button
                className="ml-4 shrink-0 cursor-pointer text-sap"
                onClick={() => void navigator.clipboard.writeText(`notas+${slug}@entrada.lastro.app`)}
              >
                copiar
              </button>
            </div>
            <p className="mt-4 text-sm text-muted">Também dá para ligar o WhatsApp do escritório depois, em Configurações.</p>
          </section>
        )}

        {step === 3 && (
          <section>
            <h1 className="h-display text-5xl">
              De quais bancos chegam <em>os extratos?</em>
            </h1>
            <p className="mt-3 mb-9 text-muted">Marque os bancos dos seus clientes. Os extratos podem chegar em OFX ou CNAB 240.</p>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {BANKS.map(b => {
                const on = banks.includes(b)
                return (
                  <button
                    key={b}
                    onClick={() => setBanks(on ? banks.filter(x => x !== b) : [...banks, b])}
                    className={`cursor-pointer rounded-xl border px-4 py-4 text-left text-sm transition ${on ? 'border-sap bg-sap/8 text-ink' : 'border-line-strong text-muted hover:text-ink'}`}
                  >
                    {b}
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {step > 0 && <p className="mt-6 font-mono text-xs text-muted">Prévia: esta etapa ainda não é salva nesta versão.</p>}
        {error && <p className="mt-5 text-sm text-rust">{error}</p>}
        <div className="mt-12 flex justify-between">
          <button className="btn" onClick={() => (step ? setStep(step - 1) : nav('/cadastro'))}>
            Voltar
          </button>
          <button className="btn btn-primary" onClick={() => void next()}>
            {step === STEPS.length - 1 ? 'Abrir o painel' : 'Continuar'}
          </button>
        </div>
      </div>
    </main>
  )
}
