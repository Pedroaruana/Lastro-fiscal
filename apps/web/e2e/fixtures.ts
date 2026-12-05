import { test as base, expect } from '@playwright/test'

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      localStorage.setItem('lastro.consent.v1', JSON.stringify({ necessary: true, analytics: false, marketing: false, at: '2026-11-30' }))
    })
    await use(page)
  }
})

export { expect }
