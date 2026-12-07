import { describeCall, matchCompany, type ToolCall } from '@lastro/agent-core'
import type { AppDoc, Company } from '../../data/mock'
import { brl, dateBR } from '../../lib/format'

export type Answer = { text: string; cites: AppDoc[]; tools: string[] }

const isOpen = (d: AppDoc) => d.status === 'divergente' || d.status === 'pendente'
const sum = (ds: AppDoc[]) => ds.reduce((s, d) => s + d.amount, 0)

const explainDoc = (d: AppDoc, companyName: string) => {
  const base = `${d.kind} ${d.number}, de ${companyName} com ${d.counterpart}, valor ${brl(d.amount)}, emitida em ${dateBR(d.issuedAt)}.`
  if (d.status === 'divergente')
    return `${base} Encontrei o lançamento, mas o valor no extrato difere em ${brl(d.diff)}. Diferenças abaixo de 2% nesse padrão costumam ser tarifa bancária ou desconto concedido. Sugiro aprovar se houver tarifa prevista em contrato, ou pedir o comprovante ao cliente.`
  if (d.status === 'pendente')
    return `${base} Não achei nenhum ${d.direction === 'saida' ? 'crédito' : 'débito'} com valor compatível até 15 dias após a emissão. Pode ser pagamento ainda não feito, pago por outra conta ou parcelado. Sugiro perguntar ao cliente antes do fechamento.`
  return `${base} Está ${d.status}, com confiança de ${Math.round(d.confidence * 100)}%. ${d.explanation}`
}

/** Os números saem sempre dos dados do painel; o modelo só escolhe a ferramenta. */
export const answerFor = (call: ToolCall, docs: AppDoc[], companies: Company[]): Answer => {
  const tools = [describeCall(call)]
  const nameOf = (id: string) => companies.find(c => c.id === id)?.name ?? id

  if (call.tool === 'out_of_scope') {
    return {
      text: 'Só consigo ajudar com a conciliação do escritório: fechamento do mês, divergências, pendências, uma empresa ou uma nota pelo número.',
      cites: [],
      tools: []
    }
  }

  if (call.tool === 'explain_document') {
    const d = docs.find(x => x.number === call.number)
    if (!d) return { text: `Não encontrei nenhum documento com o número ${call.number} em novembro.`, cites: [], tools }
    return { text: explainDoc(d, nameOf(d.companyId)), cites: [d], tools }
  }

  if (call.tool === 'company_summary') {
    const name = matchCompany(
      call.company,
      companies.map(c => c.name)
    )
    const company = companies.find(c => c.name === name)
    if (!company) return { text: `Não encontrei a empresa "${call.company}" entre os clientes.`, cites: [], tools }
    const ds = docs.filter(d => d.companyId === company.id)
    const open = ds.filter(isOpen)
    return {
      text: `${company.name} tem ${ds.length} documentos em novembro. ${ds.length - open.length} já estão conciliados e ${open.length} precisam de revisão${open.length ? `, somando ${brl(sum(open))}` : ''}.${open.length ? ' Os itens abertos estão citados abaixo.' : ' Pode fechar o mês dessa empresa.'}`,
      cites: open.slice(0, 5),
      tools
    }
  }

  if (call.tool === 'list_by_status') {
    const ds = docs.filter(d => d.status === call.status)
    if (call.status === 'divergente') {
      const total = ds.reduce((s, d) => s + Math.abs(d.diff), 0)
      return {
        text: ds.length
          ? `São ${ds.length} documentos divergentes, com diferença total de ${brl(total)}. Todos ficaram dentro da tolerância de 2%, o padrão típico de tarifa ou desconto. Os maiores estão abaixo.`
          : 'Nenhum documento divergente agora.',
        cites: [...ds].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).slice(0, 5),
        tools
      }
    }
    return {
      text: ds.length
        ? `${ds.length} documentos estão sem lançamento correspondente, somando ${brl(sum(ds))}. Vale cobrar os clientes antes do dia 5.`
        : 'Nenhum documento pendente.',
      cites: ds.slice(0, 5),
      tools
    }
  }

  const open = docs.filter(isOpen)
  const done = docs.length - open.length
  const worst = companies.map(c => ({ c, n: open.filter(d => d.companyId === c.id).length })).sort((a, b) => b.n - a.n)[0]
  return {
    text: `Novembro tem ${docs.length} documentos. ${done} estão resolvidos (${Math.round((done / Math.max(docs.length, 1)) * 100)}%) e ${open.length} precisam de você.${worst?.n ? ` A empresa com mais itens abertos é ${worst.c.name}, com ${worst.n}.` : ''} Posso detalhar divergências, pendências ou uma nota específica pelo número.`,
    cites: open.slice(0, 3),
    tools
  }
}
