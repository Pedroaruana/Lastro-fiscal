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
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-bg/70 font-mono text-[12px] backdrop-blur-md">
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

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.8-5.4 3.8-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12Z"
    />
  </svg>
)
const MicrosoftIcon = () => (
  <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
    <path fill="#F25022" d="M3 3h8.5v8.5H3z" />
    <path fill="#7FBA00" d="M12.5 3H21v8.5h-8.5z" />
    <path fill="#00A4EF" d="M3 12.5h8.5V21H3z" />
    <path fill="#FFB900" d="M12.5 12.5H21V21h-8.5z" />
  </svg>
)

const Sso = ({ onPick }: { onPick: () => void }) => (
  <>
    <div className="grid grid-cols-2 gap-2">
      <button type="button" className="btn w-full" onClick={onPick}>
        <GoogleIcon /> Google
      </button>
      <button type="button" className="btn w-full" onClick={onPick}>
        <MicrosoftIcon /> Microsoft
      </button>
    </div>
    <div className="my-6 flex items-center gap-3 font-mono text-[11px] text-muted">
      <span className="h-px flex-1 bg-line" />
      ou com e-mail
      <span className="h-px flex-1 bg-line" />
    </div>
  </>
)

const DemoNote = () => (
  <p className="mt-6 font-mono text-[11px] leading-relaxed text-muted">
    Modo demonstração: a autenticação real (Cognito com TOTP) entra junto com a API. Qualquer e-mail válido e qualquer código de 6 dígitos
    funcionam.
  </p>
)

const Otp = ({ onDone }: { onDone: () => void }) => {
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
    onDone()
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

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err: Errors = {}
    if (!EMAIL.test(form.email)) err.email = 'Digite um e-mail válido'
    if (form.password.length < 8) err.password = 'A senha tem pelo menos 8 caracteres'
    setErrors(err)
    if (!Object.keys(err).length) setStep('otp')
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
        <Otp onDone={() => nav('/app')} />
        <DemoNote />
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
      <Sso onPick={() => nav('/app')} />
      <form onSubmit={submit} noValidate className="space-y-5">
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
        <button className="btn btn-primary w-full py-3">Continuar</button>
      </form>
      <DemoNote />
    </Shell>
  )
}

export const Signup = () => {
  const nav = useNavigate()
  useSeo({ title: 'Criar conta', description: 'Crie sua conta no Lastro: 200 documentos por mês grátis, sem cartão.', path: '/cadastro' })
  const [form, setForm] = useState({ name: '', email: '', password: '', terms: false })
  const [errors, setErrors] = useState<Errors>({})
  const s = passwordStrength(form.password)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err: Errors = {}
    if (form.name.trim().length < 2) err.name = 'Digite seu nome'
    if (!EMAIL.test(form.email)) err.email = 'Digite um e-mail válido'
    if (form.password.length < 8) err.password = 'Use pelo menos 8 caracteres'
    else if (s < 2) err.password = 'Senha fraca. Misture maiúsculas, números e símbolos.'
    if (!form.terms) err.terms = 'Aceite os termos para continuar'
    setErrors(err)
    if (!Object.keys(err).length) nav('/onboarding')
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
      <Sso onPick={() => nav('/onboarding')} />
      <form onSubmit={submit} noValidate className="space-y-5">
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
        <button className="btn btn-primary w-full py-3">Criar conta</button>
      </form>
      <DemoNote />
    </Shell>
  )
}
