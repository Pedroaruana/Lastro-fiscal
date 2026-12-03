import { describe, expect, it } from 'vitest'
import { COMPANIES, INITIAL_DOCS } from '../../data/mock'
import { parseNfe } from '../../features/demo/parsers'
import { toNfeXml } from './DocumentDetail'

describe('XML exportado do detalhe do documento', () => {
  it('é lido de volta pelo mesmo parser de NF-e', () => {
    const doc = INITIAL_DOCS[0]!
    const company = COMPANIES.find(c => c.id === doc.companyId)!
    const parsed = parseNfe(toNfeXml(doc, company))
    expect(parsed).toMatchObject({ number: doc.number, issuedAt: doc.issuedAt, amount: doc.amount })
    expect(doc.direction === 'saida' ? parsed.issuerCnpj : parsed.recipientCnpj).toBe(company.cnpj)
  })

  it('escapa caracteres especiais no nome', () => {
    const doc = { ...INITIAL_DOCS[0]!, counterpart: 'Pão & Cia <Ltda>' }
    const company = COMPANIES.find(c => c.id === doc.companyId)!
    const parsed = parseNfe(toNfeXml(doc, company))
    expect([parsed.issuerName, parsed.recipientName]).toContain('Pão & Cia <Ltda>')
  })
})
