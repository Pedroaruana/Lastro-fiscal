export const passwordStrength = (p: string) => {
  let s = 0
  if (p.length >= 8) s++
  if (p.length >= 12) s++
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++
  if (/\d/.test(p) && /[^a-zA-Z0-9]/.test(p)) s++
  return s
}

export const STRENGTH_LABEL = ['muito fraca', 'fraca', 'razoável', 'boa', 'forte']
export const STRENGTH_COLOR = ['bg-rust', 'bg-rust', 'bg-resin', 'bg-sap/70', 'bg-sap']

export const StrengthMeter = ({ password }: { password: string }) => {
  if (!password) return null
  const s = passwordStrength(password)
  return (
    <div className="mt-2">
      <div className="grid grid-cols-4 gap-1">
        {[0, 1, 2, 3].map(i => (
          <i key={i} className={`h-1 rounded-full transition-colors ${i < s ? STRENGTH_COLOR[s] : 'bg-line-strong'}`} />
        ))}
      </div>
      <p className="mt-1.5 font-mono text-[11px] text-muted">senha {STRENGTH_LABEL[s]}</p>
    </div>
  )
}
