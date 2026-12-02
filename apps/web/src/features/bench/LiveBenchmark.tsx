import { useCallback, useEffect, useRef, useState } from 'react'
import { useInView } from '../../lib/useReveal'
import type { BenchRequest, BenchResult } from './bench.worker'

const SIZE = 1000
const RUNS = 5
const MANUAL_MIN = 3

const fmtMs = (ms: number) => (ms < 10 ? ms.toFixed(2) : ms < 100 ? ms.toFixed(1) : Math.round(ms).toString()).replace('.', ',')

export const LiveBenchmark = () => {
  const { ref, inView } = useInView<HTMLDivElement>(0.4)
  const [result, setResult] = useState<BenchResult | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const worker = useRef<Worker | null>(null)

  const run = useCallback(() => {
    worker.current?.terminate()
    const w = new Worker(new URL('./bench.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    setRunning(true)
    setError('')
    w.onmessage = (e: MessageEvent<BenchResult>) => {
      setResult(e.data)
      setRunning(false)
      w.terminate()
    }
    w.onerror = () => {
      setError('Não foi possível medir neste navegador.')
      setRunning(false)
      w.terminate()
    }
    w.postMessage({ size: SIZE, runs: RUNS } satisfies BenchRequest)
  }, [])

  useEffect(() => {
    if (inView) run()
  }, [inView, run])

  useEffect(() => () => worker.current?.terminate(), [])

  const manualHours = (SIZE * MANUAL_MIN) / 60

  return (
    <div ref={ref} className="mx-auto mt-10 max-w-[760px] rounded-2xl border border-line-strong bg-bg/75 text-left backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 font-mono text-[11px] text-muted">
        <span>
          <i className={`mr-2 inline-block size-1.5 rounded-full ${running ? 'animate-pulse bg-resin' : 'bg-sap'}`} />
          medido agora, no seu navegador
        </span>
        <span>Web Worker / motor real</span>
      </div>
      <div className="grid gap-6 px-5 py-6 md:grid-cols-[1.2fr_1fr] md:items-end">
        <div aria-live="polite">
          <p className="text-sm text-soft">
            {SIZE.toLocaleString('pt-BR')} notas contra {SIZE.toLocaleString('pt-BR')} lançamentos
          </p>
          <p className="mt-1 font-mono text-5xl text-ink md:text-6xl">
            {result && !running ? `${fmtMs(result.medianMs)} ms` : <span className="text-muted">medindo…</span>}
          </p>
          {result && !running && (
            <p className="mt-2 font-mono text-xs text-muted">
              mediana de {result.runs} execuções / {result.matched} conciliadas, {result.diverged} divergentes, {result.pending} pendentes
            </p>
          )}
          {error && <p className="mt-2 text-sm text-rust">{error}</p>}
        </div>
        <div className="border-t border-line pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6">
          <p className="text-sm text-soft">O mesmo lote no manual</p>
          <p className="mt-1 font-mono text-3xl text-sun">~{manualHours.toLocaleString('pt-BR')} h</p>
          <p className="mt-2 font-mono text-xs text-muted">premissa: {MANUAL_MIN} min por nota</p>
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-line px-5 py-3 font-mono text-[11px] text-muted">
        <span>dados sintéticos, gerados com semente fixa</span>
        <button className="cursor-pointer text-sap hover:underline disabled:opacity-50" onClick={run} disabled={running}>
          medir de novo
        </button>
      </div>
    </div>
  )
}
