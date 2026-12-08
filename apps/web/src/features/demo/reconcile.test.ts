import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ParseError, parseNfe, parseOfx } from '@lastro/engine'
import { nameSimilarity, reconcile } from '@lastro/engine'

const dir = join(__dirname, '../../../public/samples')
const read = (f: string) => readFileSync(join(dir, f), 'utf8')
const docs = readdirSync(dir)
  .filter(f => f.endsWith('.xml'))
  .map(f => parseNfe(read(f)))
const txs = parseOfx(read('extrato-novembro.ofx'))
const CLIENT = '12.345.678/0001-95'

describe('parseNfe', () => {
  it('extrai número, data, partes e valor', () => {
    const d = parseNfe(read('nfe-4471.xml'))
    expect(d).toMatchObject({
      number: '4471',
      issuedAt: '2026-11-01',
      issuerCnpj: '12345678000195',
      recipientName: 'HOTEL AROEIRA LTDA',
      amount: 1240
    })
  })

  it('rejeita XML que não é NF-e', () => {
    expect(() => parseNfe('<root><a>1</a></root>')).toThrow(ParseError)
  })

  it('rejeita XML malformado', () => {
    expect(() => parseNfe('<infNFe><ide>')).toThrow(ParseError)
  })
})

describe('parseOfx', () => {
  it('lê todas as transações com sinal e data', () => {
    expect(txs).toHaveLength(6)
    expect(txs[1]).toEqual({ id: '2026110701', postedAt: '2026-11-07', amount: -3118.4, memo: 'PAGTO BOLETO LATICINIOS SERRA AZUL' })
  })

  it('falha sem transações', () => {
    expect(() => parseOfx('<OFX></OFX>')).toThrow(ParseError)
  })
})

describe('nameSimilarity', () => {
  it('ignora acentos, sufixos societários e palavras bancárias', () => {
    expect(nameSimilarity('LATICÍNIOS SERRA AZUL LTDA', 'PAGTO BOLETO LATICINIOS SERRA AZUL')).toBe(1)
    expect(nameSimilarity('HOTEL AROEIRA', 'TARIFA PACOTE SERVICOS')).toBe(0)
  })
})

describe('reconcile', () => {
  const { matches, orphanTxs } = reconcile(docs, txs, CLIENT)
  const byNumber = (n: string) => matches.find(m => m.doc.number === n)!

  it('concilia saídas com créditos e entradas com débitos', () => {
    expect(byNumber('4471')).toMatchObject({ status: 'conciliado', direction: 'saida', tx: { id: '2026110301' } })
    expect(byNumber('4472')).toMatchObject({ status: 'conciliado', direction: 'entrada', tx: { id: '2026110701' } })
    expect(byNumber('4475').status).toBe('conciliado')
  })

  it('marca divergência dentro da tolerância de valor', () => {
    expect(byNumber('4473')).toMatchObject({ status: 'divergente', diff: -12.4 })
  })

  it('deixa pendente quando não há lançamento compatível', () => {
    expect(byNumber('4474')).toMatchObject({ status: 'pendente', tx: null })
  })

  it('lista lançamentos sem documento', () => {
    expect(orphanTxs.map(t => t.id).sort()).toEqual(['2026111001', '2026111501'])
  })

  it('nunca usa a mesma transação duas vezes', () => {
    const ids = matches.flatMap(m => (m.tx ? [m.tx.id] : []))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
