import QRCode from 'qrcode'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { passwordStrength, StrengthMeter } from '../../lib/password'
import { generateSecret, otpauthUri, recoveryCodes, verifyTotp } from '@lastro/engine'
import { api, message } from '../../lib/api'
import { PageTitle } from './AppLayout'
import { ME, useStore } from './store'

const EMAIL = 'marina@silvacontabil.com.br'

type Session = { id: string; device: string; place: string; last: string; current: boolean }

const describeAgent = (ua: string) => {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Navegador'
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad/.test(ua)
        ? 'iOS'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'sistema desconhecido'
  return `${browser} no ${os}`
}

const Block = ({ title, sub, children }: { title: string; sub: string; children: ReactNode }) => (
  <section className="grid gap-6 border-t border-line py-10 lg:grid-cols-[300px_1fr]">
    <div>
      <h2 className="font-serif text-3xl">{title}</h2>
      <p className="mt-2 text-sm text-muted">{sub}</p>
    </div>
    <div className="max-w-[560px]">{children}</div>
  </section>
)

const Status = ({ children }: { children: ReactNode }) => (
  <p className="mt-4 rounded-xl border border-sap/30 bg-sap/5 px-4 py-3 text-sm text-soft" role="status">
    {children}
  </p>
)

const PasswordForm = ({ onChanged }: { onChanged: () => void }) => {
  const { log, me } = useStore()
  const [f, setF] = useState({ current: '', next: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [done, setDone] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const err: Record<string, string> = {}
    if (f.current.length < 8) err.current = 'Digite sua senha atual'
    if (f.next.length < 8) err.next = 'Use pelo menos 8 caracteres'
    else if (passwordStrength(f.next) < 2) err.next = 'Senha fraca. Misture maiúsculas, números e símbolos.'
    else if (f.next === f.current) err.next = 'A nova senha precisa ser diferente da atual'
    if (f.confirm !== f.next) err.confirm = 'As senhas não conferem'
    setErrors(err)
    if (Object.keys(err).length) return
    if (me)
      try {
        await api('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } })
      } catch (error) {
        setErrors({ current: message(error) })
        return
      }
    log('alterou a senha', 'conta', 'outras sessões encerradas')
    onChanged()
    setF({ current: '', next: '', confirm: '' })
    setDone(true)
  }

  const input = (k: keyof typeof f, label: string, auto: string) => (
    <label className="block">
      <span className="mb-1.5 block text-sm text-soft">{label}</span>
      <input
        type="password"
        autoComplete={auto}
        className={`field ${errors[k] ? 'border-rust' : ''}`}
        value={f[k]}
        onChange={e => {
          setF({ ...f, [k]: e.target.value })
          setDone(false)
        }}
      />
      {k === 'next' && <StrengthMeter password={f.next} />}
      {errors[k] && (
        <span className="mt-1.5 block text-xs text-rust" role="alert">
          {errors[k]}
        </span>
      )}
    </label>
  )

  return (
    <form onSubmit={e => void submit(e)} noValidate className="space-y-5">
      {input('current', 'Senha atual', 'current-password')}
      {input('next', 'Nova senha', 'new-password')}
      {input('confirm', 'Confirmar nova senha', 'new-password')}
      <button className="btn btn-primary">Alterar senha</button>
      {done && <Status>Senha alterada. Por segurança, as outras sessões foram encerradas.</Status>}
    </form>
  )
}

type TwoFactor =
  | { state: 'off' }
  | { state: 'setup'; secret: string; qr: string }
  | { state: 'on'; since: string; secret: string; codes: string[]; showCodes: boolean }

const TwoFactorBlock = () => {
  const { log, me } = useStore()
  const [tf, setTf] = useState<TwoFactor>({ state: 'off' })
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [disabling, setDisabling] = useState(false)
  const [busy, setBusy] = useState(false)

  const start = async () => {
    let secret: string
    let uri: string
    try {
      if (me) ({ secret, uri } = await api<{ secret: string; uri: string }>('/auth/2fa/setup', { method: 'POST', body: {} }))
      else {
        secret = generateSecret()
        uri = otpauthUri(secret, EMAIL)
      }
    } catch (error) {
      setError(message(error))
      return
    }
    const qr = await QRCode.toDataURL(uri, { margin: 1, width: 200, color: { dark: '#040a07', light: '#eef2e6' } })
    setTf({ state: 'setup', secret, qr })
    setCode('')
    setError('')
  }

  const confirm = async (e: FormEvent) => {
    e.preventDefault()
    if (tf.state !== 'setup') return
    if (!/^\d{6}$/.test(code)) return setError('Digite os 6 dígitos do aplicativo')
    setBusy(true)
    let codes: string[] | null = null
    if (me)
      codes = await api<{ recoveryCodes: string[] }>('/auth/2fa/enable', { method: 'POST', body: { code } })
        .then(r => r.recoveryCodes)
        .catch(() => null)
    else if (await verifyTotp(tf.secret, code)) codes = recoveryCodes()
    setBusy(false)
    if (!codes) return setError('Código incorreto. Confira se o horário do celular está automático.')
    setTf({ state: 'on', since: new Date().toLocaleDateString('pt-BR'), secret: tf.secret, codes, showCodes: true })
    setCode('')
    log('ativou verificação em duas etapas', 'conta', 'TOTP')
  }

  const regenerate = () => {
    if (tf.state !== 'on') return
    setTf({ ...tf, codes: recoveryCodes(), showCodes: true })
    log('gerou novos códigos de recuperação', 'conta', 'códigos anteriores invalidados')
  }

  const disable = async (e: FormEvent) => {
    e.preventDefault()
    if (tf.state !== 'on') return
    const c = code.trim().toLowerCase()
    const valid = me
      ? await api('/auth/2fa/disable', { method: 'POST', body: { code: c } })
          .then(() => true)
          .catch(() => false)
      : tf.codes.includes(c) || (await verifyTotp(tf.secret, c))
    if (!valid) return setError('Código inválido. Use o código atual do aplicativo ou um código de recuperação.')
    setTf({ state: 'off' })
    setDisabling(false)
    setCode('')
    setError('')
    log('desativou verificação em duas etapas', 'conta')
  }

  const downloadCodes = (codes: string[]) => {
    const text = `Lastro: códigos de recuperação de ${EMAIL}\nCada código funciona uma vez.\n\n${codes.join('\n')}\n`
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'lastro-codigos-de-recuperacao.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (tf.state === 'off') {
    return (
      <div>
        <p className="text-soft">
          Status: <span className="chip chip-bad">desativada</span>
        </p>
        <p className="mt-3 text-sm text-muted">
          Com ela, além da senha, o login pede um código de 6 dígitos do Google Authenticator, 1Password ou similar.
        </p>
        {error && (
          <p className="mt-3 text-sm text-rust" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary mt-5" onClick={() => void start()}>
          Ativar verificação em duas etapas
        </button>
      </div>
    )
  }

  if (tf.state === 'setup') {
    return (
      <form onSubmit={e => void confirm(e)} noValidate>
        <ol className="space-y-6 text-sm text-soft">
          <li>
            <p>1. Escaneie o QR code com o aplicativo autenticador.</p>
            <img src={tf.qr} alt="QR code para configurar o aplicativo autenticador" width={200} height={200} className="mt-3 rounded-xl" />
          </li>
          <li>
            <p>2. Ou digite esta chave manualmente:</p>
            <code
              data-testid="totp-secret"
              data-secret={tf.secret}
              className="mt-2 block rounded-xl border border-line-strong bg-panel px-4 py-3 font-mono tracking-wider break-all text-ink"
            >
              {tf.secret.match(/.{1,4}/g)?.join(' ')}
            </code>
          </li>
          <li>
            <label className="block">
              <span>3. Digite o código que o aplicativo mostra agora.</span>
              <input
                className={`field mt-2 w-48 text-center font-mono text-lg tracking-[.3em] ${error ? 'border-rust' : ''}`}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={e => {
                  setCode(e.target.value.replace(/\D/g, ''))
                  setError('')
                }}
              />
            </label>
          </li>
        </ol>
        {error && (
          <p className="mt-2 text-xs text-rust" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-2">
          <button className="btn btn-primary" disabled={busy}>
            Verificar e ativar
          </button>
          <button type="button" className="btn" onClick={() => setTf({ state: 'off' })}>
            Cancelar
          </button>
        </div>
      </form>
    )
  }

  return (
    <div>
      <p className="text-soft">
        Status: <span className="chip chip-ok">ativa</span> <span className="ml-2 text-sm text-muted">desde {tf.since}</span>
      </p>
      {tf.showCodes && (
        <div className="mt-6 rounded-2xl border border-resin/40 bg-resin/5 p-5">
          <p className="text-sm text-ink">Guarde estes códigos de recuperação. Cada um funciona uma vez, e eles não aparecem de novo.</p>
          <ul className="mt-4 grid grid-cols-2 gap-2 font-mono text-sm" aria-label="Códigos de recuperação">
            {tf.codes.map(c => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn btn-sm" onClick={() => downloadCodes(tf.codes)}>
              Baixar .txt
            </button>
            <button className="btn btn-sm" onClick={() => void navigator.clipboard.writeText(tf.codes.join('\n'))}>
              Copiar
            </button>
            <button className="btn btn-sm" onClick={() => setTf({ ...tf, showCodes: false })}>
              Já guardei
            </button>
          </div>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <button className="btn" onClick={regenerate}>
          Gerar novos códigos de recuperação
        </button>
        {!disabling && (
          <button className="btn text-rust" onClick={() => setDisabling(true)}>
            Desativar
          </button>
        )}
      </div>
      {disabling && (
        <form onSubmit={e => void disable(e)} noValidate className="mt-5">
          <label className="block text-sm text-soft">
            Para desativar, confirme com um código do aplicativo ou de recuperação
            <input
              className={`field mt-2 w-60 font-mono ${error ? 'border-rust' : ''}`}
              value={code}
              onChange={e => setCode(e.target.value)}
            />
          </label>
          {error && (
            <p className="mt-2 text-xs text-rust" role="alert">
              {error}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <button className="btn border-rust/50 text-rust">Confirmar desativação</button>
            <button type="button" className="btn" onClick={() => setDisabling(false)}>
              Manter ativa
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export const Account = () => {
  const { log } = useStore()
  const [sessions, setSessions] = useState<Session[]>([])

  useEffect(() => {
    setSessions([
      { id: 's-this', device: describeAgent(navigator.userAgent), place: 'esta sessão', last: 'agora', current: true },
      { id: 's-2', device: 'Chrome no Android', place: 'São Paulo, SP', last: 'há 2 horas', current: false },
      { id: 's-3', device: 'Safari no macOS', place: 'Campinas, SP', last: 'há 3 dias', current: false }
    ])
  }, [])

  const revoke = (s: Session) => {
    setSessions(ss => ss.filter(x => x.id !== s.id))
    log('encerrou sessão', s.device, s.place)
  }
  const revokeOthers = () => {
    setSessions(ss => ss.filter(x => x.current))
    log('encerrou todas as outras sessões', 'conta')
  }

  return (
    <>
      <PageTitle
        title={
          <>
            Sua conta e <em>segurança.</em>
          </>
        }
        sub={`${ME.name} / ${EMAIL}`}
      />

      <Block title="Verificação em duas etapas" sub="TOTP padrão RFC 6238. Funciona com qualquer aplicativo autenticador.">
        <TwoFactorBlock />
      </Block>

      <Block title="Senha" sub="Trocar a senha encerra as outras sessões abertas.">
        <PasswordForm onChanged={() => setSessions(ss => ss.filter(x => x.current))} />
      </Block>

      <Block title="Sessões ativas" sub="Onde sua conta está conectada agora.">
        <ul>
          {sessions.map(s => (
            <li key={s.id} className="flex items-center justify-between gap-4 border-b border-line py-4">
              <div>
                <p>
                  {s.device} {s.current && <span className="chip chip-ok ml-2">este dispositivo</span>}
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {s.place} / {s.last}
                </p>
              </div>
              {!s.current && (
                <button className="btn btn-sm" onClick={() => revoke(s)}>
                  Encerrar
                </button>
              )}
            </li>
          ))}
        </ul>
        {sessions.some(s => !s.current) && (
          <button className="btn mt-5" onClick={revokeOthers}>
            Encerrar todas as outras
          </button>
        )}
      </Block>
    </>
  )
}
