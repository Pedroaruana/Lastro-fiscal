import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createClient, type LastroClient } from '../src/client.ts'
import { createServer } from '../src/server.ts'

const doc = (number: string, status: string, diff = 0) => ({
  company_id: 'c1',
  number,
  kind: 'NF-e',
  issued_at: '2026-11-04',
  issuer_name: 'Café Buriti',
  recipient_name: 'Mercado Cerrado',
  amount: 890,
  status,
  diff,
  reason: 'motivo do motor'
})

const api: LastroClient = {
  companies: async () => [{ id: 'c1', name: 'Café Buriti Ltda', cnpj: '12345678000195' }],
  documents: async ({ status }) => [doc('4471', 'conciliado'), doc('4473', 'divergente', -12.4)].filter(d => !status || d.status === status)
}

let client: Client
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const result = await client.callTool({ name, arguments: args })
  return { text: (result.content as { text: string }[])[0]!.text, isError: result.isError }
}

beforeAll(async () => {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  client = new Client({ name: 'teste', version: '1' })
  await createServer(api).connect(serverSide)
  await client.connect(clientSide)
})

describe('servidor MCP', () => {
  it('anuncia três ferramentas só de leitura', async () => {
    const { tools } = await client.listTools()
    expect(tools.map(t => t.name)).toEqual(['resumo_do_fechamento', 'listar_documentos', 'explicar_documento'])
    expect(tools.every(t => t.annotations?.readOnlyHint)).toBe(true)
  })

  it('resume, filtra e explica com os valores da API', async () => {
    expect((await call('resumo_do_fechamento')).text).toContain('Divergentes: 1')
    expect((await call('listar_documentos', { status: 'divergente', empresa: 'buriti' })).text).toContain('NF-e 4473')
    expect((await call('listar_documentos', { empresa: 'inexistente' })).text).toContain('Não há empresa')
    expect((await call('explicar_documento', { numero: '4473' })).text).toMatch(/motivo do motor[\s\S]*12,40/)
  })

  it('recusa argumento fora do formato', async () => {
    expect((await call('explicar_documento', { numero: '1; drop table' })).isError).toBe(true)
  })

  it('o cliente envia a chave e traduz o erro de autenticação', async () => {
    const request = vi.fn().mockResolvedValue(new Response('{}', { status: 401, headers: { 'content-type': 'application/json' } }))
    await expect(createClient('https://x/', 'lst_abc', request).companies()).rejects.toThrow('chave de API inválida')
    expect(request.mock.calls[0]![0]).toBe('https://x/v1/companies')
    expect(request.mock.calls[0]![1].headers.authorization).toBe('Bearer lst_abc')
  })
})
