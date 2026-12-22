import { expect, test } from '@playwright/test'

// Версия приложения живёт в трёх местах и они должны совпадать: config/__init__.py
// (её отдаёт /healthz/), аргумент сборки образа APP_VERSION (её показывает подвал)
// и тег Git. На стенде проверяем два из них: сборка фронтенда не должна «отстать»
// от бэкенда. При разработке Vite подставляет в подвал dev, поэтому тест пропускается.
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173'

test('подвал показывает версию, которую отдаёт /healthz/', async ({ page }) => {
  test.skip(!baseURL.startsWith('https'), 'номер версии «вшивается» только в сборку образа стенда')

  const health = await page.request.get('/healthz/')
  expect(health.ok()).toBeTruthy()
  const { version } = (await health.json()) as { version: string }

  await page.goto('/')
  await expect(page.locator('.footer')).toHaveText(`Версия ${version}`)
})
