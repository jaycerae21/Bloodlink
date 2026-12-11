import { expect, test } from '@playwright/test'
import {
  attachConsoleErrorGuard,
  expectNoHorizontalOverflow,
  loginAsAdmin,
  loginAsDonor,
  resetMockDb,
} from './helpers'

const VIEWPORT_WIDTHS = [320, 375, 768, 1024, 1280, 1920, 2560]

test.beforeEach(async () => {
  await resetMockDb()
})

test.describe('Phase 4: Responsive matrix, sidebar states, and reduced-motion', () => {
  test('donor dashboard and admin routes have zero horizontal overflow across 320px-2560px', async ({
    page,
  }) => {
    const errors = attachConsoleErrorGuard(page)

    await loginAsDonor(page, 'approved@test.local')
    await page.waitForURL(/\/dashboard/)

    for (const width of VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: 800 })
      await expectNoHorizontalOverflow(page, `/dashboard @ ${width}px`)
    }

    await page.context().clearCookies()
    await loginAsAdmin(page)

    for (const adminRoute of ['/admin', '/admin/donors', '/admin/requests', '/admin/reports', '/admin/map']) {
      await page.goto(adminRoute)
      for (const width of VIEWPORT_WIDTHS) {
        await page.setViewportSize({ width, height: 800 })
        await expectNoHorizontalOverflow(page, `${adminRoute} @ ${width}px`)
      }
    }

    expect(errors).toEqual([])
  })

  test('sidebar collapsed, desktop hover-expanded, mobile drawer, and prefers-reduced-motion behave cleanly', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const errors = attachConsoleErrorGuard(page)

    await loginAsAdmin(page)
    await page.setViewportSize({ width: 1280, height: 800 })

    // Collapsed rail (~64px) expands cleanly on hover (~240px) without causing horizontal overflow
    const sidebar = page.locator('aside').first()
    const collapsedBox = await sidebar.boundingBox()
    expect(collapsedBox).not.toBeNull()
    expect(collapsedBox!.width).toBeLessThanOrEqual(80)

    await sidebar.hover()
    await page.waitForTimeout(260)
    const expandedBox = await sidebar.boundingBox()
    expect(expandedBox!.width).toBeGreaterThan(collapsedBox!.width)
    await expectNoHorizontalOverflow(page, 'admin sidebar expanded')

    // Mobile drawer opens cleanly at 375px and closes via Escape
    await page.setViewportSize({ width: 375, height: 812 })
    await page.getByRole('button', { name: /Open navigation menu/i }).click()
    await expect(page.locator('#mobile-nav-drawer')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#mobile-nav-drawer')).toBeHidden()

    expect(errors).toEqual([])
  })
})
