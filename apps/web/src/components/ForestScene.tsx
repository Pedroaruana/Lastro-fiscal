import { useEffect, useRef } from 'react'

type LayerDef = {
  depth: number
  top: string
  bottom: string
  count: number
  hMin: number
  hMax: number
  base: number
  gap: number
  fog: number
}
type Layer = LayerDef & { img: HTMLCanvasElement }
type Fog = { img: HTMLCanvasElement; w: number; h: number }

const PAD = 24
const LAYER_H = 1.5
const FOG_SCALE = 0.25
const FRAME_MS = 1000 / 30

const LAYERS: LayerDef[] = [
  { depth: 0.06, top: '#5C735F', bottom: '#4A6150', count: 70, hMin: 0.1, hMax: 0.17, base: 0.62, gap: 0, fog: 0.1 },
  { depth: 0.14, top: '#435B49', bottom: '#33493A', count: 52, hMin: 0.15, hMax: 0.25, base: 0.68, gap: 0.04, fog: 0.09 },
  { depth: 0.28, top: '#2A4132', bottom: '#1D3125', count: 34, hMin: 0.24, hMax: 0.4, base: 0.77, gap: 0.1, fog: 0.08 },
  { depth: 0.5, top: '#152619', bottom: '#0E1B12', count: 20, hMin: 0.38, hMax: 0.6, base: 0.88, gap: 0.17, fog: 0.07 },
  { depth: 0.8, top: '#09140D', bottom: '#060E09', count: 12, hMin: 0.6, hMax: 0.9, base: 0.99, gap: 0.24, fog: 0 },
  { depth: 1.15, top: '#040A06', bottom: '#030704', count: 6, hMin: 0.95, hMax: 1.3, base: 1.1, gap: 0.31, fog: 0 }
]

