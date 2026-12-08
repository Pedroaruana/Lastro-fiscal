import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode
} from 'react'
import { Link, useNavigate } from 'react-router'
import { ForestScene } from '../../components/ForestScene'
import { Logo } from '../../components/Logo'
import { brl } from '../../lib/format'
import { passwordStrength, StrengthMeter } from '../../lib/password'
import { api, ApiError, message, unavailable } from '../../lib/api'
import { useSeo } from '../../lib/seo'

type Errors = Record<string, string>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const TICKER = [
  ['NF 4471', 'Hotel Aroeira', 1240, 'conciliado'],
  ['BOL 0912', 'Copel', 890, 'divergente'],
  ['NF 4502', 'Mercado Cerrado', 3118.4, 'conciliado'],
  ['NF 4503', 'Oficina Jatobá', 640, 'conciliado'],
  ['NF 4507', 'Padaria Ipê', 2075.9, 'conciliado']
] as const

const Ticker = () => {
  const [i, setI] = useState(0)
  useEffect(() => {
    const iv = window.setInterval(() => setI(x => x + 1), 1800)
    return () => window.clearInterval(iv)
  }, [])
  const rows = Array.from({ length: 4 }, (_, k) => TICKER[(i + k) % TICKER.length]!)
  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-bg/90 font-mono text-[12px]">
      <div className="flex justify-between border-b border-line px-4 py-2.5 text-[11px] text-muted">
        <span>
          <i className="mr-2 inline-block size-1.5 animate-pulse rounded-full bg-sap" />
          worker-03 / fila conciliação
        </span>
        <span>sa-east-1</span>
      </div>
      {rows.map(([id, name, v, st], k) => (
        <div
          key={`${i}-${k}`}
          className={`grid grid-cols-[80px_1fr_auto_auto] items-center gap-3 border-b border-line px-4 py-2.5 last:border-0 ${k === 0 ? 'anim-row' : ''}`}
        >
          <span>{id}</span>
          <span className="truncate text-muted">{name}</span>
          <span>{brl(v)}</span>
          <span className={`chip ${st === 'conciliado' ? 'chip-ok' : 'chip-warn'}`}>{st}</span>
        </div>
      ))}
    </div>
  )
}

const Shell = ({ title, sub, children, footer }: { title: ReactNode; sub: string; children: ReactNode; footer: ReactNode }) => (
  <main className="relative grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
    <div className="relative hidden overflow-hidden lg:block">
      <ForestScene />
      <div className="relative z-10 flex h-full flex-col justify-between p-12">
        <Logo />
        <div className="max-w-[520px]">
          <p className="h-display text-6xl [text-shadow:0_2px_24px_rgba(0,0,0,.6)]">
            Toda nota com <em className="text-sun!">lastro.</em>
          </p>
          <p className="mt-4 mb-8 text-[#E3EADC] [text-shadow:0_1px_2px_rgba(0,0,0,.8)]">
            Enquanto você entra, a fila continua trabalhando.
          </p>
          <Ticker />
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11px] text-soft [text-shadow:0_1px_2px_rgba(0,0,0,.9)]">
            <span>dados no Brasil</span>
            <span>AES-256 em repouso</span>
            <span>isolamento por escritório</span>
            <span>LGPD</span>
          </div>
        </div>
      </div>
    </div>
    <div className="relative z-10 flex flex-col bg-bg px-6 py-8 md:px-16">
      <div className="lg:invisible">
        <Logo />
      </div>
      <div className="my-auto w-full max-w-[400px] py-12">
        <h1 className="h-display text-5xl">{title}</h1>
        <p className="mt-3 mb-8 text-muted">{sub}</p>
        {children}
      </div>
      <div className="flex justify-between text-sm text-muted">
        <span>{footer}</span>
        <Link to="/legal#privacidade" className="hidden hover:text-ink sm:block">
          Privacidade
        </Link>
      </div>
    </div>
  </main>
)

