import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { RootsGraph, type GraphLink } from '../../components/RootsGraph'
import type { AppDoc, AppTx, Company } from '../../data/mock'
import { maskCnpj } from '../../lib/cnpj'
import { brl, dateBR } from '../../lib/format'
import { PageTitle } from './AppLayout'
import { needsReview, STATUS_META, useStore } from './store'

const PARTNER_CNPJ = '00000000000000'

const escapeXml = (s: string) => s.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!)

export const toNfeXml = (d: AppDoc, company: Company) => {
  const saida = d.direction === 'saida'
  const emit = saida ? { cnpj: company.cnpj, name: company.name } : { cnpj: PARTNER_CNPJ, name: d.counterpart }
  const dest = saida ? { cnpj: PARTNER_CNPJ, name: d.counterpart } : { cnpj: company.cnpj, name: company.name }
  return `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe>
    <infNFe Id="NFe${escapeXml(d.id)}" versao="4.00">
      <ide><mod>55</mod><serie>1</serie><nNF>${escapeXml(d.number)}</nNF><dhEmi>${d.issuedAt}T10:00:00-03:00</dhEmi><tpNF>${saida ? 1 : 0}</tpNF></ide>
      <emit><CNPJ>${emit.cnpj}</CNPJ><xNome>${escapeXml(emit.name)}</xNome></emit>
      <dest><CNPJ>${dest.cnpj}</CNPJ><xNome>${escapeXml(dest.name)}</xNome></dest>
      <total><ICMSTot><vNF>${d.amount.toFixed(2)}</vNF></ICMSTot></total>
    </infNFe>
  </NFe>
</nfeProc>
`
}

const download = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

const Field = ({ k, v, mono = true }: { k: string; v: string; mono?: boolean }) => (
  <div className="grid grid-cols-[150px_1fr] border-b border-line py-2.5 text-sm">
    <dt className="font-mono text-muted">{k}</dt>
    <dd className={mono ? 'font-mono' : ''}>{v}</dd>
  </div>
)

const graphFor = (d: AppDoc, tx: AppTx | null) => ({
  left: [{ id: d.id, title: `${d.kind} ${d.number}`, sub: `${d.counterpart} / ${brl(d.amount)}` }],
  right: tx ? [{ id: tx.id, title: `${dateBR(tx.postedAt)} ${brl(tx.amount)}`, sub: tx.memo }] : [],
  links: [{ from: d.id, to: tx?.id ?? null, tone: d.status === 'divergente' ? 'warn' : tx ? 'ok' : 'none' }] satisfies GraphLink[]
})

