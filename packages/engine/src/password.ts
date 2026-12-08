export const passwordStrength = (p: string) => {
  let s = 0
  if (p.length >= 8) s++
  if (p.length >= 12) s++
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++
  if (/\d/.test(p) && /[^a-zA-Z0-9]/.test(p)) s++
  return s
}
