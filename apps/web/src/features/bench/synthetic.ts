import type { BankTx, FiscalDoc } from '../demo/parsers'

export const BENCH_CLIENT = '12345678000195'

const PARTNERS = [
  'Hotel Aroeira',
  'Laticínios Serra Azul',
  'Mercado Cerrado',
  'Copel Distribuição',
  'Padaria Ipê',
  'Distribuidora Ipê Roxo',
  'Transportes Carnaúba',
  'Atacadão Babaçu',
  'Papelaria Ingá',
  'Auto Peças Angico'
]

const seeded = (seed: number) => {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const day = (d: number) => {
  const date = new Date(Date.UTC(2026, 10, 1 + d))
  return date.toISOString().slice(0, 10)
}

export const synthesize = (n: number, seed = 42) => {
  const rnd = seeded(seed)
  const docs: FiscalDoc[] = []
  const txs: BankTx[] = []
  for (let i = 0; i < n; i++) {
    const saida = rnd() < 0.55
    const partner = PARTNERS[Math.floor(rnd() * PARTNERS.length)]!
    const amount = Math.round((100 + rnd() * 9000) * 100) / 100
    const issued = Math.floor(rnd() * 28)
    docs.push({
      id: `b-${i}`,
      number: String(10000 + i),
      issuedAt: day(issued),
      issuerCnpj: saida ? BENCH_CLIENT : String(70000000000000 + i),
      issuerName: saida ? 'Café Buriti' : partner,
      recipientCnpj: saida ? String(70000000000000 + i) : BENCH_CLIENT,
      recipientName: saida ? partner : 'Café Buriti',
      amount
    })
    const roll = rnd()
    const value = roll < 0.85 ? amount : roll < 0.93 ? Math.round(amount * (1 - 0.01 * rnd()) * 100) / 100 : null
    if (value !== null) {
      txs.push({
        id: `t-${i}`,
        postedAt: day(issued + 1 + Math.floor(rnd() * 6)),
        amount: saida ? value : -value,
        memo: `${saida ? 'PIX RECEBIDO' : 'PAGTO BOLETO'} ${partner.toUpperCase()}`
      })
    } else {
      txs.push({
        id: `t-${i}`,
        postedAt: day(Math.floor(rnd() * 28)),
        amount: -(20 + Math.round(rnd() * 200)),
        memo: 'TARIFA PACOTE SERVICOS'
      })
    }
  }
  return { docs, txs }
}
