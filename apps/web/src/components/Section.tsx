import type { ReactNode } from 'react'

type Props = {
  n?: number
  id?: string
  eyebrow: string
  title: ReactNode
  sub?: ReactNode
  children?: ReactNode
  className?: string
}

export const Section = ({ n, id, eyebrow, title, sub, children, className = 'bg-bg/95' }: Props) => (
  <section id={id} className={`relative z-10 py-[12vh] ${className}`}>
    <div className="mx-auto max-w-[1180px] px-5 md:px-10">
      <p className="eyebrow reveal">
        {n !== undefined && <span className="mr-3 text-muted">{String(n).padStart(2, '0')}</span>}
        {eyebrow}
      </p>
      <h2 className="h-display reveal mt-3.5 mb-4.5 max-w-[860px] text-[clamp(40px,5.5vw,76px)]">{title}</h2>
      {sub && <p className="reveal max-w-[580px] text-lg leading-relaxed text-muted">{sub}</p>}
      {children}
    </div>
  </section>
)
