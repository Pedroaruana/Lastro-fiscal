import { chromium } from '@playwright/test'
import { join } from 'node:path'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const pub = join(import.meta.dirname, '..', 'public')

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  await page.addInitScript(() =>
    localStorage.setItem('lastro.consent.v1', JSON.stringify({ necessary: true, analytics: false, marketing: false, at: 'og' }))
  )
  await page.goto(base)
  await page.addStyleTag({
    content:
      'section:first-of-type{min-height:0!important;height:630px!important;padding-bottom:70px!important} nav a, nav button, nav [href="/cadastro"]{display:none!important}'
  })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: join(pub, 'og.png'), clip: { x: 0, y: 0, width: 1200, height: 630 } })

  const icon = await browser.newPage({ viewport: { width: 180, height: 180 } })
  await icon.setContent(`<body style="margin:0"><img src="${base}/favicon.svg" width="180" height="180"></body>`)
  await icon.waitForTimeout(300)
  await icon.screenshot({ path: join(pub, 'apple-touch-icon.png') })
  console.log('og.png e apple-touch-icon.png gerados em public/')
} finally {
  await browser.close()
}