const SKY_STOPS = [0, 0.35, 0.58, 0.7, 1]
const SKY_NIGHT = ['#0A1711', '#1E3427', '#5E7766', '#7C9183', '#0A1610']
const SKY_DAWN = ['#1A2531', '#4E4A5C', '#C08A6A', '#E8B98A', '#0E0B08']
const RIDGE_NIGHT = ['#6B8371', '#576F5D']
const RIDGE_DAWN = ['#7A6670', '#5E5260']

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1)
const hex = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => {
  if (t <= 0) return a
  const ca = hex(a)
  const cb = hex(b)
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i]! - v) * t)).join(',')})`
}

const seeded = (seed: number) => {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const spruce = (p: Path2D, rnd: () => number, x: number, base: number, h: number, w: number) => {
  const top = base - h
  const crown = h * 0.9
  const tiers = 16 + Math.floor(rnd() * 8)
  const step = crown / tiers
  const trunk = Math.max(w * 0.035, 1.2)

  const side = (sign: 1 | -1) => {
    const pts: [number, number][] = []
    for (let k = 1; k <= tiers; k++) {
      const t = k / tiers
      const y = top + crown * t
      const half = w * (0.04 + 0.96 * Math.pow(t, 0.92)) * (0.82 + rnd() * 0.36)
      const inner = half * (0.28 + rnd() * 0.22)
      const droop = step * (0.5 + rnd() * 0.9) * (0.4 + t)
      const needles = 3 + Math.floor(rnd() * 3)
      pts.push([x + sign * inner, y - step * 0.55])
      for (let j = 1; j <= needles; j++) {
        const f = j / (needles + 1)
        const px = x + sign * (inner + (half - inner) * f)
        const py = y - step * 0.55 + droop * f * f + (j % 2 ? -1 : 1) * step * 0.18 * rnd()
        pts.push([px, py])
      }
      pts.push([x + sign * half, y + droop])
      pts.push([x + sign * (half * 0.82), y + droop * 0.72])
      pts.push([x + sign * inner * 0.9, y + droop * 0.35])
    }
    return pts
  }

  const right = side(1)
  const left = side(-1)
  p.moveTo(x, top - step * 0.6)
  right.forEach(([px, py]) => p.lineTo(px, py))
  p.lineTo(x + trunk, base - h * 0.04)
  p.lineTo(x + trunk * 1.3, base + 60)
  p.lineTo(x - trunk * 1.3, base + 60)
  p.lineTo(x - trunk, base - h * 0.04)
  for (let i = left.length - 1; i >= 0; i--) p.lineTo(left[i]![0], left[i]![1])
  p.closePath()
}

const ridge = (W: number, H: number, base: number, amp: number, seed: number) => {
  const rnd = seeded(seed)
  const p = new Path2D()
  const phase = [rnd() * 6, rnd() * 6, rnd() * 6]
  p.moveTo(-50, H)
  for (let x = -50; x <= W + 50; x += 8) {
    const n = x / W
    const y =
      H * base -
      amp * H * (0.55 * Math.sin(n * 3.1 + phase[0]!) + 0.3 * Math.sin(n * 7.3 + phase[1]!) + 0.15 * Math.sin(n * 17 + phase[2]!)) -
      rnd() * 2
    p.lineTo(x, y)
  }
  p.lineTo(W + 50, H)
  p.closePath()
  return p
}

const fogBand = (w: number, h: number, seed: number, alpha: number): Fog => {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w * FOG_SCALE)
  c.height = Math.ceil(h * FOG_SCALE)
  const g = c.getContext('2d')
  if (!g) return { img: c, w, h }
  g.scale(FOG_SCALE, FOG_SCALE)
  const rnd = seeded(seed)
  for (let i = 0; i < 80; i++) {
    const x = rnd() * w
    const y = h * (0.35 + rnd() * 0.4)
    const rx = h * (0.3 + rnd() * 0.5)
    for (const ox of [-w, 0, w]) {
      const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, rx)
      gr.addColorStop(0, `rgba(196,210,190,${alpha})`)
      gr.addColorStop(1, 'rgba(196,210,190,0)')
      g.fillStyle = gr
      g.save()
      g.translate(x + ox, y)
      g.scale(1, 0.45)
      g.translate(-(x + ox), -y)
      g.fillRect(x + ox - rx, y - rx, rx * 2, rx * 2)
      g.restore()
    }
  }
  return { img: c, w, h }
}

const layerBitmap = (d: LayerDef, path: Path2D, W: number, H: number, dpr: number) => {
  const c = document.createElement('canvas')
  c.width = Math.ceil((W + PAD * 2) * dpr)
  c.height = Math.ceil(H * LAYER_H * dpr)
  const g = c.getContext('2d')
  if (!g) return c
  g.scale(dpr, dpr)
  g.translate(PAD, 0)
  const grad = g.createLinearGradient(0, H * (d.base - d.hMax), 0, H * d.base)
  grad.addColorStop(0, d.top)
  grad.addColorStop(1, d.bottom)
  g.fillStyle = grad
  g.fill(path)
  return c
}

export const ForestScene = ({ dawnAtEnd = false }: { dawnAtEnd?: boolean }) => {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0
    let H = 0
    let t = 0
    let scrollY = window.scrollY
    let raf = 0
    let last = 0
    let layers: Layer[] = []
    let fogs: Fog[] = []
    let ridges: Path2D[] = []

    let generation = 0
    const idle = (fn: () => void) => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 120 })
      else setTimeout(fn, 16)
    }

    const build = (dpr: number) => {
      const gen = ++generation
      const rnd = seeded(11)
      layers = []
      fogs = []
      ridges = [ridge(W, H, 0.56, 0.07, 3), ridge(W, H, 0.6, 0.05, 9)]
      const steps = LAYERS.map((d, i) => () => {
        const p = new Path2D()
        const xs: number[] = []
        for (let k = 0; k < d.count; k++) {
          let fx = rnd() * 1.3 - 0.15
          if (d.gap && Math.abs(fx - 0.5) < d.gap) fx = fx < 0.5 ? fx - d.gap : fx + d.gap
          xs.push(fx)
        }
        xs.sort((a, b) => Math.abs(b - 0.5) - Math.abs(a - 0.5))
        xs.forEach(fx => {
          const h = H * (d.hMin + rnd() * (d.hMax - d.hMin))
          spruce(p, rnd, fx * W, H * d.base + rnd() * H * 0.025, h, h * (0.2 + rnd() * 0.08))
        })
        layers[i] = { ...d, img: layerBitmap(d, p, W, H, dpr) }
        fogs[i] = fogBand(Math.ceil(W * 1.5), Math.ceil(H * 0.5), 97 + i * 31, d.fog || 0.06)
      })
      const run = () => {
        if (gen !== generation) return
        steps.shift()?.()
        paint()
        if (steps.length) idle(run)
        else if (!reduced && !raf) raf = requestAnimationFrame(loop)
      }
      idle(run)
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = window.innerWidth
      H = window.innerHeight
      cv.width = W * dpr
      cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      build(dpr)
    }

    const drawFog = (i: number, y: number, speed: number) => {
      const fog = fogs[i]
      if (!fog) return
      const x = -((t * speed) % fog.w)
      ctx.drawImage(fog.img, x, y, fog.w, fog.h)
      ctx.drawImage(fog.img, x + fog.w, y, fog.w, fog.h)
    }

    const paint = () => {
      const maxScroll = Math.max(document.documentElement.scrollHeight - H, 0)
      const dawn = dawnAtEnd && maxScroll > H * 2 ? clamp01((scrollY - (maxScroll - H * 1.4)) / (H * 1.2)) : 0
      const heroScroll = Math.min(scrollY, H) * (1 - dawn)

      const sky = ctx.createLinearGradient(0, 0, 0, H)
      SKY_STOPS.forEach((s, i) => sky.addColorStop(s, mix(SKY_NIGHT[i]!, SKY_DAWN[i]!, dawn)))
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, W, H)

      ridges.forEach((r, i) => {
        ctx.save()
        ctx.translate(0, -heroScroll * (0.02 + i * 0.02))
        ctx.fillStyle = mix(RIDGE_NIGHT[i]!, RIDGE_DAWN[i]!, dawn)
        ctx.fill(r)
        ctx.restore()
      })

      layers.forEach((l, i) => {
        if (!l) return
        const sway = Math.sin(t * 0.07 + i * 1.3) * 10 * l.depth
        const lift = -heroScroll * l.depth * 0.35
        ctx.drawImage(l.img, sway - PAD, lift, W + PAD * 2, H * LAYER_H)
        drawFog(i, H * (l.base - 0.33) + lift, 5 + i * 6)
      })

      const ground = ctx.createLinearGradient(0, H * 0.82, 0, H)
      ground.addColorStop(0, 'rgba(4,10,7,0)')
      ground.addColorStop(1, 'rgba(4,10,7,.75)')
      ctx.fillStyle = ground
      ctx.fillRect(0, 0, W, H)
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < FRAME_MS) return
      t += Math.min(now - (last || now), 100) / 1000
      last = now
      paint()
    }

    const onScroll = () => {
      scrollY = window.scrollY
      if (reduced) paint()
    }
    const onResize = () => {
      resize()
      paint()
    }

    resize()
    paint()
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      generation++
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll)
    }
  }, [dawnAtEnd])

  return (
    <>
      <canvas ref={ref} aria-hidden="true" className="fixed inset-0 z-0 h-full w-full" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{ background: 'radial-gradient(120% 90% at 50% 40%, transparent 55%, rgba(2,6,4,.8))' }}
      />
    </>
  )
}
