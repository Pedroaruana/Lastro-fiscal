import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './fixtures'

const PUBLIC = ['/', '/entrar', '/cadastro', '/legal', '/changelog', '/status']

for (const path of PUBLIC) {
  test(`${path} tem SEO e zero violações de acessibilidade`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => m.type() === 'error' && errors.push(m.text()))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForTimeout(2500)

    await expect(page).toHaveTitle(/Lastro/)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{40,}/)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', path === '/' ? /\/$/ : new RegExp(`${path}$`))

    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(a11y.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`)).toEqual([])
    expect(errors).toEqual([])
  })
}

test('benchmark ao vivo roda o motor num Web Worker', async ({ page }) => {
  const errors: string[] = []
  page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.goto('/')
  await page.getByText('medido agora, no seu navegador').scrollIntoViewIfNeeded()
  await expect(page.getByText(/^[\d,]+ ms$/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/conciliadas, \d+ divergentes, \d+ pendentes/)).toBeVisible()
  expect(errors).toEqual([])
})

test('área logada não é indexada', async ({ page }) => {
  await page.goto('/app')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
})

test('rota inexistente mostra a 404', async ({ page }) => {
  await page.goto('/trilha-que-nao-existe')
  await expect(page.getByRole('heading', { name: /na mata/ })).toBeVisible()
})
