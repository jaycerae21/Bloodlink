import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { attachConsoleErrorGuard, expectNoHorizontalOverflow, resetMockDb } from './helpers'

const SCREENSHOT_DIR =
  process.env.AUTH_SCREENSHOT_DIR || path.join(os.tmpdir(), 'bloodlink-auth-screenshots')
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })

test.beforeEach(async () => {
  await resetMockDb()
})

test.describe('AuthShell red panel swap transition verification', () => {
  test('toggles both directions keeping form left and panel right across desktop, tablet, and phone, handles rapid clicks, keyboard, back/forward, and CLS', async ({
    page,
  }) => {
    const errors = attachConsoleErrorGuard(page)

    // 1. Desktop (1280x800): Form always LEFT, Brand Panel always RIGHT
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/login')
    await page.waitForTimeout(450)

    await page.evaluate(() => {
      ;(window as unknown as { __authCls: number }).__authCls = 0
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const ls = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean }
          if (!ls.hadRecentInput && ls.value) {
            ;(window as unknown as { __authCls: number }).__authCls += ls.value
          }
        }
      })
      po.observe({ type: 'layout-shift', buffered: false })
    })

    const sectionStart = await page.locator('main section').boundingBox()
    const asideStart = await page.locator('[data-auth-brand-aside="true"]').boundingBox()
    expect(sectionStart!.x).toBeLessThan(asideStart!.x)

    // Logo baselines align across left form column and right brand panel
    const leftLogoBox = await page.locator('main section a[href="/"] img').first().boundingBox()
    const rightLogoBox = await page
      .locator('[data-auth-panel-layer="login"] a[href="/"] img')
      .boundingBox()
    expect(Math.abs(leftLogoBox!.y - rightLogoBox!.y)).toBeLessThanOrEqual(3)

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-desktop-start-login.png') })

    // Trigger forward swap (Log in -> Sign up) via segmented tab
    await page.getByRole('tab', { name: /Sign up as donor/i }).click()
    await expect(page.locator('main[data-auth-swap-phase="swapping"]')).toBeVisible()

    // Verify z-index stays beneath CenteredScreenLoader (25)
    const asideZ = await page
      .locator('aside.auth-brand-aside')
      .evaluate((el) => Number(getComputedStyle(el).zIndex))
    expect(asideZ).toBeLessThan(25)

    // Midpoint capture (~380ms)
    await page.waitForTimeout(360)
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-desktop-midpoint-forward.png') })

    // Wait for completion -> Form STILL on LEFT, Brand STILL on RIGHT
    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Create donor account' })).toBeVisible()
    await expect(page.locator('[data-auth-panel-layer="signup"]')).toHaveAttribute(
      'data-panel-active',
      'true',
    )
    expect(new URL(page.url()).pathname).toBe('/signup')

    const sectionAfter = await page.locator('main section').boundingBox()
    const asideAfter = await page.locator('[data-auth-brand-aside="true"]').boundingBox()
    expect(sectionAfter!.x).toBeLessThan(asideAfter!.x)
    await expectNoHorizontalOverflow(page, 'auth desktop signup')
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-desktop-end-signup.png') })

    // Reverse swap (Sign up -> Log in) via red panel footer button
    await page.getByRole('button', { name: /Already registered\? Log in/i }).click()
    await expect(page.locator('main[data-auth-swap-phase="swapping"]')).toBeVisible()
    await page.waitForTimeout(360)
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-desktop-midpoint-reverse.png') })

    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe('/login')
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-desktop-end-login.png') })

    const clsScore = await page.evaluate(
      () => (window as unknown as { __authCls: number }).__authCls,
    )
    expect(clsScore).toBeLessThan(0.01)

    // 2. Tablet (768x1024): split layout with compact artwork band, form left, panel right
    await page.setViewportSize({ width: 768, height: 1024 })
    const tabSection = await page.locator('main section').boundingBox()
    const tabAside = await page.locator('[data-auth-brand-aside="true"]').boundingBox()
    expect(tabSection!.x).toBeLessThan(tabAside!.x)

    await page.getByRole('tab', { name: /Sign up as donor/i }).click()
    await page.waitForTimeout(360)
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-tablet-midpoint.png') })
    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Create donor account' })).toBeVisible()
    await expectNoHorizontalOverflow(page, 'auth tablet signup')
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-tablet-end-signup.png') })

    // 3. Phone (375x812): brand panel hidden, ~300ms vertical form swap + rapid clicks + landscape
    await page.setViewportSize({ width: 375, height: 812 })
    await expect(page.locator('[data-auth-brand-aside="true"]')).toBeHidden()
    await page.getByRole('tab', { name: /Log in/i }).click()
    await page.waitForTimeout(140)
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-phone-midpoint.png') })
    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'after-phone-end-login.png') })

    // Rapid clicks settle cleanly on final requested mode
    await page.getByRole('tab', { name: /Sign up as donor/i }).click()
    await page.waitForTimeout(90)
    await page.getByRole('tab', { name: /Log in/i }).click()
    await page.waitForTimeout(90)
    await page.getByRole('tab', { name: /Sign up as donor/i }).click()
    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible({ timeout: 6000 })
    await expect(page.getByRole('heading', { name: 'Create donor account' })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe('/signup')

    // Landscape phone (667x375): brand panel hidden, no overflow, submit button reachable
    await page.setViewportSize({ width: 667, height: 375 })
    await expect(page.locator('[data-auth-brand-aside="true"]')).toBeHidden()
    await expectNoHorizontalOverflow(page, 'auth landscape 667x375')
    const signupBtn = page.getByRole('button', { name: 'Sign up as a donor' })
    await signupBtn.scrollIntoViewIfNeeded()
    await expect(signupBtn).toBeVisible()

    // 4. Refresh on /signup, back/forward navigation, and keyboard navigation (ArrowLeft + Enter)
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Create donor account' })).toBeVisible()
    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible()

    await page.goto('/login')
    await page.goto('/signup')
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible()
    await page.goForward()
    await expect(page.getByRole('heading', { name: 'Create donor account' })).toBeVisible()

    const signupTab = page.getByRole('tab', { name: /Sign up as donor/i })
    await signupTab.focus()
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible()
    expect(new URL(page.url()).pathname).toBe('/login')

    // Form footer switch button via Tab/Enter
    const formFooterSwitch = page.getByRole('button', {
      name: /Don’t have an account\? Sign up/i,
    })
    await formFooterSwitch.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Create donor account' })).toBeVisible()

    expect(errors).toEqual([])
  })

  test('respects prefers-reduced-motion and preserves real login & signup submissions', async ({
    page,
  }) => {
    const errors = attachConsoleErrorGuard(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })

    await page.goto('/login')
    await page.getByRole('tab', { name: /Sign up as donor/i }).click()
    await expect(page.locator('main[data-auth-swap-phase="idle"]')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Create donor account' })).toBeVisible()
    await expect(page.locator('[data-auth-panel-layer="signup"]')).toHaveAttribute(
      'data-panel-active',
      'true',
    )

    // Signup still submits through server action
    await page.fill('#auth-panel-signup input[name="full_name"]', 'Panel Swap Donor')
    await page.fill('#auth-panel-signup input[name="contact_number"]', '09171234599')
    await page.selectOption('#auth-panel-signup select[name="barangay"]', 'Tankulan')
    await page.fill('#auth-panel-signup input[name="email"]', 'panelswap@test.local')
    await page.fill('#auth-panel-signup input[name="password"]', 'secret1234')
    await page.getByRole('button', { name: 'Sign up as a donor' }).click()
    await page.waitForURL(/\/onboarding$/)

    await page.context().clearCookies()

    // Login still submits through server action
    await page.goto('/login')
    await page.fill('#auth-panel-login input[name="email"]', 'approved@test.local')
    await page.fill('#auth-panel-login input[name="password"]', 'Password123!')
    await page.getByRole('button', { name: 'Log in' }).click()
    await page.waitForURL(/\/dashboard/)

    expect(errors).toEqual([])
  })
})
