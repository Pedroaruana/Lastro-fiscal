export type FiscalDoc = {
  id: string
  number: string
  issuedAt: string
  issuerCnpj: string
  issuerName: string
  recipientCnpj: string
  recipientName: string
  amount: number
}

export type BankTx = {
  id: string
  postedAt: string
  amount: number
  memo: string
}

export class ParseError extends Error {}

const onlyDigits = (s: string) => s.replace(/\D/g, '')

const text = (root: Element | Document, selector: string) => root.querySelector(selector)?.textContent?.trim() ?? ''

export type XmlParser = { parseFromString: (xml: string, type: 'application/xml') => unknown }

/** No navegador usa o DOMParser nativo; no Node, quem chama injeta um parser. */
export const parseNfe = (xml: string, parser: XmlParser = new DOMParser()): FiscalDoc => {
  const doc = parser.parseFromString(xml, 'application/xml') as Document
  if (doc.querySelector('parsererror')) throw new ParseError('XML inválido')
  const inf = doc.querySelector('infNFe')
  if (!inf) throw new ParseError('Não parece uma NF-e: falta o grupo infNFe')

  const number = text(inf, 'ide > nNF')
  const issuedAt = (text(inf, 'ide > dhEmi') || text(inf, 'ide > dEmi')).slice(0, 10)
  const amount = Number(text(inf, 'total > ICMSTot > vNF'))
  if (!number || !issuedAt || !Number.isFinite(amount) || amount <= 0) {
    throw new ParseError('NF-e sem número, data de emissão ou valor total')
  }

  return {
    id: inf.getAttribute('Id') ?? `NFe${number}`,
    number,
    issuedAt,
    issuerCnpj: onlyDigits(text(inf, 'emit > CNPJ')),
    issuerName: text(inf, 'emit > xNome'),
    recipientCnpj: onlyDigits(text(inf, 'dest > CNPJ') || text(inf, 'dest > CPF')),
    recipientName: text(inf, 'dest > xNome'),
    amount
  }
}

const ofxDate = (raw: string) => {
  const d = raw.trim().slice(0, 8)
  if (!/^\d{8}$/.test(d)) throw new ParseError(`Data OFX inválida: ${raw}`)
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`
}

const ofxField = (block: string, tag: string) => {
  const m = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i'))
  return m?.[1]?.trim() ?? ''
}

export const parseOfx = (raw: string): BankTx[] => {
  const blocks = raw.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi)
  if (!blocks?.length) throw new ParseError('Nenhuma transação encontrada no OFX')

  return blocks.map((b, i) => {
    const amount = Number(ofxField(b, 'TRNAMT').replace(',', '.'))
    if (!Number.isFinite(amount)) throw new ParseError(`Valor inválido na transação ${i + 1}`)
    return {
      id: ofxField(b, 'FITID') || `tx-${i + 1}`,
      postedAt: ofxDate(ofxField(b, 'DTPOSTED')),
      amount,
      memo: ofxField(b, 'MEMO') || ofxField(b, 'NAME')
    }
  })
}
