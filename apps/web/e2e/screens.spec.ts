import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { totp } from '@lastro/engine'
import { expect, test } from './fixtures'

test.describe('empresas clientes', () => {
  test('valida CNPJ, bloqueia duplicata e cadastra', async ({ page }) => {
    await page.goto('/app/empresas')
    await page.getByLabel('Ingestão em tempo real').uncheck()
    await page.getByRole('button', { name: 'Adicionar empresa' }).click()

    const form = page.getByRole('form', { name: 'Nova empresa' })
    await form.getByLabel('Razão social').fill('Padaria Ipê Ltda')
    await form.getByLabel('CNPJ').fill('1122233300')
    await form.getByLabel('Responsável na empresa').fill('Clara Souza')
    await form.getByLabel('E-mail do responsável').fill('clara@padariaipe.com.br')
    await form.getByRole('button', { name: 'Cadastrar empresa' }).click()
    await expect(form.getByText('O CNPJ tem 14 números.')).toBeVisible()

    await form.getByLabel('CNPJ').fill('12345678000195')
    await form.getByRole('button', { name: 'Cadastrar empresa' }).click()
    await expect(form.getByText('Essa empresa já está cadastrada')).toBeVisible()

    await form.getByLabel('CNPJ').fill('11222333000181')
    await expect(form.getByLabel('CNPJ')).toHaveValue('11.222.333/0001-81')
    await form.getByRole('button', { name: 'Cadastrar empresa' }).click()

    await expect(page).toHaveURL(/\/app\/empresas\/c-/)
    await expect(page.getByRole('heading', { name: 'Padaria Ipê Ltda' })).toBeVisible()
    await expect(page.getByText('notas+padaria-ipe-ltda@entrada.lastro.app')).toBeVisible()
  })
})

test('detalhe do documento mostra dados, histórico e exporta XML válido', async ({ page }) => {
  await page.goto('/app/inbox')
  await page.getByLabel('Ingestão em tempo real').uncheck()
  const first = page.locator('tbody a').first()
  const label = (await first.innerText()).trim()
  await first.click()

  await expect(page).toHaveURL(/\/app\/documentos\//)
  await expect(page.getByRole('heading', { name: label })).toBeVisible()
  await expect(page.getByText('Dados extraídos')).toBeVisible()
  await expect(page.getByText('recebeu documento').first()).toBeVisible()

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar XML' }).click()])
  const xml = readFileSync((await download.path())!, 'utf8')
  expect(xml).toContain(`<nNF>${label.split(' ').pop()}</nNF>`)
  expect(xml).toContain('<infNFe')
})

test('2FA real: ativa com código TOTP, mostra recuperação e desativa com código de recuperação', async ({ page }) => {
  await page.goto('/app/conta')
  await page.getByRole('button', { name: 'Ativar verificação em duas etapas' }).click()
  await expect(page.getByAltText('QR code para configurar o aplicativo autenticador')).toBeVisible()

  const secret = (await page.getByTestId('totp-secret').getAttribute('data-secret'))!
  const input = page.getByLabel('3. Digite o código que o aplicativo mostra agora.')

  await input.fill('000000')
  await page.getByRole('button', { name: 'Verificar e ativar' }).click()
  const wrong = (await totp(secret)) === '000000'
  if (!wrong) await expect(page.getByText('Código incorreto')).toBeVisible()

  await input.fill(await totp(secret))
  await page.getByRole('button', { name: 'Verificar e ativar' }).click()
  await expect(page.getByText('ativa', { exact: true })).toBeVisible()

  const codes = page.getByRole('list', { name: 'Códigos de recuperação' }).locator('li')
  await expect(codes).toHaveCount(10)
  const recovery = (await codes.first().innerText()).trim()

  await page.getByRole('button', { name: 'Desativar' }).click()
  await page.getByLabel(/Para desativar/).fill('abcd-efgh')
  await page.getByRole('button', { name: 'Confirmar desativação' }).click()
  await expect(page.getByText('Código inválido')).toBeVisible()
  await page.getByLabel(/Para desativar/).fill(recovery)
  await page.getByRole('button', { name: 'Confirmar desativação' }).click()
  await expect(page.getByText('desativada', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Auditoria' }).click()
  await expect(page.getByText('ativou verificação em duas etapas', { exact: true })).toBeVisible()
  await expect(page.getByText('desativou verificação em duas etapas', { exact: true })).toBeVisible()
})

test('trocar senha valida e encerra as outras sessões', async ({ page }) => {
  await page.goto('/app/conta')
  await expect(page.getByRole('button', { name: 'Encerrar', exact: true })).toHaveCount(2)
  await page.getByLabel('Senha atual').fill('floresta-2026')
  await page.getByLabel('Nova senha', { exact: true }).fill('Raizes#Fundas-2027')
  await page.getByLabel('Confirmar nova senha').fill('Raizes#Fundas-2026')
  await page.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(page.getByText('As senhas não conferem')).toBeVisible()

  await page.getByLabel('Confirmar nova senha').fill('Raizes#Fundas-2027')
  await page.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(page.getByRole('status')).toContainText('Senha alterada')
  await expect(page.getByRole('button', { name: 'Encerrar', exact: true })).toHaveCount(0)
})

for (const path of ['/app/empresas', '/app/empresas/c1', '/app/conta', '/app/documentos/c1-4400']) {
  test(`${path} sem violações de acessibilidade`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(path)
    await page.getByLabel('Ingestão em tempo real').uncheck()
    await expect(page.locator('h1').first()).toBeVisible()
    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(a11y.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`)).toEqual([])
  })
}

test.describe('chat do agente', () => {
  test('usa a ferramenta escolhida pelo modelo, com os números do painel', async ({ page }) => {
    await page.route('**/api/route', route =>
      route.fulfill({ json: { call: { tool: 'list_by_status', status: 'divergente' }, model: 'modelo-e2e' } })
    )
    await page.goto('/app/agente')
    await page.getByPlaceholder(/Pergunte sobre/).fill('onde o banco não bateu?')
    await page.getByRole('button', { name: 'Enviar' }).click()
    await expect(page.getByText('ferramenta escolhida por: modelo-e2e')).toBeVisible()
    await expect(page.getByText(/documentos divergentes, com diferença total/)).toBeVisible()
  })

  test('continua respondendo quando o modelo está fora do ar', async ({ page }) => {
    await page.route('**/api/route', route => route.fulfill({ status: 503, json: { error: 'modelo indisponível' } }))
    await page.goto('/app/agente')
    await page.getByRole('button', { name: 'Quais notas estão divergentes?' }).click()
    await expect(page.getByText('ferramenta escolhida por: roteador local')).toBeVisible()
    await expect(page.getByText(/documentos divergentes, com diferença total/)).toBeVisible()
  })
})

test('o cadastro aceita qualquer CNPJ e salva o escritório na API', async ({ page }) => {
  let saved: unknown
  await page.route('**/v1/office', route => {
    saved = route.request().postDataJSON()
    return route.fulfill({ json: {} })
  })
  await page.goto('/onboarding')
  await page.getByLabel('Nome').fill('Contabilidade Nova')
  await page.getByLabel('CNPJ').fill('48431548041')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByText('esta etapa ainda não é salva')).toBeVisible()
  expect(saved).toEqual({ name: 'Contabilidade Nova', cnpj: '48.431.548/041' })
})
