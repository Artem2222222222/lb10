import { expect, test, type Page } from '@playwright/test'

// Строгая CSP стенда запрещает eval и new Function. Zod 4 без настройки jitless
// проверяет, можно ли компилировать схемы через new Function: браузер фиксирует
// нарушение политики script-src и пишет ошибку в консоль у каждого посетителя
// страниц с формами. Тест стережёт, что нарушений нет (часть 6 лабораторной №10).
//
// Нарушение ловим событием securitypolicyviolation, а не текстом консоли:
// Chrome отдаёт сообщение двумя частями, и до Playwright доходит только вторая.
// Список переживает переходы между страницами в sessionStorage.
//
// В tsconfig.node.json у e2e нет библиотеки DOM, поэтому объекты браузера
// описаны здесь минимально и без обращения к глобальным типам DOM.
type Violation = {
  violatedDirective: string
  blockedURI: string
  sourceFile: string
  lineNumber: number
}

type BrowserScope = {
  document: { addEventListener: (type: string, handler: (event: unknown) => void) => void }
  sessionStorage: { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void }
}

async function catchViolations(page: Page) {
  await page.addInitScript(() => {
    const scope = globalThis as unknown as BrowserScope
    scope.document.addEventListener('securitypolicyviolation', (event) => {
      const violation = event as Violation
      const key = 'csp-violations'
      const list: string[] = JSON.parse(scope.sessionStorage.getItem(key) ?? '[]')
      list.push(
        `${violation.violatedDirective} ${violation.blockedURI} ${violation.sourceFile}:${violation.lineNumber}`,
      )
      scope.sessionStorage.setItem(key, JSON.stringify(list))
    })
  })
}

test('на страницах с формами нет нарушений CSP', async ({ page }) => {
  await catchViolations(page)

  // Вход и регистрация — страницы, которые тянут zod и react-hook-form:
  // именно здесь проявлялась попытка new Function.
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible()
  await page.getByLabel('Имя пользователя').fill('nobody')
  await page.getByLabel('Пароль').fill('wrong-password')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByRole('alert')).toBeVisible()

  await page.goto('/register')
  await expect(page.getByRole('heading', { name: 'Регистрация' })).toBeVisible()

  // Карточка товара отдаёт ту же сборку, что и каталог: нарушений не должно быть и там.
  await page.goto('/products/bk-001')
  await expect(page.getByRole('heading', { name: /^Отзывы/ })).toBeVisible()

  const violations: string[] = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('csp-violations') ?? '[]'),
  )
  expect(violations, `нарушения CSP: ${violations.join('; ')}`).toEqual([])
})
