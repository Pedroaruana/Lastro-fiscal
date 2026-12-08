import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'

const N = 2 ** 15
const KEY_LENGTH = 32

const derive = (password: string, salt: Buffer, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, { ...options, maxmem: 64 * 1024 * 1024 }, (error, key) => (error ? reject(error) : resolve(key)))
  )

export const hashPassword = async (password: string) => {
  const salt = randomBytes(16)
  const key = await derive(password, salt, { N, r: 8, p: 1 })
  return `scrypt$${N}$${salt.toString('base64')}$${key.toString('base64')}`
}

export const verifyPassword = async (password: string, stored: string) => {
  const [, n, salt, key] = stored.split('$')
  if (!n || !salt || !key) return false
  const expected = Buffer.from(key, 'base64')
  const actual = await derive(password, Buffer.from(salt, 'base64'), { N: Number(n), r: 8, p: 1 })
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

// Usado quando o e-mail não existe, para a resposta demorar o mesmo e não revelar quem tem conta.
export const DUMMY_HASH = 'scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
