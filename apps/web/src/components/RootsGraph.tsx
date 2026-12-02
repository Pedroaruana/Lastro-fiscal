import { useEffect, useState } from 'react'

export type GraphNode = { id: string; title: string; sub: string }
export type GraphLink = { from: string; to: string | null; tone: 'ok' | 'warn' | 'none' }

type Props = {
  left: GraphNode[]
  right: GraphNode[]
  links: GraphLink[]
  play: boolean
  stagger?: number
  coreLabel?: string
  selected?: string | null
  onSelect?: (id: string) => void
}

const W = 1100
const NODE_W = 230
const NODE_H = 64
const ROW = 104
const CORE_X = W / 2

const rowY = (i: number, n: number, h: number) => (h - (n - 1) * ROW) / 2 + i * ROW

export const RootsGraph = ({ left, right, links, play, stagger = 1100, coreLabel = 'agente', selected, onSelect }: Props) => {
  const rows = Math.max(left.length, right.length, 1)
  const H = rows * ROW + 20
  const coreY = H / 2
  const [step, setStep] = useState(-1)

  useEffect(() => {
    if (!play) {
      setStep(-1)
      return
    }
    setStep(0)
    const timers = links.map((_, i) => window.setTimeout(() => setStep(s => Math.max(s, i + 1)), (i + 1) * stagger))
    return () => timers.forEach(clearTimeout)
  }, [play, links, stagger])

  const ly = (id: string) =>
    rowY(
      left.findIndex(n => n.id === id),
      left.length,
      H
    )
  const ry = (id: string) =>
    rowY(
      right.findIndex(n => n.id === id),
      right.length,
      H
    )
  const reached = (id: string, side: 'l' | 'r') => {
    const idx = links.findIndex(l => (side === 'l' ? l.from === id : l.to === id))
    return idx >= 0 && step > idx
  }

  const node = (n: GraphNode, x: number, y: number, side: 'l' | 'r') => {
    const link = links.find(l => (side === 'l' ? l.from === n.id : l.to === n.id))
    const lit = reached(n.id, side)
    const warn = lit && link?.tone === 'warn'
    const orphan = side === 'r' && !link
    const isSel = selected === n.id
    return (
      <g
        key={`${side}-${n.id}`}
        onClick={onSelect && side === 'l' ? () => onSelect(n.id) : undefined}
        className={onSelect && side === 'l' ? 'cursor-pointer' : undefined}
      >
        <rect
          x={x}
          y={y - NODE_H / 2}
          width={NODE_W}
          height={NODE_H}
          rx={10}
          fill={lit ? (warn ? 'rgba(52,36,14,.95)' : 'rgba(28,48,20,.95)') : 'rgba(10,22,15,.92)'}
          stroke={
            isSel ? '#EEF2E6' : lit ? (warn ? '#F0A94B' : '#C8F56A') : orphan && play ? 'rgba(228,109,79,.6)' : 'rgba(238,242,230,.18)'
          }
          strokeDasharray={orphan && play ? '4 4' : undefined}
          style={{ transition: 'fill .6s, stroke .6s' }}
        />
        <text x={x + 18} y={y - 4} className="fill-ink font-mono text-[13px]">
          {n.title}
        </text>
        <text x={x + 18} y={y + 16} className="fill-muted font-mono text-[11px]">
          {n.sub.length > 30 ? `${n.sub.slice(0, 29)}…` : n.sub}
        </text>
      </g>
    )
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label="Grafo de conciliação entre documentos e lançamentos"
    >
      {links.map((l, i) => {
        const y1 = ly(l.from)
        const visible = step > i
        const inPath = `M${NODE_W} ${y1} C ${NODE_W + 140} ${y1}, ${CORE_X - 150} ${coreY}, ${CORE_X - 14} ${coreY}`
        const outPath = l.to
          ? `M${CORE_X + 14} ${coreY} C ${CORE_X + 150} ${coreY}, ${W - NODE_W - 140} ${ry(l.to)}, ${W - NODE_W} ${ry(l.to)}`
          : null
        const cls = `root-line ${l.tone === 'warn' ? 'warn' : ''}`
        return (
          <g key={`${l.from}-${i}`} style={{ opacity: l.tone === 'none' && visible ? 0.35 : 1 }}>
            <path
              d={inPath}
              pathLength={1}
              className={cls}
              style={{ strokeDasharray: 1, strokeDashoffset: visible ? 0 : 1, transition: 'stroke-dashoffset .9s cubic-bezier(.6,0,.2,1)' }}
            />
            {outPath && (
              <path
                d={outPath}
                pathLength={1}
                className={cls}
                style={{
                  strokeDasharray: 1,
                  strokeDashoffset: visible ? 0 : 1,
                  transition: 'stroke-dashoffset .9s cubic-bezier(.6,0,.2,1) .7s'
                }}
              />
            )}
          </g>
        )
      })}
      {left.map((n, i) => node(n, 0, rowY(i, left.length, H), 'l'))}
      {right.map((n, i) => node(n, W - NODE_W, rowY(i, right.length, H), 'r'))}
      <g>
        <circle cx={CORE_X} cy={coreY} r={14} className="pulse-ring" />
        <circle cx={CORE_X} cy={coreY} r={14} fill="#C8F56A" style={{ filter: 'drop-shadow(0 0 18px rgba(200,245,106,.9))' }} />
        <text x={CORE_X} y={coreY + 46} textAnchor="middle" className="fill-muted font-mono text-[11px]">
          {coreLabel}
        </text>
      </g>
    </svg>
  )
}
