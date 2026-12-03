import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { RootsGraph, type GraphLink } from '../../components/RootsGraph'
import { brl, dateBR } from '../../lib/format'
import { PageTitle } from './AppLayout'
import { STATUS_META, needsReview, useStore } from './store'

export const Reconcile = () => {
  const { docs, txs, decide, companyName } = useStore()
  const [params, setParams] = useSearchParams()
  const [onlyOpen, setOnlyOpen] = useState(true)
  const [note, setNote] = useState('')

  const queue = useMemo(() => docs.filter(d => (onlyOpen ? needsReview(d) : !['recebido', 'lendo'].includes(d.status))), [docs, onlyOpen])
  const selectedId = params.get('doc') ?? queue[0]?.id ?? null
  const doc = docs.find(d => d.id === selectedId) ?? null
  const tx = doc?.txId ? (txs.find(t => t.id === doc.txId) ?? null) : null

  const graph = useMemo(() => {
    if (!doc) return null
    const sameCompany = txs.filter(t => t.companyId === doc.companyId && t.id !== tx?.id).slice(0, 2)
    const right = [...(tx ? [tx] : []), ...sameCompany].map(t => ({
      id: t.id,
      title: `${dateBR(t.postedAt)} ${brl(t.amount)}`,
      sub: t.memo
    }))
    const links: GraphLink[] = [{ from: doc.id, to: tx?.id ?? null, tone: doc.status === 'divergente' ? 'warn' : tx ? 'ok' : 'none' }]
    return { left: [{ id: doc.id, title: `${doc.kind} ${doc.number}`, sub: `${doc.counterpart} / ${brl(doc.amount)}` }], right, links }
  }, [doc, tx, txs])

  const select = (id: string) => {
    setParams({ doc: id })
    setNote('')
  }

  const act = (status: 'aprovado' | 'rejeitado') => {
    if (!doc) return
    decide(doc.id, status, note.trim() || undefined)
    const next = queue.find(d => d.id !== doc.id)
    if (next) select(next.id)
  }

  return (
    <>
      <PageTitle
        title={
          <>
            Conciliação <em>assistida.</em>
          </>
        }
        sub="O agente propõe, você decide. Toda decisão vai para a trilha de auditoria."
      >
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" className="accent-sap" checked={onlyOpen} onChange={e => setOnlyOpen(e.target.checked)} /> Só o que precisa
          de revisão
        </label>
      </PageTitle>

      <div className="grid gap-8 xl:grid-cols-[340px_1fr]">
        <div className="max-h-[70vh] overflow-y-auto rounded-2xl border border-line">
          {queue.map(d => (
            <button
              key={d.id}
              data-testid="queue-item"
              data-doc={`${d.kind} ${d.number}`}
              onClick={() => select(d.id)}
              className={`block w-full cursor-pointer border-b border-line px-5 py-4 text-left transition last:border-0 ${d.id === selectedId ? 'bg-ink/8' : 'hover:bg-ink/4'}`}
            >
              <span className="flex justify-between font-mono text-sm">
                {d.kind} {d.number}
                <span className={`chip ${STATUS_META[d.status].chip}`}>{STATUS_META[d.status].label}</span>
              </span>
              <span className="mt-1 block truncate text-xs text-muted">
                {companyName(d.companyId)} / {d.counterpart}
              </span>
            </button>
          ))}
          {!queue.length && <p className="p-8 text-center text-muted">Tudo revisado.</p>}
        </div>

        {doc && graph ? (
          <div>
            <div className="rounded-2xl border border-line bg-panel/50 p-6">
              <RootsGraph key={doc.id} {...graph} play stagger={500} coreLabel={`confiança ${Math.round(doc.confidence * 100)}%`} />
            </div>

            <div className="mt-8 grid gap-8 lg:grid-cols-2">
              <dl className="font-mono text-sm">
                {[
                  ['empresa', companyName(doc.companyId)],
                  ['direção', doc.direction === 'saida' ? 'saída (venda, espera crédito)' : 'entrada (compra, espera débito)'],
                  ['valor da nota', brl(doc.amount)],
                  ['lançamento', tx ? `${brl(tx.amount)} em ${dateBR(tx.postedAt)}` : 'nenhum encontrado'],
                  ['diferença', doc.diff ? brl(doc.diff) : '-'],
                  ['emissão', dateBR(doc.issuedAt)],
                  ['origem', doc.source]
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[130px_1fr] border-b border-line py-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <p className="font-mono text-xs tracking-[.14em] text-muted uppercase">Explicação do agente</p>
                <p className="mt-3 font-serif text-2xl leading-snug">{doc.explanation}</p>
                <div className="mt-3 flex gap-5 text-sm">
                  <Link to={`/app/documentos/${doc.id}`} className="text-sap">
                    Abrir documento
                  </Link>
                  <Link to={`/app/agente?doc=${doc.id}`} className="text-sap">
                    Perguntar ao agente
                  </Link>
                </div>
                {['divergente', 'pendente', 'conciliado'].includes(doc.status) ? (
                  <div className="mt-8">
                    <textarea
                      className="field min-h-20"
                      placeholder="Observação para a auditoria (opcional)"
                      value={note}
                      onChange={e => setNote(e.target.value)}
                    />
                    <div className="mt-3 flex gap-2">
                      <button className="btn btn-primary" onClick={() => act('aprovado')}>
                        {doc.status === 'pendente' ? 'Marcar como resolvido' : 'Aprovar conciliação'}
                      </button>
                      <button className="btn" onClick={() => act('rejeitado')}>
                        Rejeitar
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-8">
                    <span className={`chip ${STATUS_META[doc.status].chip}`}>{STATUS_META[doc.status].label}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-muted">Selecione um documento.</p>
        )}
      </div>
    </>
  )
}
