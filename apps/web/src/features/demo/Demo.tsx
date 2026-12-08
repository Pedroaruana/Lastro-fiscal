import { useMemo, useRef, useState, type DragEvent } from 'react'
import { RootsGraph, type GraphLink } from '../../components/RootsGraph'
import { brl, dateBR } from '../../lib/format'
import { ParseError, parseNfe, parseOfx, type BankTx, type FiscalDoc } from '@lastro/engine'
import { reconcile, type ReconcileResult } from '@lastro/engine'

const SAMPLE_CLIENT = '12.345.678/0001-95'
const SAMPLE_FILES = ['nfe-4471.xml', 'nfe-4472.xml', 'nfe-4473.xml', 'nfe-4474.xml', 'nfe-4475.xml', 'extrato-novembro.ofx']

type Loaded = { docs: FiscalDoc[]; txs: BankTx[]; errors: string[] }

const readFiles = async (files: { name: string; text: string }[]): Promise<Loaded> => {
  const out: Loaded = { docs: [], txs: [], errors: [] }
  for (const f of files) {
    try {
      if (/\.xml$/i.test(f.name)) out.docs.push(parseNfe(f.text))
      else if (/\.ofx$/i.test(f.name)) out.txs.push(...parseOfx(f.text))
      else out.errors.push(`${f.name}: formato não suportado na demo (use .xml ou .ofx)`)
    } catch (e) {
      out.errors.push(`${f.name}: ${e instanceof ParseError ? e.message : 'não foi possível ler o arquivo'}`)
    }
  }
  return out
}

const STATUS_CHIP = { conciliado: 'chip-ok', divergente: 'chip-warn', pendente: 'chip-bad' } as const

