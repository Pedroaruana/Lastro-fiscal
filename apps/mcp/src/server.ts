import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import type { Document, LastroClient } from './client.ts'

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] })

const line = (d: Document) =>
  `${d.kind} ${d.number} | ${d.issuer_name} para ${d.recipient_name} | ${brl(d.amount)} | ${d.issued_at} | ${d.status}`

const OPEN = new Set(['divergente', 'pendente'])

/** Só leitura: o assistente consulta, e quem aprova é uma pessoa no painel. */
export const createServer = (api: LastroClient) => {
  const server = new McpServer({ name: 'lastro', version: '0.1.0' })
  const readOnly = { readOnlyHint: true, openWorldHint: false }

  server.registerTool(
    'resumo_do_fechamento',
    { description: 'Situação geral da conciliação do escritório: totais por status e empresas com pendência.', annotations: readOnly },
    async () => {
      const [companies, docs] = await Promise.all([api.companies(), api.documents({})])
      const count = (s: string) => docs.filter(d => d.status === s).length
      const open = companies
        .map(c => ({ name: c.name, n: docs.filter(d => d.company_id === c.id && OPEN.has(d.status)).length }))
        .filter(c => c.n > 0)
        .sort((a, b) => b.n - a.n)
      return text(
        [
          `${docs.length} documentos em ${companies.length} empresas.`,
          `Conciliados: ${count('conciliado')}. Aprovados: ${count('aprovado')}. Divergentes: ${count('divergente')}. Pendentes: ${count('pendente')}.`,
          open.length ? `Precisam de revisão: ${open.map(c => `${c.name} (${c.n})`).join(', ')}.` : 'Nenhuma empresa com pendência.'
        ].join('\n')
      )
    }
  )

  server.registerTool(
    'listar_documentos',
    {
      description: 'Lista documentos por status e/ou por empresa cliente.',
      inputSchema: {
        status: z.enum(['recebido', 'conciliado', 'divergente', 'pendente', 'aprovado', 'rejeitado']).optional(),
        empresa: z.string().max(80).optional().describe('parte do nome da empresa cliente')
      },
      annotations: readOnly
    },
    async ({ status, empresa }) => {
      let companyId: string | undefined
      if (empresa) {
        const found = (await api.companies()).find(c => c.name.toLowerCase().includes(empresa.toLowerCase()))
        if (!found) return text(`Não há empresa cliente com "${empresa}" no nome.`)
        companyId = found.id
      }
      const docs = await api.documents({ status, companyId })
      if (!docs.length) return text('Nenhum documento com esse filtro.')
      return text(`${docs.length} documento(s):\n${docs.slice(0, 50).map(line).join('\n')}`)
    }
  )

  server.registerTool(
    'explicar_documento',
    {
      description: 'Mostra um documento pelo número, com o motivo da conciliação ou da divergência.',
      inputSchema: { numero: z.string().regex(/^\d{1,12}$/) },
      annotations: readOnly
    },
    async ({ numero }) => {
      const doc = (await api.documents({})).find(d => d.number === numero)
      if (!doc) return text(`Documento ${numero} não encontrado.`)
      return text(`${line(doc)}\n${doc.reason}${doc.diff ? `\nDiferença: ${brl(doc.diff)}` : ''}`)
    }
  )

  return server
}
