import { describe, expect, it } from 'vitest'
import { reconcile } from '../demo/reconcile'
import { BENCH_CLIENT, synthesize } from './synthetic'

describe('motor de conciliação em lote sintético', () => {
  const { docs, txs } = synthesize(1000)
  const { matches } = reconcile(docs, txs, BENCH_CLIENT)
  const linked = matches.filter(m => m.tx)
  const correct = linked.filter(m => m.tx!.id === m.doc.id.replace('b-', 't-'))

  it('é determinístico com a mesma semente', () => {
    expect(synthesize(50)).toEqual(synthesize(50))
  })

  it('precisão: quase todo vínculo criado é o par verdadeiro', () => {
    expect(correct.length / linked.length).toBeGreaterThanOrEqual(0.98)
  })

  it('recall: encontra a grande maioria dos pares que existem', () => {
    const truePairs = txs.filter(t => t.memo !== 'TARIFA PACOTE SERVICOS').length
    expect(correct.length / truePairs).toBeGreaterThanOrEqual(0.95)
  })
})