export const Demo = () => {
  const [client, setClient] = useState(SAMPLE_CLIENT)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [drag, setDrag] = useState(false)
  const [run, setRun] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const computed = useMemo((): { result: ReconcileResult; elapsed: number } | null => {
    if (!loaded || !loaded.docs.length || !loaded.txs.length) return null
    const t0 = performance.now()
    const result = reconcile(loaded.docs, loaded.txs, client)
    return { result, elapsed: performance.now() - t0 }
  }, [loaded, client])
  const result = computed?.result ?? null
  const elapsed = computed?.elapsed ?? null

  const graph = useMemo(() => {
    if (!result) return null
    const left = result.matches.map(m => ({ id: m.doc.id, title: `NF ${m.doc.number}`, sub: `${m.counterpart} / ${brl(m.doc.amount)}` }))
    const used = result.matches.flatMap(m => (m.tx ? [m.tx] : []))
    const right = [...used, ...result.orphanTxs].map(t => ({ id: t.id, title: `${dateBR(t.postedAt)} ${brl(t.amount)}`, sub: t.memo }))
    const links: GraphLink[] = result.matches.map(m => ({
      from: m.doc.id,
      to: m.tx?.id ?? null,
      tone: m.status === 'conciliado' ? 'ok' : m.status === 'divergente' ? 'warn' : 'none'
    }))
    return { left, right, links }
  }, [result])

  const ingest = async (files: { name: string; text: string }[]) => {
    const r = await readFiles(files)
    setLoaded(r)
    setRun(x => x + 1)
  }

  const loadSample = async () => {
    const files = await Promise.all(SAMPLE_FILES.map(async name => ({ name, text: await (await fetch(`/samples/${name}`)).text() })))
    setClient(SAMPLE_CLIENT)
    await ingest(files)
  }

  const onFiles = async (list: FileList | null) => {
    if (!list?.length) return
    await ingest(await Promise.all([...list].map(async f => ({ name: f.name, text: await f.text() }))))
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    void onFiles(e.dataTransfer.files)
  }

  const counts = result
    ? {
        ok: result.matches.filter(m => m.status === 'conciliado').length,
        warn: result.matches.filter(m => m.status === 'divergente').length,
        pend: result.matches.filter(m => m.status === 'pendente').length
      }
    : null

  return (
    <div className="mt-12">
      <div
        onDragOver={e => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={`grid gap-6 rounded-2xl border border-dashed p-6 transition md:grid-cols-[1fr_auto] md:items-center md:p-8 ${drag ? 'border-sap bg-sap/5' : 'border-line-strong bg-panel/70'}`}
      >
        <div>
          <p className="font-serif text-3xl">Solte aqui XMLs de NF-e e um extrato OFX</p>
          <p className="mt-2 text-sm text-muted">Tudo roda no seu navegador. Nenhum arquivo sai do seu computador.</p>
          <label className="mt-5 flex max-w-sm flex-col gap-1.5 text-xs text-muted">
            CNPJ da empresa dona da conta bancária
            <input className="field font-mono" value={client} onChange={e => setClient(e.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap gap-3 md:flex-col">
          <button className="btn btn-primary" onClick={() => void loadSample()}>
            Usar arquivos de exemplo
          </button>
          <button className="btn" onClick={() => input.current?.click()}>
            Escolher arquivos
          </button>
          <input ref={input} type="file" multiple accept=".xml,.ofx" className="hidden" onChange={e => void onFiles(e.target.files)} />
        </div>
      </div>

      {loaded?.errors.length ? (
        <ul className="mt-4 space-y-1 font-mono text-xs text-rust">
          {loaded.errors.map(e => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
      {loaded && !result && !loaded.errors.length && (
        <p className="mt-4 font-mono text-xs text-resin">Envie pelo menos uma NF-e e um extrato OFX para conciliar.</p>
      )}

      {result && graph && counts && (
        <div className="mt-10">
          <div className="mb-8 grid grid-cols-2 border-t border-line font-mono md:grid-cols-4">
            {[
              ['conciliados', counts.ok, 'text-sap'],
              ['divergentes', counts.warn, 'text-resin'],
              ['pendentes', counts.pend, 'text-rust'],
              ['tempo de processamento', elapsed !== null ? `${elapsed.toFixed(1)} ms` : '-', 'text-ink']
            ].map(([label, value, color]) => (
              <div key={label as string} className="border-b border-line py-4 pr-4">
                <p className="text-[11px] text-muted">{label}</p>
                <p className={`mt-1 text-2xl ${color}`}>{value}</p>
              </div>
            ))}
          </div>
          <RootsGraph key={run} {...graph} play stagger={700} coreLabel="motor de conciliação" />
          <div
            className="mt-10 overflow-x-auto rounded-2xl border border-line"
            tabIndex={0}
            role="region"
            aria-label="Resultado da conciliação"
          >
            <table className="w-full min-w-[760px] font-mono text-[13px]">
              <thead className="text-left text-[11px] text-muted">
                <tr className="border-b border-line">
                  <th className="px-5 py-3 font-normal">documento</th>
                  <th className="px-5 py-3 font-normal">contraparte</th>
                  <th className="px-5 py-3 font-normal">lançamento</th>
                  <th className="px-5 py-3 font-normal">explicação</th>
                  <th className="px-5 py-3 text-right font-normal">status</th>
                </tr>
              </thead>
              <tbody>
                {result.matches.map(m => (
                  <tr key={m.doc.id} className="border-b border-line align-top last:border-0">
                    <td className="px-5 py-4">
                      NF {m.doc.number}
                      <span className="block text-muted">{brl(m.doc.amount)}</span>
                    </td>
                    <td className="px-5 py-4">
                      {m.counterpart}
                      <span className="block text-muted">{m.direction}</span>
                    </td>
                    <td className="px-5 py-4">
                      {m.tx ? (
                        <>
                          {brl(m.tx.amount)}
                          <span className="block text-muted">{dateBR(m.tx.postedAt)}</span>
                        </>
                      ) : (
                        <span className="text-muted">nenhum</span>
                      )}
                    </td>
                    <td className="max-w-[280px] px-5 py-4 font-sans text-sm text-soft">{m.reason}</td>
                    <td className="px-5 py-4 text-right">
                      <span className={`chip ${STATUS_CHIP[m.status]}`}>{m.status}</span>
                    </td>
                  </tr>
                ))}
                {result.orphanTxs.map(t => (
                  <tr key={t.id} className="border-b border-line align-top last:border-0">
                    <td className="px-5 py-4 text-muted">sem documento</td>
                    <td className="px-5 py-4">{t.memo}</td>
                    <td className="px-5 py-4">
                      {brl(t.amount)}
                      <span className="block text-muted">{dateBR(t.postedAt)}</span>
                    </td>
                    <td className="px-5 py-4 font-sans text-sm text-soft">
                      Saiu ou entrou dinheiro sem nota correspondente. Peça o documento ao cliente.
                    </td>
                    <td className="px-5 py-4 text-right">
                      <span className="chip chip-bad">sem nota</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
