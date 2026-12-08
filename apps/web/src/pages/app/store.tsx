import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  COMPANIES,
  INITIAL_AUDIT,
  INITIAL_DOCS,
  INITIAL_TXS,
  randomIncoming,
  type Actor,
  type AppDoc,
  type AppTx,
  type AuditEvent,
  type Company,
  type DocStatus
} from '../../data/mock'
import { api, message } from '../../lib/api'
import { loadWorkspace, saveRemoteCompany, type Me } from './remote'
import { maskCnpj } from '@lastro/engine'

export const ME: Actor = { type: 'humano', name: 'Marina Costa' }

export type CompanyInput = Omit<Company, 'id' | 'since'>

type Store = {
  /** Preenchido quando há sessão na API; nulo no modo demonstração local. */
  me: Me | null
  error: string
  companies: Company[]
  companyName: (id: string) => string
  saveCompany: (input: CompanyInput, id?: string) => Promise<Company>
  docs: AppDoc[]
  txs: AppTx[]
  audit: AuditEvent[]
  live: boolean
  setLive: (v: boolean) => void
  decide: (docId: string, status: Extract<DocStatus, 'aprovado' | 'rejeitado'>, note?: string) => void
  log: (action: string, target: string, detail?: string, actor?: Actor) => void
}

const Ctx = createContext<Store | null>(null)

export const AppStoreProvider = ({ children }: { children: ReactNode }) => {
  const [companies, setCompanies] = useState(COMPANIES)
  const [docs, setDocs] = useState(INITIAL_DOCS)
  const [txs, setTxs] = useState(INITIAL_TXS)
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState('')
  const [audit, setAudit] = useState(INITIAL_AUDIT)
  const [live, setLive] = useState(true)
  const seq = useRef(0)

  useEffect(() => {
    let active = true
    loadWorkspace()
      .then(w => {
        if (!active) return
        setMe(w.me)
        setCompanies(w.companies)
        setDocs(w.docs)
        setTxs(w.txs)
        setAudit(w.audit)
        setLive(false)
      })
      .catch(() => {
        // sem sessão ou sem API: continua com os dados de demonstração
      })
    return () => {
      active = false
    }
  }, [])

  const log = useCallback((action: string, target: string, detail?: string, actor: Actor = ME) => {
    setAudit(a => [{ id: crypto.randomUUID(), at: new Date().toISOString(), actor, action, target, detail }, ...a])
  }, [])

  const decide: Store['decide'] = useCallback(
    (docId, status, note) => {
      const d = docs.find(x => x.id === docId)
      if (!d) return
      setDocs(ds => ds.map(x => (x.id === docId ? { ...x, status } : x)))
      if (me)
        api(`/documents/${docId}/decision`, { method: 'POST', body: { status, note } }).catch(e => {
          setError(message(e))
          setDocs(ds => ds.map(x => (x.id === docId ? d : x)))
        })
      log(status === 'aprovado' ? 'aprovou conciliação' : 'rejeitou conciliação', `${d.kind} ${d.number}`, note)
    },
    [docs, log, me]
  )

  const companyName = useCallback((id: string) => companies.find(c => c.id === id)?.name ?? id, [companies])

  const saveCompany: Store['saveCompany'] = useCallback(
    async (input, id) => {
      const existing = id ? companies.find(c => c.id === id) : undefined
      const company: Company = me
        ? await saveRemoteCompany(input, id)
        : existing
          ? { ...existing, ...input }
          : { ...input, id: `c-${crypto.randomUUID().slice(0, 8)}`, since: new Date().toISOString().slice(0, 10) }
      setCompanies(cs => (existing ? cs.map(c => (c.id === company.id ? company : c)) : [...cs, company]))
      log(existing ? 'editou empresa' : 'cadastrou empresa', company.name, `CNPJ ${maskCnpj(company.cnpj)}`)
      return company
    },
    [companies, log, me]
  )

  useEffect(() => {
    if (!live) return
    const timers = new Set<number>()
    const iv = window.setInterval(() => {
      const final = randomIncoming(seq.current++)
      const target = `${final.kind} ${final.number}`
      setDocs(ds => [{ ...final, status: 'recebido', txId: null, confidence: 0 }, ...ds])
      log('recebeu documento', target, undefined, { type: 'sistema', name: `ingestão ${final.source}` })
      const t1 = window.setTimeout(() => setDocs(ds => ds.map(d => (d.id === final.id ? { ...d, status: 'lendo' } : d))), 1200)
      const t2 = window.setTimeout(() => {
        setDocs(ds => ds.map(d => (d.id === final.id ? final : d)))
        const action = { conciliado: 'conciliou', divergente: 'sinalizou divergência', pendente: 'deixou pendente' }[
          final.status as 'conciliado' | 'divergente' | 'pendente'
        ]
        log(action, target, final.status === 'conciliado' ? `confiança ${Math.round(final.confidence * 100)}%` : final.explanation, {
          type: 'agente',
          name: 'agente de conciliação'
        })
      }, 3200)
      timers.add(t1).add(t2)
    }, 6000)
    return () => {
      window.clearInterval(iv)
      timers.forEach(clearTimeout)
    }
  }, [live, log])

  const value = useMemo(
    () => ({ me, error, companies, companyName, saveCompany, docs, txs, audit, live, setLive, decide, log }),
    [me, error, companies, companyName, saveCompany, docs, txs, audit, live, decide, log]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useStore = () => {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore precisa estar dentro de AppStoreProvider')
  return s
}

export const STATUS_META: Record<DocStatus, { chip: string; label: string }> = {
  recebido: { chip: 'chip-wait', label: 'recebido' },
  lendo: { chip: 'chip-wait', label: 'agente lendo' },
  conciliado: { chip: 'chip-ok', label: 'conciliado' },
  aprovado: { chip: 'chip-ok', label: 'aprovado' },
  divergente: { chip: 'chip-warn', label: 'divergente' },
  pendente: { chip: 'chip-bad', label: 'pendente' },
  rejeitado: { chip: 'chip-bad', label: 'rejeitado' }
}

export const needsReview = (d: AppDoc) => d.status === 'divergente' || d.status === 'pendente'
