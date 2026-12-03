import type { BankTx, FiscalDoc } from '../features/demo/parsers'
import { reconcile } from '../features/demo/reconcile'
import { completeCnpj } from '../lib/cnpj'

export type DocStatus = 'recebido' | 'lendo' | 'conciliado' | 'divergente' | 'pendente' | 'aprovado' | 'rejeitado'
export type Source = 'e-mail' | 'whatsapp' | 'upload' | 'api'

export type Regime = 'Simples Nacional' | 'Lucro Presumido' | 'Lucro Real' | 'MEI'
export const REGIMES: Regime[] = ['Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'MEI']

export type Company = {
  id: string
  name: string
  cnpj: string
  bank: string
  regime: Regime
  contact: string
  contactEmail: string
  since: string
}

export const inboxAddress = (c: Pick<Company, 'name'>) =>
  `notas+${c.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}@entrada.lastro.app`

export type AppDoc = {
  id: string
  number: string
  kind: 'NF-e' | 'NFS-e' | 'Boleto'
  companyId: string
  counterpart: string
  direction: 'entrada' | 'saida'
  amount: number
  issuedAt: string
  receivedAt: string
  source: Source
  status: DocStatus
  txId: string | null
  confidence: number
  diff: number
  explanation: string
}

export type AppTx = BankTx & { companyId: string; bank: string }

export type Actor = { type: 'humano' | 'agente' | 'sistema'; name: string }
export type AuditEvent = { id: string; at: string; actor: Actor; action: string; target: string; detail?: string }

export const COMPANIES: Company[] = [
  {
    id: 'c1',
    name: 'Café Buriti Ltda',
    cnpj: completeCnpj('123456780001'),
    bank: 'Itaú 0912-3',
    regime: 'Simples Nacional',
    contact: 'Ana Ribeiro',
    contactEmail: 'ana@cafeburiti.com.br',
    since: '2024-03-01'
  },
  {
    id: 'c2',
    name: 'Oficina Jatobá ME',
    cnpj: completeCnpj('234567890001'),
    bank: 'Bradesco 221-0',
    regime: 'MEI',
    contact: 'Jorge Nunes',
    contactEmail: 'jorge@oficinajatoba.com.br',
    since: '2025-01-15'
  },
  {
    id: 'c3',
    name: 'Farmácia Aroeira',
    cnpj: completeCnpj('345678900001'),
    bank: 'Sicredi 4410-2',
    regime: 'Lucro Presumido',
    contact: 'Paula Dias',
    contactEmail: 'financeiro@farmaciaaroeira.com.br',
    since: '2023-08-10'
  },
  {
    id: 'c4',
    name: 'Pet Sucupira',
    cnpj: completeCnpj('456789010001'),
    bank: 'Nubank 77-1',
    regime: 'Simples Nacional',
    contact: 'Lucas Prado',
    contactEmail: 'lucas@petsucupira.com.br',
    since: '2025-06-02'
  },
  {
    id: 'c5',
    name: 'Gráfica Pequi',
    cnpj: completeCnpj('567890120001'),
    bank: 'Inter 0081-9',
    regime: 'Simples Nacional',
    contact: 'Rita Moura',
    contactEmail: 'rita@graficapequi.com.br',
    since: '2024-11-20'
  },
  {
    id: 'c6',
    name: 'Ótica Cedro',
    cnpj: completeCnpj('678901230001'),
    bank: 'Banco do Brasil 3302-1',
    regime: 'Lucro Real',
    contact: 'Caio Lemos',
    contactEmail: 'caio@oticacedro.com.br',
    since: '2022-05-04'
  }
]

const PARTNERS = [
  'Hotel Aroeira Ltda',
  'Laticínios Serra Azul',
  'Mercado Cerrado',
  'Copel Distribuição',
  'Padaria Ipê',
  'Distribuidora Ipê Roxo',
  'Transportes Carnaúba',
  'Atacadão Babaçu',
  'Papelaria Ingá',
  'Sabesp',
  'Claro S.A.',
  'Contabilidade Jequitibá',
  'Auto Peças Angico',
  'Construtora Peroba',
  'Gráfica Cambuí'
]
const SOURCES: Source[] = ['e-mail', 'e-mail', 'e-mail', 'whatsapp', 'upload', 'api']
export const TEAM = ['Marina Costa', 'Rafael Lima', 'Joana Prado']

const seeded = (seed: number) => {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const rnd = seeded(2026)
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]!
const pad = (n: number) => String(n).padStart(2, '0')
const day = (d: number) => `2026-11-${pad(Math.min(Math.max(d, 1), 30))}`

const build = () => {
  const docs: AppDoc[] = []
  const txs: AppTx[] = []
  let num = 4400

  COMPANIES.forEach((co, ci) => {
    const fiscal: FiscalDoc[] = []
    const bank: BankTx[] = []
    const count = 8 + Math.floor(rnd() * 5)
    for (let i = 0; i < count; i++) {
      const saida = rnd() < 0.55
      const partner = pick(PARTNERS)
      const partnerCnpj = String(70000000000100 + ci * 1000 + i)
      const amount = Math.round((150 + rnd() * 6800) * 100) / 100
      const issued = 1 + Math.floor(rnd() * 24)
      const n = String(num++)
      fiscal.push({
        id: `${co.id}-${n}`,
        number: n,
        issuedAt: day(issued),
        issuerCnpj: saida ? co.cnpj : partnerCnpj,
        issuerName: saida ? co.name : partner,
        recipientCnpj: saida ? partnerCnpj : co.cnpj,
        recipientName: saida ? partner : co.name,
        amount
      })
      const roll = rnd()
      if (roll < 0.8) {
        bank.push({
          id: `${co.id}-tx-${n}`,
          postedAt: day(issued + 1 + Math.floor(rnd() * 6)),
          amount: saida ? amount : -amount,
          memo: `${saida ? 'PIX RECEBIDO' : 'PAGTO BOLETO'} ${partner.toUpperCase()}`
        })
      } else if (roll < 0.88) {
        const fee = Math.round(amount * (0.004 + rnd() * 0.012) * 100) / 100
        bank.push({
          id: `${co.id}-tx-${n}`,
          postedAt: day(issued + 2 + Math.floor(rnd() * 5)),
          amount: saida ? amount - fee : -(amount + fee),
          memo: `${saida ? 'TED RECEBIDA' : 'PAGTO BOLETO'} ${partner.toUpperCase()}`
        })
      }
    }
    if (rnd() < 0.8)
      bank.push({ id: `${co.id}-tx-tarifa`, postedAt: day(15), amount: -(39.9 + Math.floor(rnd() * 120)), memo: 'TARIFA PACOTE SERVICOS' })

    const { matches, orphanTxs } = reconcile(fiscal, bank, co.cnpj)
    matches.forEach(m => {
      const received = new Date(`${m.doc.issuedAt}T${pad(8 + Math.floor(rnd() * 10))}:${pad(Math.floor(rnd() * 60))}:00-03:00`)
      docs.push({
        id: m.doc.id,
        number: m.doc.number,
        kind: rnd() < 0.75 ? 'NF-e' : rnd() < 0.5 ? 'NFS-e' : 'Boleto',
        companyId: co.id,
        counterpart: m.counterpart,
        direction: m.direction,
        amount: m.doc.amount,
        issuedAt: m.doc.issuedAt,
        receivedAt: received.toISOString(),
        source: pick(SOURCES),
        status: m.status,
        txId: m.tx?.id ?? null,
        confidence: m.status === 'pendente' ? 0 : m.score,
        diff: m.diff,
        explanation: m.reason
      })
    })
    bank.forEach(t => txs.push({ ...t, companyId: co.id, bank: co.bank }))
    void orphanTxs
  })

  docs.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
  return { docs, txs }
}

const built = build()
export const INITIAL_DOCS = built.docs
export const INITIAL_TXS = built.txs

export const INITIAL_AUDIT: AuditEvent[] = (() => {
  const ev: AuditEvent[] = []
  INITIAL_DOCS.slice(0, 40).forEach((d, i) => {
    ev.push({
      id: `a-${i}-in`,
      at: d.receivedAt,
      actor: { type: 'sistema', name: `ingestão ${d.source}` },
      action: 'recebeu documento',
      target: `${d.kind} ${d.number}`
    })
    const later = new Date(Date.parse(d.receivedAt) + 4000 + i * 37).toISOString()
    if (d.status === 'conciliado')
      ev.push({
        id: `a-${i}-ok`,
        at: later,
        actor: { type: 'agente', name: 'agente de conciliação' },
        action: 'conciliou',
        target: `${d.kind} ${d.number}`,
        detail: `confiança ${Math.round(d.confidence * 100)}%`
      })
    if (d.status === 'divergente')
      ev.push({
        id: `a-${i}-dv`,
        at: later,
        actor: { type: 'agente', name: 'agente de conciliação' },
        action: 'sinalizou divergência',
        target: `${d.kind} ${d.number}`,
        detail: d.explanation
      })
    if (d.status === 'pendente')
      ev.push({
        id: `a-${i}-pd`,
        at: later,
        actor: { type: 'agente', name: 'agente de conciliação' },
        action: 'deixou pendente',
        target: `${d.kind} ${d.number}`,
        detail: 'sem lançamento compatível'
      })
  })
  ev.push({
    id: 'a-login',
    at: '2026-11-30T08:02:00-03:00',
    actor: { type: 'humano', name: 'Marina Costa' },
    action: 'entrou no painel',
    target: 'sessão',
    detail: 'login com 2FA'
  })
  ev.push({
    id: 'a-key',
    at: '2026-11-28T16:40:00-03:00',
    actor: { type: 'humano', name: 'Rafael Lima' },
    action: 'criou chave de API',
    target: 'integração ERP'
  })
  return ev.sort((a, b) => b.at.localeCompare(a.at))
})()

export const randomIncoming = (seq: number): AppDoc => {
  const r = Math.random
  const co = COMPANIES[Math.floor(r() * COMPANIES.length)]!
  const amount = Math.round((150 + r() * 5200) * 100) / 100
  const outcome = r()
  const status: DocStatus = outcome < 0.8 ? 'conciliado' : outcome < 0.9 ? 'divergente' : 'pendente'
  const diff = status === 'divergente' ? -Math.round(amount * 0.01 * 100) / 100 : 0
  return {
    id: `live-${seq}`,
    number: String(5000 + seq),
    kind: r() < 0.75 ? 'NF-e' : 'Boleto',
    companyId: co.id,
    counterpart: PARTNERS[Math.floor(r() * PARTNERS.length)]!,
    direction: r() < 0.5 ? 'saida' : 'entrada',
    amount,
    issuedAt: '2026-11-30',
    receivedAt: new Date().toISOString(),
    source: SOURCES[Math.floor(r() * SOURCES.length)]!,
    status,
    txId: status === 'pendente' ? null : `live-tx-${seq}`,
    confidence: status === 'pendente' ? 0 : Math.round((0.86 + r() * 0.14) * 100) / 100,
    diff,
    explanation:
      status === 'conciliado'
        ? 'Valor idêntico, 1 dia(s) após a emissão.'
        : status === 'divergente'
          ? `Diferença de ${diff.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} entre a nota e o extrato. Pode ser tarifa, desconto ou juros.`
          : 'Nenhum lançamento com valor compatível até 15 dias após a emissão.'
  }
}
