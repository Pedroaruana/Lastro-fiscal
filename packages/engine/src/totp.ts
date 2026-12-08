const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export const base32Encode = (bytes: Uint8Array) => {
  let bits = 0
  let value = 0
  let out = ''
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
    value &= (1 << bits) - 1
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31]
  return out
}

export const base32Decode = (input: string) => {
  const clean = input.replace(/[\s=]/g, '').toUpperCase()
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch)
    if (i < 0) throw new Error(`Caractere base32 inválido: ${ch}`)
    value = (value << 5) | i
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
    value &= (1 << bits) - 1
  }
  return new Uint8Array(out)
}

export const hotp = async (key: Uint8Array, counter: number, digits = 6) => {
  const msg = new ArrayBuffer(8)
  const view = new DataView(msg)
  view.setUint32(0, Math.floor(counter / 2 ** 32))
  view.setUint32(4, counter >>> 0)
  const raw = new Uint8Array(key).buffer
  const k = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg))
  const o = sig[sig.length - 1]! & 0x0f
  const bin = ((sig[o]! & 0x7f) << 24) | (sig[o + 1]! << 16) | (sig[o + 2]! << 8) | sig[o + 3]!
  return String(bin % 10 ** digits).padStart(digits, '0')
}

export const totp = (secretBase32: string, timeMs = Date.now(), step = 30, digits = 6) =>
  hotp(base32Decode(secretBase32), Math.floor(timeMs / 1000 / step), digits)

export const verifyTotp = async (secretBase32: string, code: string, timeMs = Date.now(), window = 1) => {
  if (!/^\d{6}$/.test(code)) return false
  const key = base32Decode(secretBase32)
  const counter = Math.floor(timeMs / 1000 / 30)
  for (let d = -window; d <= window; d++) {
    if ((await hotp(key, counter + d)) === code) return true
  }
  return false
}

export const generateSecret = () => base32Encode(crypto.getRandomValues(new Uint8Array(20)))

export const otpauthUri = (secret: string, account: string, issuer = 'Lastro') =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`

export const recoveryCodes = (n = 10) =>
  Array.from({ length: n }, () => {
    const s = base32Encode(crypto.getRandomValues(new Uint8Array(5))).toLowerCase()
    return `${s.slice(0, 4)}-${s.slice(4, 8)}`
  })
