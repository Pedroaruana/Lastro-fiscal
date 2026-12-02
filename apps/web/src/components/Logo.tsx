import { Link } from 'react-router'

export const LogoMark = ({ className = 'size-6' }: { className?: string }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <g transform="rotate(-28 16 16)">
      <path d="M16 2.5C9.2 7.4 6.6 13.6 7.6 19.8 8.4 24.6 12 28 16 29.5c4-1.5 7.6-4.9 8.4-9.7C25.4 13.6 22.8 7.4 16 2.5Z" fill="#C8F56A" />
      <path d="M16 6v24" stroke="#0B1A08" strokeWidth="1.3" strokeLinecap="round" />
      <path
        d="M16 12.5 11.6 9.6M16 17.5l-5.6-3.6M16 22.5l-5-3.2M16 12.5l4.4-2.9M16 17.5l5.6-3.6M16 22.5l5-3.2"
        stroke="#0B1A08"
        strokeWidth="1"
        strokeLinecap="round"
        opacity=".7"
      />
    </g>
  </svg>
)

export const Logo = ({ to = '/', size = 'text-3xl' }: { to?: string; size?: string }) => (
  <Link to={to} className={`group flex items-center gap-2 font-serif ${size} text-ink`} aria-label="Lastro, página inicial">
    <LogoMark className="size-[0.95em] transition-transform duration-500 group-hover:-rotate-12" />
    Lastro
  </Link>
)
