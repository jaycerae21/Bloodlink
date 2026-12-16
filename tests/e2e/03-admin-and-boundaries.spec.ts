import { expect, test } from '@playwright/test'
import {
  attachConsoleErrorGuard,
  expectNoA11yViolations,
  expectNoHorizontalOverflow,
  getMockTwilioCalls,
  loginAsAdmin,
  loginAsDonor,
  resetMockDb,
} from './helpers'

test.beforeEach(async () => {
  await resetMockDb()
})

test.describe('Phase 2 & 4: Role boundaries, data leak prevention, and admin workflows @a11y', () => {
  test('donors cannot reach admin routes, exports, previews, or bypass pending request gate', async ({
    page,
  }) => {
    await loginAsDonor(page, 'approved@test.local')
    await page.waitForURL(/\/dashboard/)

    for (const adminPath of [
      '/admin',
      '/admin/donors',
      '/admin/requests',
      '/admin/reports',
      '/admin/sms',
      '/admin/map',
    ]) {
      await page.goto(adminPath)
      expect(new URL(page.url()).pathname).not.toMatch(/^\/admin/)
    }

    const previewRes = await page.request.get(
      '/admin/donors/card-preview?donorId=10000000-0000-4000-8000-000000000003',
      { maxRedirects: 0 },
    )
    expect([303, 307, 401, 403]).toContain(previewRes.status())

    const exportRes = await page.request.get('/admin/reports/export', { maxRedirects: 0 })
    expect([303, 307, 401, 403]).toContain(exportRes.status())

    // Unsigned webhook call must fail with 401
    const badWebhookRes = await page.request.post('/api/webhooks/sms/unisms', {
      headers: { 'webhook-secret-key': 'invalid-secret' },
      data: { event: 'message.sent', id: 'msg_1', message: { reference_id: 'msg_1', status: 'sent' } },
    })
    expect(badWebhookRes.status()).toBe(401)

    // Pending donor cannot bypass disabled UI button via direct POST to submitBloodRequest
    await page.context().clearCookies()
    await loginAsDonor(page, 'pending@test.local')
    await page.waitForURL(/\/dashboard/)

    await page.goto('/dashboard?tab=request')
    await page.fill('input[name="patient_name"]', 'Attempt Bypass')
    await page.selectOption('select[name="hospital"]', 'Phillips Memorial Hospital')
    await page.evaluate(() => {
      const form = document.querySelector('main form') as HTMLFormElement | null
      form?.requestSubmit()
    })
    await page.waitForURL(/error=/)
    await expect(page.getByText(/Request failed: Verification pending/i)).toBeVisible()
  })

  test('admin directory, search, card review drawer, requests, SMS, reports, CSV, and map work end-to-end without leaks @a11y', async ({
    page,
  }) => {
    const errors = attachConsoleErrorGuard(page)
    await loginAsAdmin(page)

    // 1. Overview & sidebar badge
    await expectNoA11yViolations(page, '/admin overview')
    await expectNoHorizontalOverflow(page, '/admin overview')
    await expect(page.getByRole('heading', { name: 'Operations dashboard' })).toBeVisible()

    // 2. Signed-up donors: verify NO secret medical details or storage_path leaked in directory
    await page.goto('/admin/donors')
    await expectNoA11yViolations(page, '/admin/donors')
    const directoryHtml = await page.content()
    expect(directoryHtml).not.toContain('SECRET_ASTHMA_DISCLOSURE_MUST_NOT_LEAK')
    expect(directoryHtml).not.toContain('seed-approved.png')

    // Search by initials "JD", blood type "a neg", wildcards "%_%", empty "zzz-no-donor"
    const searchInput = page.locator('input[type="search"]').first()
    await searchInput.fill('JD')
    await page.waitForURL(/\?q=JD/)
    await expect(page.locator('table').getByText('Juan Dela Cruz').first()).toBeVisible()

    await searchInput.fill('a neg')
    await page.waitForURL(/\?q=a\+neg|q=a%20neg/)
    await expect(page.locator('table').getByText('Elena Expired').first()).toBeVisible()

    await searchInput.fill('%_%')
    await page.waitForURL(/\?q=/)
    await expect(page.getByText(/No donors match/i).first()).toBeVisible()

    // Clear filters & open Pending queue -> review Paula Pending's card
    await page.goto('/admin/donors?verification=pending')
    await expect(page.locator('table').getByText('Paula Pending').first()).toBeVisible()
    await page
      .locator('table')
      .getByRole('button', { name: /Review verification card for Paula Pending/i })
      .first()
      .click()

    await expect(page.getByRole('dialog', { name: /Donor card verification review/i })).toBeVisible()
    await page.getByRole('button', { name: /Approve verification/i }).click()
    await page.waitForURL(/cardUpdated=approved/)
    await expect(page.getByText(/Donor verification marked as approved/i)).toBeVisible()

    // 3. Single-donor detail page DOES show isolated medical_condition_details
    await page.goto('/admin/donors/10000000-0000-4000-8000-000000000004')
    await expect(page.getByText('SECRET_ASTHMA_DISCLOSURE_MUST_NOT_LEAK')).toBeVisible()

    // 4. Requests queue: shows verification + Lapsed flag on expired requester; approves Maria Santos & mocks Twilio SMS
    await page.goto('/admin/requests')
    await expectNoA11yViolations(page, '/admin/requests')
    await expect(page.locator('table').getByText(/Lapsed/i).first()).toBeVisible()

    const mariaCardOrRow = page.locator('tr', { hasText: 'Maria Santos' })
    await mariaCardOrRow.locator('select[name="status"]').selectOption('approved')
    await mariaCardOrRow.getByRole('button', { name: 'Save' }).click()
    await page.waitForURL(/\/admin\/requests\?updated=1/)
    await expect(page.getByText('Request status updated.')).toBeVisible()

    const callsAfterReq = await getMockTwilioCalls()
    expect(callsAfterReq.some((c) => c.to === '+639171110004' && c.body.includes('approved'))).toBe(true)

    // 5. Old /admin/requests/history URL redirects cleanly to /admin/reports
    await page.goto('/admin/requests/history')
    await page.waitForURL(/\/admin\/reports/)
    await expectNoA11yViolations(page, '/admin/reports')
    const reportsHtml = await page.content()
    expect(reportsHtml).not.toContain('SECRET_ASTHMA_DISCLOSURE_MUST_NOT_LEAK')
    expect(reportsHtml).not.toContain('PRC-APP-004')

    // Export CSV check: admin-only, separate Blood Type / Units, no medical details/card numbers
    const csvRes = await page.request.get('/admin/reports/export')
    expect(csvRes.status()).toBe(200)
    const csvText = await csvRes.text()
    expect(csvText).toContain('"Blood Type","Units"')
    expect(csvText).not.toContain('SECRET_ASTHMA_DISCLOSURE')
    expect(csvText).not.toContain('PRC-APP-004')

    // 6. SMS Composer & Health Check: shows active provider, excludes unverified/rejected/expired donors, sends SMS with opt-out wording
    await page.goto('/admin/sms')
    await expectNoA11yViolations(page, '/admin/sms')
    await expect(page.getByText('UniSMS PH API').first()).toBeVisible()

    const callsBeforeHealth = (await getMockTwilioCalls()).length
    await page.getByRole('button', { name: /Check connection/i }).click()
    await expect(page.getByText(/Active & funded/i)).toBeVisible()
    expect((await getMockTwilioCalls()).length).toBe(callsBeforeHealth)

    await expect(page.getByText('Elena Expired')).toHaveCount(0)
    await expect(page.getByText('Rosa Rejected')).toHaveCount(0)
    await page.getByRole('button', { name: /Send SMS/i }).click()
    await page.waitForURL(/sent=/)

    const callsAfterSms = await getMockTwilioCalls()
    expect(callsAfterSms.some((c) => c.body.includes('Reply STOP'))).toBe(true)

    // 7. Coverage Map renders cleanly
    await page.goto('/admin/map')
    await expectNoA11yViolations(page, '/admin/map')
    await expect(
      page.getByText('22 Barangays', { exact: false }).or(page.getByText('Manolo Fortich donor coverage')).first(),
    ).toBeVisible()

    expect(errors).toEqual([])
  })
})
