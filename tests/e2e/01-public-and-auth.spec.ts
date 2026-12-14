import { expect, test } from '@playwright/test'
import {
  attachConsoleErrorGuard,
  expectNoA11yViolations,
  expectNoHorizontalOverflow,
  loginAsAdmin,
  loginAsDonor,
  resetMockDb,
} from './helpers'

test.beforeEach(async () => {
  await resetMockDb()
})

test.describe('Phase 1: Public routes, redirects, and accessibility @a11y', () => {
  test('landing page shows all 3 Manolo Fortich venues, no /admin link, and passes a11y', async ({
    page,
  }) => {
    const errors = attachConsoleErrorGuard(page)
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('MHO (Municipal Health Office)').first()).toBeVisible()
    await expect(page.getByText(/Barangay Tankulan Covered Court —/i)).toBeVisible()
    await expect(page.getByText('Northern Bukidnon State College (NBSC)')).toBeVisible()
    await expect(page.getByText(/not an emergency service/i).first()).toBeVisible()

    // Admin login must never be linked publicly on landing page
    await expect(page.locator('a[href*="/admin"]')).toHaveCount(0)

    await expectNoHorizontalOverflow(page, '/ desktop')
    await expectNoA11yViolations(page, '/')

    for (const width of [320, 375, 768, 1280, 1920, 2560]) {
      await page.setViewportSize({ width, height: 800 })
      await expectNoHorizontalOverflow(page, `/ @ ${width}px`)
    }

    expect(errors).toEqual([])
  })

  test('privacy, terms, login, signup, hidden admin login, and 404 render cleanly @a11y', async ({
    page,
  }) => {
    const errors = attachConsoleErrorGuard(page)

    for (const route of ['/privacy', '/terms', '/login', '/signup', '/admin/login']) {
      await page.goto(route)
      await expect(page.locator('h1, h2').first()).toBeVisible()
      await expectNoHorizontalOverflow(page, route)
      await expectNoA11yViolations(page, route)
    }

    expect(errors).toEqual([])

    // 404 page renders branded NotFound UI
    await page.goto('/non-existent-route-xyz')
    await expect(page.getByText('Page not found')).toBeVisible()

    // Unauthenticated protected routes redirect away from private screens
    for (const privRoute of [
      '/dashboard',
      '/onboarding',
      '/onboarding?step=2',
      '/admin',
      '/admin/donors',
      '/admin/requests',
      '/admin/reports',
      '/admin/sms',
      '/admin/map',
    ]) {
      await page.goto(privRoute)
      expect(new URL(page.url()).pathname).toMatch(/^\/(?:admin\/)?login$/)
    }
  })

  test('logged-in redirects from / and /login enforce onboarding and role routing order', async ({
    page,
  }) => {
    // 1. Unconsented donor -> /onboarding
    await loginAsDonor(page, 'unconsented@test.local')
    await page.waitForURL(/\/onboarding$/)
    await expect(page.getByText('1 of 2 · Profile & consent')).toBeVisible()
    await page.goto('/')
    await page.waitForURL(/\/onboarding$/)

    await page.context().clearCookies()

    // 2. Consented donor without card -> /onboarding?step=2
    await loginAsDonor(page, 'nocard@test.local')
    await page.waitForURL(/\/onboarding\?step=2/)
    await page.goto('/')
    await page.waitForURL(/\/onboarding\?step=2/)
    await page.goto('/login')
    await page.waitForURL(/\/onboarding\?step=2/)

    await page.context().clearCookies()

    // 3. Approved donor -> /dashboard
    await loginAsDonor(page, 'approved@test.local')
    await page.waitForURL(/\/dashboard/)
    await page.goto('/')
    await page.waitForURL(/\/dashboard/)
    await page.goto('/login')
    await page.waitForURL(/\/dashboard/)

    await page.context().clearCookies()

    // 4. Admin -> /admin
    await loginAsAdmin(page)
    await expect(page.getByRole('heading', { name: 'Operations dashboard' })).toBeVisible()
    await page.goto('/')
    await page.waitForURL(/\/admin/)
  })
})
