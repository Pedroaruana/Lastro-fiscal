import type { AppDoc, AppTx, AuditEvent, Company, Regime, Source } from '../../data/mock'
import { api } from '../../lib/api'

export type Me = { office: string; user: { name: string; email: string; totp_enabled: boolean } | null }

type CompanyRow = {
  id: string
  name: string
  cnpj: string
  bank: string
  regime: Regime
  contact: string
  contact_email: string
  created_at: string
}
type DocRow = {
  id: string
  company_id: string
  number: string
  kind: AppDoc['kind']
  source: Source
  issued_at: string
  issuer_cnpj: string
  issuer_name: string
  recipient_name: string
  amount: number
  status: AppDoc['status']
  tx_id: string | null
  diff: number
  score: number
  reason: string
  created_at: string
}
type TxRow = { id: string; company_id: string; posted_at: string; amount: number; memo: string }
type AuditRow = { id: string; actor: string; action: string; target: string; detail: string | null; at: string }

export const toCompany = (r: CompanyRow): Company => ({
  id: r.id,
  name: r.name,
  cnpj: r.cnpj.trim(),
  bank: r.bank,
  regime: r.regime,
  contact: r.contact,
  contactEmail: r.contact_email,
  since: r.created_at.slice(0, 10)
})

export const toDoc = (r: DocRow, cnpjOf: Map<string, string>): AppDoc => {
  const saida = r.issuer_cnpj === cnpjOf.get(r.company_id)
  return {
    id: r.id,
    number: r.number,
    kind: r.kind,
    companyId: r.company_id,
    counterpart: saida ? r.recipient_name : r.issuer_name,
    direction: saida ? 'saida' : 'entrada',
    amount: r.amount,
    issuedAt: r.issued_at,
    receivedAt: r.created_at,
    source: r.source,
    status: r.status,
    txId: r.tx_id,
    confidence: r.score,
    diff: r.diff,
    explanation: r.reason
  }
}

const actor = (name: string): AuditEvent['actor'] => ({
  type: name === 'usuário' ? 'humano' : name === 'motor' ? 'agente' : 'sistema',
  name
})

export const loadWorkspace = async () => {
  const me = await api<Me>('/me')
  const [companyRows, docRows, txRows, auditRows] = await Promise.all([
    api<CompanyRow[]>('/companies'),
    api<DocRow[]>('/documents?limit=200'),
    api<TxRow[]>('/transactions'),
    api<AuditRow[]>('/audit')
  ])
  const companies = companyRows.map(toCompany)
  const cnpjOf = new Map(companies.map(c => [c.id, c.cnpj]))
  const bankOf = new Map(companies.map(c => [c.id, c.bank]))
  return {
    me,
    companies,
    docs: docRows.map(r => toDoc(r, cnpjOf)),
    txs: txRows.map((r): AppTx => ({
      id: r.id,
      companyId: r.company_id,
      bank: bankOf.get(r.company_id) ?? '',
      postedAt: r.posted_at,
      amount: r.amount,
      memo: r.memo
    })),
    audit: auditRows.map(r => ({
      id: String(r.id),
      at: r.at,
      actor: actor(r.actor),
      action: r.action,
      target: r.target,
      detail: r.detail ?? undefined
    }))
  }
}

export const saveRemoteCompany = (input: Omit<Company, 'id' | 'since'>, id?: string) =>
  api<CompanyRow>(id ? `/companies/${id}` : '/companies', {
    method: id ? 'PUT' : 'POST',
    body: {
      name: input.name,
      cnpj: input.cnpj,
      bank: input.bank,
      regime: input.regime,
      contact: input.contact,
      contact_email: input.contactEmail
    }
  }).then(toCompany)