const Field = ({ label, error, ...props }: { label: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) => (
  <label className="block">
    <span className="mb-1.5 block text-sm text-soft">{label}</span>
    <input className={`field ${error ? 'border-rust' : ''}`} aria-invalid={!!error} {...props} />
    {error && (
      <span className="mt-1.5 block text-xs text-rust" role="alert">
        {error}
      </span>
    )}
  </label>
)

const DemoEntry = () => {
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const enter = async () => {
    setBusy(true)
    // Se a API estiver fora, o app abre com os dados locais de demonstração.
    await api('/auth/demo', { method: 'POST', body: {} }).catch(() => {})
    nav('/app')
  }
  return (
    <>
      <button type="button" className="btn w-full" disabled={busy} onClick={() => void enter()}>
        {busy ? 'Abrindo…' : 'Entrar com a conta de demonstração'}
      </button>
      <div className="my-6 flex items-center gap-3 font-mono text-[11px] text-muted">
        <span className="h-px flex-1 bg-line" />
        ou com sua conta
        <span className="h-px flex-1 bg-line" />
      </div>
    </>
  )
}

const FormError = ({ text }: { text: string }) =>
  text ? (
    <p className="rounded-xl border border-rust/40 px-4 py-3 text-sm text-rust" role="alert">
      {text}
    </p>
  ) : null

const Otp = ({ onDone }: { onDone: (code: string) => Promise<string> }) => {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''))
  const [error, setError] = useState('')
  const refs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => refs.current[0]?.focus(), [])

  const set = (i: number, v: string) => {
    const d = v.replace(/\D/g, '').slice(-1)
    setDigits(ds => ds.map((x, j) => (j === i ? d : x)))
    setError('')
    if (d && i < 5) refs.current[i + 1]?.focus()
  }

  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus()
  }

  const onPaste = (e: ClipboardEvent) => {
    const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!d) return
    e.preventDefault()
    setDigits(Array.from({ length: 6 }, (_, i) => d[i] ?? ''))
    refs.current[Math.min(d.length, 5)]?.focus()
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (digits.join('').length !== 6) return setError('Digite os 6 dígitos do aplicativo autenticador')
    void onDone(digits.join('')).then(setError)
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex gap-2" onPaste={onPaste}>
        {digits.map((d, i) => (
          <input
            key={i}
            ref={el => {
              refs.current[i] = el
            }}
            value={d}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            aria-label={`Dígito ${i + 1}`}
            onChange={e => set(i, e.target.value)}
            onKeyDown={e => onKey(i, e)}
            className={`field h-14 w-full text-center font-mono text-xl ${i === 2 ? 'mr-3' : ''} ${error ? 'border-rust' : ''}`}
          />
        ))}
      </div>
      {error && (
        <p className="mt-2 text-xs text-rust" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary mt-6 w-full py-3">Verificar e entrar</button>
    </form>
  )
}

export const Login = () => {
  const nav = useNavigate()
  useSeo({ title: 'Entrar', description: 'Entre no Lastro para acompanhar o fechamento do mês.', path: '/entrar' })
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials')
  const [resetSent, setResetSent] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const err: Errors = {}
    if (!EMAIL.test(form.email)) err.email = 'Digite um e-mail válido'
    if (form.password.length < 8) err.password = 'A senha tem pelo menos 8 caracteres'
    setErrors(err)
    if (Object.keys(err).length) return
    try {
      const { mfaRequired } = await api<{ mfaRequired: boolean }>('/auth/login', { method: 'POST', body: form })
      if (mfaRequired) setStep('otp')
      else nav('/app')
    } catch (error) {
      // API fora do ar: abre o painel com os dados locais, sinalizado como demonstração.
      if (unavailable(error)) return nav('/app')
      setErrors({ form: message(error) })
    }
  }

  const forgot = () => {
    if (!EMAIL.test(form.email)) {
      setErrors({ email: 'Digite seu e-mail para receber o link' })
      return
    }
    setErrors({})
    setResetSent(true)
  }

  if (step === 'otp') {
    return (
      <Shell
        title={
          <>
            Só mais <em>um passo.</em>
          </>
        }
        sub={`Digite o código do aplicativo autenticador vinculado a ${form.email}.`}
        footer={
          <button className="cursor-pointer hover:text-ink" onClick={() => setStep('credentials')}>
            Voltar
          </button>
        }
      >
        <Otp
          onDone={async code => {
            try {
              await api('/auth/2fa/verify', { method: 'POST', body: { code } })
              nav('/app')
              return ''
            } catch (error) {
              return message(error)
            }
          }}
        />
      </Shell>
    )
  }

  return (
    <Shell
      title={
        <>
          Bem-vindo <em>de volta.</em>
        </>
      }
      sub="Entre para ver o fechamento do mês."
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className="text-sap">
            Criar conta
          </Link>
        </>
      }
    >
      <DemoEntry />
      <form onSubmit={e => void submit(e)} noValidate className="space-y-5">
        <Field
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="voce@escritorio.com.br"
          value={form.email}
          error={errors.email}
          onChange={e => setForm({ ...form, email: e.target.value })}
        />
        <Field
          label="Senha"
          type="password"
          autoComplete="current-password"
          value={form.password}
          error={errors.password}
          onChange={e => setForm({ ...form, password: e.target.value })}
        />
        <div className="-mt-2 text-right text-sm">
          <button type="button" className="cursor-pointer text-muted hover:text-ink" onClick={forgot}>
            Esqueci a senha
          </button>
        </div>
        {resetSent && (
          <p className="rounded-xl border border-line px-4 py-3 text-sm text-soft" role="status">
            Se existir uma conta com esse e-mail, enviamos um link para redefinir a senha.
          </p>
        )}
        <FormError text={errors.form ?? ''} />
        <button className="btn btn-primary w-full py-3">Continuar</button>
      </form>
    </Shell>
  )
}

