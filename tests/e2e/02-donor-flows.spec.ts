import { expect, test } from '@playwright/test'
import {
  attachConsoleErrorGuard,
  expectNoA11yViolations,
  expectNoHorizontalOverflow,
  loginAsDonor,
  makeValidPngBuffer,
  resetMockDb,
} from './helpers'

test.beforeEach(async () => {
  await resetMockDb()
})

test.describe('Phase 1: Donor lifecycle, verification states, and dashboard flows @a11y', () => {
  test('new donor signup -> Step 1 consent -> Step 2 validation & valid upload -> Limited Mode dashboard', async ({
    page,
  }) => {
    const errors = attachConsoleErrorGuard(page)

    await page.goto('/signup')
    await page.fill('#auth-panel-signup input[name="full_name"]', 'Lia Baguio')
    await page.fill('#auth-panel-signup input[name="email"]', 'lia@test.local')
    await page.fill('#auth-panel-signup input[name="contact_number"]', '09175551234')
    await page.selectOption('#auth-panel-signup select[name="barangay"]', 'Tankulan')
    await page.fill('#auth-panel-signup input[name="password"]', 'Secret123!')
    await page.locator('#auth-panel-signup button[type="submit"]').click()

    await page.waitForURL(/\/onboarding/)
    await expect(page.getByText('1 of 2 · Profile & consent')).toBeVisible()

    // Complete Step 1 profile & RA 10173 consent
    await page.fill('input[name="previous_donation_count"]', '2')
    await page.selectOption('select[name="medical_condition_status"]', 'no')
    await page.check('input[name="consent"]')
    await page.getByRole('button', { name: /Continue to donor card verification/i }).click()

    await page.waitForURL(/\/onboarding\?step=2/)
    await expect(page.getByText('Step 2 of 2', { exact: true })).toBeVisible()

    // Typing /dashboard directly must NOT skip Step 2
    await page.goto('/dashboard')
    await page.waitForURL(/\/onboarding\?step=2/)

    // Try uploading oversized (>5MB) file cleanly via POST /dashboard/donor-card or UI
    const spoofedRes = await page.request.post('/dashboard/donor-card', {
      multipart: {
        card_image: {
          name: 'fake.png',
          mimeType: 'image/png',
          buffer: Buffer.from('%PDF-1.7 spoofed pdf bytes padding'),
        },
      },
    })
    expect(spoofedRes.status()).toBe(400)
    const spoofedJson = await spoofedRes.json()
    expect(spoofedJson.error).toMatch(/JPEG, PNG, or WebP/i)

    const oversizedRes = await page.request.post('/dashboard/donor-card', {
      multipart: {
        card_image: {
          name: 'huge.png',
          mimeType: 'image/png',
          buffer: Buffer.alloc(5 * 1024 * 1024 + 512, 0),
        },
      },
    })
    expect(oversizedRes.status()).toBe(400)
    const oversizedJson = await oversizedRes.json()
    expect(oversizedJson.error).toMatch(/5 MB/i)

    // Upload valid PNG via UI file input on Step 2
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: 'donor-card.png',
        mimeType: 'image/png',
        buffer: makeValidPngBuffer(),
      })
    await page.fill('input[name="card_number"]', 'PRC-NEW-777')
    await page.getByRole('button', { name: /Submit card & continue/i }).click()

    await page.waitForURL(/\/dashboard/)
    await expect(
      page.getByText(/Verification pending: an administrator is reviewing your donor card/i),
    ).toBeVisible()

    // Request Blood tab has NO card uploader and submit button is disabled
    await page.goto('/dashboard?tab=request')
    await expect(page.locator('input[type="file"]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Submit blood request/i })).toBeDisabled()

    expect(errors).toEqual([])
  })

  test('approved donor can submit request, update schedule & SMS, view 3 venues on map, replace/remove card, and logout @a11y', async ({
    page,
  }) => {
    const errors = attachConsoleErrorGuard(page)
    await loginAsDonor(page, 'approved@test.local')
    await page.waitForURL(/\/dashboard/)

    await expectNoA11yViolations(page, '/dashboard overview')
    await expectNoHorizontalOverflow(page, '/dashboard overview')

    // Mobile drawer check at 375px
    await page.setViewportSize({ width: 375, height: 812 })
    await page.getByRole('button', { name: /Open navigation menu/i }).click()
    await expect(page.locator('#mobile-nav-drawer')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 1280, height: 800 })

    // 1. Submit blood request cleanly
    await page.goto('/dashboard?tab=request')
    await page.fill('input[name="patient_name"]', 'Lola Rosa')
    await page.selectOption('select[name="blood_type"]', 'O+')
    await page.fill('input[name="units_needed"]', '2')
    await page.selectOption('select[name="urgency"]', 'urgent')
    await page.selectOption('select[name="hospital"]', 'Phillips Memorial Hospital')
    await page.getByRole('button', { name: /Submit blood request/i }).click()

    await page.waitForURL(/\/dashboard\?request=success/)
    await expect(page.getByText('Lola Rosa')).toBeVisible()

    // 2. Availability quick preset + select persistence
    await page.goto('/dashboard?tab=availability')
    await page.getByRole('button', { name: 'Weekdays' }).click()
    await page.getByRole('button', { name: /Update availability/i }).click()
    await page.waitForURL(/profile=updated/)
    await expect(page.getByText('Weekdays', { exact: true }).first()).toBeVisible()

    // 3. Venue Map (3 exact sites)
    await page.goto('/dashboard?tab=map')
    await expect(page.getByText('MHO (Municipal Health Office)')).toBeVisible()
    await expect(page.getByText('Barangay Tankulan Covered Court')).toBeVisible()
    await expect(page.getByText('Northern Bukidnon State College (NBSC)')).toBeVisible()

    // 4. Profile SMS opt-out + Replace card resets to pending
    await page.goto('/dashboard?tab=profile')
    await page.getByRole('button', { name: /Opt out of SMS notifications/i }).click()
    await page.waitForURL(/profile=updated/)
    await expect(page.getByRole('button', { name: /Re-enable SMS notifications/i })).toBeVisible()

    await page.getByRole('button', { name: /Replace card/i }).click()
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: 'replacement.png',
        mimeType: 'image/png',
        buffer: makeValidPngBuffer(),
      })
    await page.getByRole('button', { name: /Save replacement card/i }).click()
    await expect(page.getByText(/Verification pending: an administrator is reviewing/i)).toBeVisible()

    // Replacing card moved donor back to pending -> Request Blood now disabled
    await page.goto('/dashboard?tab=request')
    await expect(page.getByRole('button', { name: /Submit blood request/i })).toBeDisabled()

    // 5. Remove card -> confirm dialog -> returns to Step 2
    await page.goto('/dashboard?tab=profile')
    await page.getByRole('button', { name: /Remove card/i }).click()
    await page.getByRole('button', { name: /Confirm remove/i }).click()
    await page.waitForURL(/\/onboarding\?step=2&card=removed/)

    // 6. Logout via expanded desktop sidebar
    await page.goto('/onboarding?step=2')
    await page.context().clearCookies()
    await loginAsDonor(page, 'pending@test.local')
    await page.waitForURL(/\/dashboard/)
    await page.locator('aside').first().hover()
    await page.locator('aside form button[type="submit"]').first().click()
    await page.waitForURL(/\/login/)

    expect(errors).toEqual([])
  })

  test('rejected and expired donors see clear status banners and cannot submit requests', async ({
    page,
  }) => {
    await loginAsDonor(page, 'rejected@test.local')
    await page.waitForURL(/\/dashboard/)
    await expect(page.getByText(/Photo is blurry or unreadable/i)).toBeVisible()
    await page.goto('/dashboard?tab=request')
    await expect(page.getByRole('button', { name: /Submit blood request/i })).toBeDisabled()

    await page.context().clearCookies()

    await loginAsDonor(page, 'expired@test.local')
    await page.waitForURL(/\/dashboard/)
    await expect(page.getByText(/Your donor card expired/i)).toBeVisible()
    await page.goto('/dashboard?tab=request')
    await expect(page.getByRole('button', { name: /Submit blood request/i })).toBeDisabled()
  })
})