export const DocumentDetail = () => {
  const { id } = useParams()
  const { docs, txs, companies, audit, decide } = useStore()
  const [note, setNote] = useState('')
  const doc = docs.find(d => d.id === id)
  const company = doc ? companies.find(c => c.id === doc.companyId) : undefined
  const tx = doc?.txId ? (txs.find(t => t.id === doc.txId) ?? null) : null
  const graph = useMemo(() => (doc ? graphFor(doc, tx) : null), [doc, tx])

  if (!doc || !company || !graph) {
    return (
      <div className="py-20 text-center">
        <p className="h-display text-5xl">Documento não encontrado.</p>
        <Link to="/app/inbox" className="btn mt-8">
          Voltar para o inbox
        </Link>
      </div>
    )
  }

  const label = `${doc.kind} ${doc.number}`
  const history = audit.filter(e => e.target === label)
  const saida = doc.direction === 'saida'

  return (
    <>
      <Link to="/app/inbox" className="font-mono text-xs text-muted hover:text-ink">
        ← inbox
      </Link>
      <PageTitle title={label} sub={`${company.name} / ${saida ? 'venda' : 'compra'} com ${doc.counterpart}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`chip ${STATUS_META[doc.status].chip}`}>{STATUS_META[doc.status].label}</span>
          <button className="btn" onClick={() => download(`${doc.kind}-${doc.number}.xml`, toNfeXml(doc, company), 'application/xml')}>
            Baixar XML
          </button>
          <Link to={`/app/agente?doc=${doc.id}`} className="btn">
            Perguntar ao agente
          </Link>
        </div>
      </PageTitle>

      <div className="grid gap-12 xl:grid-cols-[1fr_1fr]">
        <section>
          <h2 className="mb-3 font-mono text-xs tracking-[.14em] text-muted uppercase">Dados extraídos</h2>
          <dl>
            <Field k="modelo" v={doc.kind === 'NF-e' ? '55 (NF-e)' : doc.kind} />
            <Field k="número" v={doc.number} />
            <Field k="emissão" v={dateBR(doc.issuedAt)} />
            <Field k="emitente" v={saida ? `${company.name} / ${maskCnpj(company.cnpj)}` : doc.counterpart} mono={false} />
            <Field k="destinatário" v={saida ? doc.counterpart : `${company.name} / ${maskCnpj(company.cnpj)}`} mono={false} />
            <Field k="valor total" v={brl(doc.amount)} />
            <Field k="direção" v={saida ? 'saída, espera crédito no extrato' : 'entrada, espera débito no extrato'} mono={false} />
            <Field k="origem" v={`${doc.source}, recebido em ${new Date(doc.receivedAt).toLocaleString('pt-BR')}`} />
          </dl>

          <h2 className="mt-10 mb-3 font-mono text-xs tracking-[.14em] text-muted uppercase">Lançamento vinculado</h2>
          {tx ? (
            <dl>
              <Field k="banco" v={tx.bank} />
              <Field k="data" v={dateBR(tx.postedAt)} />
              <Field k="valor" v={brl(tx.amount)} />
              <Field k="histórico" v={tx.memo} />
              <Field k="FITID" v={tx.id} />
              <Field k="diferença" v={doc.diff ? brl(doc.diff) : 'nenhuma'} />
            </dl>
          ) : (
            <p className="text-muted">Nenhum lançamento compatível encontrado no extrato de {company.bank}.</p>
          )}
        </section>

        <section>
          <div className="rounded-2xl border border-line bg-panel/50 p-5">
            <RootsGraph key={doc.id} {...graph} play stagger={500} coreLabel={`confiança ${Math.round(doc.confidence * 100)}%`} />
          </div>
          <p className="mt-6 font-mono text-xs tracking-[.14em] text-muted uppercase">Explicação do agente</p>
          <p className="mt-2 font-serif text-2xl leading-snug">{doc.explanation}</p>
          <div className="mt-4">
            <div className="flex justify-between font-mono text-xs text-muted">
              <span>confiança</span>
              <span>{Math.round(doc.confidence * 100)}%</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line-strong">
              <div className={`h-full ${doc.confidence >= 0.85 ? 'bg-sap' : 'bg-resin'}`} style={{ width: `${doc.confidence * 100}%` }} />
            </div>
          </div>

          {(needsReview(doc) || doc.status === 'conciliado') && (
            <div className="mt-8">
              <textarea
                className="field min-h-20"
                placeholder="Observação para a auditoria (opcional)"
                aria-label="Observação para a auditoria"
                value={note}
                onChange={e => setNote(e.target.value)}
              />
              <div className="mt-3 flex gap-2">
                <button className="btn btn-primary" onClick={() => decide(doc.id, 'aprovado', note.trim() || undefined)}>
                  {doc.status === 'pendente' ? 'Marcar como resolvido' : 'Aprovar conciliação'}
                </button>
                <button className="btn" onClick={() => decide(doc.id, 'rejeitado', note.trim() || undefined)}>
                  Rejeitar
                </button>
              </div>
            </div>
          )}

          <h2 className="mt-12 mb-4 font-mono text-xs tracking-[.14em] text-muted uppercase">Histórico</h2>
          <ol className="border-l border-line pl-5">
            {history.map(e => (
              <li key={e.id} className="relative pb-5">
                <span
                  className={`absolute top-1.5 -left-[24px] size-2 rounded-full ${e.actor.type === 'humano' ? 'bg-sap' : e.actor.type === 'agente' ? 'bg-resin' : 'bg-muted'}`}
                />
                <p className="font-mono text-xs text-muted">{new Date(e.at).toLocaleString('pt-BR')}</p>
                <p className="mt-0.5 text-sm">
                  <b className="font-medium">{e.actor.name}</b> <span className="text-soft">{e.action}</span>
                </p>
                {e.detail && <p className="mt-0.5 text-sm text-muted">{e.detail}</p>}
              </li>
            ))}
            {!history.length && <li className="text-sm text-muted">Sem eventos registrados para este documento.</li>}
          </ol>
        </section>
      </div>
    </>
  )
}
