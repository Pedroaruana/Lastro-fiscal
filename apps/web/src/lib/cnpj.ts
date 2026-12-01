const W12 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
const W13 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]

export const onlyDigits = (v: string) => v.replace(/\D/g, '')

const checkDigit = (digits: string, weights: number[]) => {
  const sum = weights.reduce((acc, w, i) => acc + Number(digits[i]) * w, 0)
  const r = sum % 11
  return r < 2 ? 0 : 11 - r
}

export const isValidCnpj = (raw: string) => {
  const c = onlyDigits(raw)
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false
  return checkDigit(c, W12) === Number(c[12]) && checkDigit(c, W13) === Number(c[13])
}

export const completeCnpj = (base12: string) => {
  const b = onlyDigits(base12).slice(0, 12)
  if (b.length !== 12) throw new Error('A base do CNPJ precisa de 12 dígitos')
  const d1 = checkDigit(b, W12)
  return `${b}${d1}${checkDigit(`${b}${d1}`, W13)}`
}

export const maskCnpj = (v: string) =>
  onlyDigits(v)
    .slice(0, 14)
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
