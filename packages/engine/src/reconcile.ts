import type { BankTx, FiscalDoc } from './parsers.ts'

export type MatchStatus = 'conciliado' | 'divergente' | 'pendente'

export type Match = {
  doc: FiscalDoc
  direction: 'entrada' | 'saida'
  counterpart: string
  tx: BankTx | null
  status: MatchStatus
  score: number
  diff: number
  reason: string
}

export type ReconcileResult = {
  matches: Match[]
  orphanTxs: BankTx[]
}

const STOP = new Set([
  'ltda',
  'me',
  'epp',
  'sa',
  's/a',
  'eireli',
  'de',
  'da',
  'do',
  'dos',
  'das',
  'e',
  'pix',
  'ted',
  'doc',
  'boleto',
  'pagto',
  'pagamento',
  'recebido',
  'enviado',
  'transf'
])

export const tokens = (s: string) =>
  new Set(
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(w => w.length > 1 && !STOP.has(w))
  )

export const nameSimilarity = (a: string, b: string) => {
  const ta = tokens(a)
  const tb = tokens(b)
  if (!ta.size || !tb.size) return 0
  let hit = 0
  ta.forEach(w => tb.has(w) && hit++)
  return hit / Math.min(ta.size, tb.size)
}

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000

const AMOUNT_TOLERANCE = 0.02
const WINDOW = { before: -3, after: 15 }

type Candidate = { docIdx: number; tx: BankTx; score: number; diff: number }

export const reconcile = (docs: FiscalDoc[], txs: BankTx[], clientCnpj: string): ReconcileResult => {
  const client = clientCnpj.replace(/\D/g, '')
  const meta = docs.map(doc => {
    const direction: Match['direction'] = doc.issuerCnpj === client ? 'saida' : 'entrada'
    return { direction, counterpart: direction === 'saida' ? doc.recipientName : doc.issuerName }
  })

  const candidates: Candidate[] = []
  docs.forEach((doc, docIdx) => {
    const { direction, counterpart } = meta[docIdx]!
    txs.forEach(tx => {
      if ((direction === 'saida') !== tx.amount > 0) return
      const gap = days(doc.issuedAt, tx.postedAt)
      if (gap < WINDOW.before || gap > WINDOW.after) return
      const value = Math.abs(tx.amount)
      const diff = Math.round((value - doc.amount) * 100) / 100
      const rel = Math.abs(diff) / doc.amount
      if (rel > AMOUNT_TOLERANCE) return
      const amountScore = diff === 0 ? 1 : 0.6
      const name = nameSimilarity(counterpart, tx.memo)
      const dateScore = 1 - Math.min(Math.abs(gap), 15) / 15
      candidates.push({ docIdx, tx, diff, score: amountScore * 0.6 + name * 0.3 + dateScore * 0.1 })
    })
  })

  candidates.sort((a, b) => b.score - a.score)
  const usedDocs = new Set<number>()
  const usedTxs = new Set<string>()
  const picked = new Map<number, Candidate>()
  for (const c of candidates) {
    if (usedDocs.has(c.docIdx) || usedTxs.has(c.tx.id)) continue
    usedDocs.add(c.docIdx)
    usedTxs.add(c.tx.id)
    picked.set(c.docIdx, c)
  }

  const matches: Match[] = docs.map((doc, i) => {
    const { direction, counterpart } = meta[i]!
    const c = picked.get(i)
    if (!c) {
      return {
        doc,
        direction,
        counterpart,
        tx: null,
        status: 'pendente',
        score: 0,
        diff: 0,
        reason: `Nenhum lançamento ${direction === 'saida' ? 'de entrada' : 'de saída'} com valor compatível até ${WINDOW.after} dias após a emissão.`
      }
    }
    const status: MatchStatus = c.diff === 0 ? 'conciliado' : 'divergente'
    const reason =
      status === 'conciliado'
        ? `Valor idêntico, ${Math.round(days(doc.issuedAt, c.tx.postedAt))} dia(s) após a emissão.`
        : `Diferença de ${c.diff.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} entre a nota e o extrato. Pode ser tarifa, desconto ou juros.`
    return { doc, direction, counterpart, tx: c.tx, status, score: Math.round(c.score * 100) / 100, diff: c.diff, reason }
  })

  return { matches, orphanTxs: txs.filter(t => !usedTxs.has(t.id)) }
}
