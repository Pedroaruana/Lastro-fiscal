import { reconcile } from '../demo/reconcile'
import { BENCH_CLIENT, synthesize } from './synthetic'

export type BenchRequest = { size: number; runs: number }
export type BenchResult = { size: number; runs: number; medianMs: number; matched: number; diverged: number; pending: number }

const post = (data: BenchResult) => (self as unknown as { postMessage: (d: BenchResult) => void }).postMessage(data)

self.onmessage = (e: MessageEvent<BenchRequest>) => {
  const { size, runs } = e.data
  const { docs, txs } = synthesize(size)
  reconcile(docs, txs, BENCH_CLIENT)

  const times: number[] = []
  let last = reconcile(docs, txs, BENCH_CLIENT)
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now()
    last = reconcile(docs, txs, BENCH_CLIENT)
    times.push(performance.now() - t0)
  }
  times.sort((a, b) => a - b)

  post({
    size,
    runs,
    medianMs: times[Math.floor(times.length / 2)]!,
    matched: last.matches.filter(m => m.status === 'conciliado').length,
    diverged: last.matches.filter(m => m.status === 'divergente').length,
    pending: last.matches.filter(m => m.status === 'pendente').length
  })
}
