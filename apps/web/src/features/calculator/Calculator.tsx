import { useState } from 'react'
import { brl, num } from '../../lib/format'

const AUTO_RATE = 0.9
const REVIEW_MIN = 1.5

type Field = { key: 'docs' | 'minutes' | 'hourly'; label: string; min: number; max: number; step: number; fmt: (v: number) => string }

const FIELDS: Field[] = [
  { key: 'docs', label: 'Documentos por mês', min: 100, max: 20000, step: 100, fmt: v => num(v) },
  { key: 'minutes', label: 'Minutos por documento no manual', min: 1, max: 10, step: 0.5, fmt: v => `${v.toLocaleString('pt-BR')} min` },
  { key: 'hourly', label: 'Custo da hora da equipe', min: 20, max: 200, step: 5, fmt: v => brl(v) }
]

export const savings = (docs: number, minutes: number, hourly: number) => {
  const manualHours = (docs * minutes) / 60
  const reviewHours = (docs * (1 - AUTO_RATE) * REVIEW_MIN) / 60
  const hours = Math.max(manualHours - reviewHours, 0)
  return { manualHours, reviewHours, hours, money: hours * hourly, days: hours / 8 }
}

export const Calculator = () => {
  const [v, setV] = useState({ docs: 3000, minutes: 3, hourly: 45 })
  const s = savings(v.docs, v.minutes, v.hourly)

  return (
    <div className="mt-12 grid gap-12 md:grid-cols-[1fr_1.1fr]">
      <div className="space-y-8">
        {FIELDS.map(f => (
          <label key={f.key} className="block">
            <span className="flex justify-between text-sm text-soft">
              {f.label}
              <b className="font-mono font-normal text-ink">{f.fmt(v[f.key])}</b>
            </span>
            <input
              type="range"
              min={f.min}
              max={f.max}
              step={f.step}
              value={v[f.key]}
              onChange={e => setV(p => ({ ...p, [f.key]: Number(e.target.value) }))}
              className="mt-3 w-full accent-sap"
            />
          </label>
        ))}
        <p className="text-xs leading-relaxed text-muted">
          Premissa: {Math.round(AUTO_RATE * 100)}% conciliado automaticamente e {REVIEW_MIN.toLocaleString('pt-BR')} min de revisão humana
          para o restante. Ajustaremos com os dados reais dos benchmarks.
        </p>
      </div>
      <div className="border-t border-line">
        <div className="border-b border-line py-6">
          <p className="text-sm text-muted">Economia por mês</p>
          <p className="h-display mt-1 text-6xl text-sap md:text-7xl">{brl(Math.round(s.money))}</p>
        </div>
        <div className="grid grid-cols-2 border-b border-line">
          <div className="py-5 pr-4">
            <p className="text-sm text-muted">Horas devolvidas à equipe</p>
            <p className="mt-1 font-serif text-4xl">{num(s.hours)} h</p>
          </div>
          <div className="border-l border-line py-5 pl-5">
            <p className="text-sm text-muted">Dias de trabalho</p>
            <p className="mt-1 font-serif text-4xl">{num(s.days)}</p>
          </div>
        </div>
        <div className="py-5 font-mono text-xs text-muted">
          manual {num(s.manualHours)} h/mês &rarr; com o Lastro {num(s.reviewHours)} h/mês
        </div>
      </div>
    </div>
  )
}
