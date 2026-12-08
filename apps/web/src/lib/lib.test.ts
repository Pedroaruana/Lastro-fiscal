// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { completeCnpj, isValidCnpj, maskCnpj } from '@lastro/engine'
import { passwordStrength } from './password'
import { base32Decode, base32Encode, hotp, otpauthUri, recoveryCodes, totp, verifyTotp } from '@lastro/engine'

describe('cnpj', () => {
  it('valida dígitos verificadores', () => {
    expect(isValidCnpj('11.222.333/0001-81')).toBe(true)
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false)
    expect(isValidCnpj('11.111.111/1111-11')).toBe(false)
    expect(isValidCnpj('123')).toBe(false)
  })

  it('completa os dígitos a partir da base', () => {
    expect(completeCnpj('112223330001')).toBe('11222333000181')
    expect(isValidCnpj(completeCnpj('123456780001'))).toBe(true)
  })

  it('aplica máscara progressiva', () => {
    expect(maskCnpj('11222333000181')).toBe('11.222.333/0001-81')
    expect(maskCnpj('112223')).toBe('11.222.3')
  })
})

describe('força de senha', () => {
  it('pontua comprimento, caixa e símbolos', () => {
    expect(passwordStrength('abc')).toBe(0)
    expect(passwordStrength('abcdefgh')).toBe(1)
    expect(passwordStrength('Abcdefgh1234!')).toBe(4)
  })
})

describe('totp (RFC 6238)', () => {
  const secret = base32Encode(new TextEncoder().encode('12345678901234567890'))

  it('base32 ida e volta', () => {
    expect(secret).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
    expect(new TextDecoder().decode(base32Decode(secret))).toBe('12345678901234567890')
  })

  it.each([
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130']
  ])('vetor oficial T=%i', async (t, expected) => {
    expect(await totp(secret, t * 1000, 30, 8)).toBe(expected)
  })

  it('hotp da RFC 4226', async () => {
    const key = new TextEncoder().encode('12345678901234567890')
    expect(await hotp(key, 0)).toBe('755224')
    expect(await hotp(key, 9)).toBe('520489')
  })

  it('aceita uma janela de 30 s para trás e para frente', async () => {
    const now = 1_700_000_000_000
    const prev = await totp(secret, now - 30_000)
    expect(await verifyTotp(secret, prev, now)).toBe(true)
    expect(await verifyTotp(secret, await totp(secret, now - 90_000), now)).toBe(false)
    expect(await verifyTotp(secret, '12ab56', now)).toBe(false)
  })

  it('monta URI otpauth e códigos de recuperação', () => {
    expect(otpauthUri('ABC', 'marina@x.com')).toBe(
      'otpauth://totp/Lastro:marina%40x.com?secret=ABC&issuer=Lastro&algorithm=SHA1&digits=6&period=30'
    )
    const codes = recoveryCodes()
    expect(codes).toHaveLength(10)
    expect(new Set(codes).size).toBe(10)
    codes.forEach(c => expect(c).toMatch(/^[a-z2-7]{4}-[a-z2-7]{4}$/))
  })
})