export const Signup = () => {
  const nav = useNavigate()
  useSeo({ title: 'Criar conta', description: 'Crie sua conta no Lastro: 200 documentos por mês grátis, sem cartão.', path: '/cadastro' })
  const [form, setForm] = useState({ name: '', email: '', password: '', terms: false })
  const [errors, setErrors] = useState<Errors>({})
  const s = passwordStrength(form.password)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const err: Errors = {}
    if (form.name.trim().length < 2) err.name = 'Digite seu nome'
    if (!EMAIL.test(form.email)) err.email = 'Digite um e-mail válido'
    if (form.password.length < 8) err.password = 'Use pelo menos 8 caracteres'
    else if (s < 2) err.password = 'Senha fraca. Misture maiúsculas, números e símbolos.'
    if (!form.terms) err.terms = 'Aceite os termos para continuar'
    setErrors(err)
    if (Object.keys(err).length) return
    try {
      const { name, email, password } = form
      await api('/auth/signup', { method: 'POST', body: { office: `Escritório de ${name.trim()}`, name, email, password } })
      nav('/onboarding')
    } catch (error) {
      if (unavailable(error)) return nav('/onboarding')
      setErrors({ form: error instanceof ApiError && error.status === 409 ? 'já existe uma conta com esse e-mail' : message(error) })
    }
  }

  return (
    <Shell
      title={
        <>
          Plante seu <em>escritório.</em>
        </>
      }
      sub="200 documentos por mês grátis. Sem cartão."
      footer={
        <>
          Já tem conta?{' '}
          <Link to="/entrar" className="text-sap">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={e => void submit(e)} noValidate className="space-y-5">
        <Field
          label="Seu nome"
          autoComplete="name"
          value={form.name}
          error={errors.name}
          onChange={e => setForm({ ...form, name: e.target.value })}
        />
        <Field
          label="E-mail de trabalho"
          type="email"
          autoComplete="email"
          placeholder="voce@escritorio.com.br"
          value={form.email}
          error={errors.email}
          onChange={e => setForm({ ...form, email: e.target.value })}
        />
        <div>
          <Field
            label="Senha"
            type="password"
            autoComplete="new-password"
            value={form.password}
            error={errors.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
          />
          <StrengthMeter password={form.password} />
        </div>
        <label className="flex items-start gap-2.5 text-sm text-muted">
          <input
            type="checkbox"
            className="mt-1 accent-sap"
            checked={form.terms}
            onChange={e => setForm({ ...form, terms: e.target.checked })}
          />
          <span>
            Li e aceito os{' '}
            <Link to="/legal#termos" className="text-sap">
              termos de uso
            </Link>{' '}
            e a{' '}
            <Link to="/legal#privacidade" className="text-sap">
              política de privacidade
            </Link>
            .
          </span>
        </label>
        {errors.terms && (
          <span className="-mt-3 block text-xs text-rust" role="alert">
            {errors.terms}
          </span>
        )}
        <FormError text={errors.form ?? ''} />
        <button className="btn btn-primary w-full py-3">Criar conta</button>
      </form>
    </Shell>
  )
}
