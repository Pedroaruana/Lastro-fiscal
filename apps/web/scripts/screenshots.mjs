import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173'
const out = join(import.meta.dirname, '..', '..', '..', 'docs', 'screenshots')
mkdirSync(out, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.addInitScript(() =>
  localStorage.setItem('lastro.consent.v1', JSON.stringify({ necessary: true, analytics: false, marketing: false, at: 'screenshots' }))
)
const shot = name => page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 82 })
const stopLive = () => page.getByLabel('Ingestão em tempo real').uncheck()

try {
  await page.goto(base)
  await page.waitForTimeout(3500)
  await shot('01-landing')

  await page.goto(`${base}/#demo`)
  await page.getByRole('button', { name: 'Usar arquivos de exemplo' }).click()
  await page.waitForTimeout(5000)
  await page.locator('#demo').getByText('conciliados', { exact: true }).scrollIntoViewIfNeeded()
  await page.mouse.wheel(0, 120)
  await page.waitForTimeout(800)
  await shot('02-demo')

  await page.locator('footer').scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollTo(0, document.querySelector('footer').offsetTop - window.innerHeight))
  await page.waitForTimeout(4000)
  await shot('03-amanhecer-benchmark')

  await page.goto(`${base}/entrar`)
  await page.waitForTimeout(2500)
  await shot('04-login')

  await page.goto(`${base}/app`)
  await stopLive()
  await page.waitForTimeout(1500)
  await shot('05-painel')

  await page.goto(`${base}/app/conciliacao`)
  await stopLive()
  await page.waitForTimeout(2500)
  await shot('06-conciliacao')

  await page.goto(`${base}/app/empresas/c1`)
  await stopLive()
  await page.waitForTimeout(1200)
  await shot('07-empresa')

  await page.goto(`${base}/app/conta`)
  await stopLive()
  await page.getByRole('button', { name: 'Ativar verificação em duas etapas' }).click()
  await page.waitForTimeout(1000)
  await shot('08-conta-2fa')

  console.log(`prints salvos em ${out}`)
} finally {
  await browser.close()
}
