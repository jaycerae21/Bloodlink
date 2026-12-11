import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import zlib from 'node:zlib'

export const MOCK_CONTROL_URL = 'http://127.0.0.1:54399'

export async function resetMockDb() {
  const res = await fetch(`${MOCK_CONTROL_URL}/__e2e/reset`, { method: 'POST' })
  expect(res.ok).toBe(true)
}

export async function getMockTwilioCalls(): Promise<
  Array<{ to: string; from: string; body: string; at: string }>
> {
  const res = await fetch(`${MOCK_CONTROL_URL}/__e2e/twilio-calls`)
  const data = (await res.json()) as {
    calls: Array<{ to: string; from: string; body: string; at: string }>
  }
  return data.calls
}

export async function loginAsDonor(
  page: Page,
  email: string,
  password = 'Password123!',
) {
  await page.goto('/login')
  await page.fill('#auth-panel-login input[name="email"]', email)
  await page.fill('#auth-panel-login input[name="password"]', password)
  await page.locator('#auth-panel-login button[type="submit"]').click()
}

export async function loginAsAdmin(
  page: Page,
  email = 'admin@test.local',
  password = 'Password123!',
) {
  await page.goto('/admin/login')
  await page.fill('input[name="email"]', email)
  await page.fill('input[name="password"]', password)
  await page.locator('button[type="submit"]').click()
  await page.waitForURL(/\/admin(?:\?|$)/)
}

export async function expectNoA11yViolations(page: Page, label: string) {
  // Let CSS entrance fade-up transitions (350ms) settle so opacity colors reflect resting contrast.
  await page.waitForTimeout(450)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    // Exclude third-party Leaflet tile images/attribution controls from app color-contrast heuristics
    .exclude('.leaflet-container')
    .analyze()

  const criticalOrSerious = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  )
  expect(
    criticalOrSerious,
    `Axe a11y violations on ${label}: ${JSON.stringify(criticalOrSerious, null, 2)}`,
  ).toEqual([])
}

export async function expectNoHorizontalOverflow(page: Page, contextLabel: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  )
  expect(overflow, `Horizontal overflow detected on ${contextLabel}`).toBe(false)
}

export function attachConsoleErrorGuard(page: Page) {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text()
      // Ignore expected network abort during offline/tile checks if explicitly triggered
      if (!text.includes('tile.openstreetmap.org')) {
        errors.push(text)
      }
    }
  })
  page.on('pageerror', (err) => errors.push(err.message))
  return errors
}

/**
 * Generates a valid 4x4 PNG buffer cleanly in pure Node without external fixture binaries.
 */
export function makeValidPngBuffer(): Buffer {
  // 4x4 RGBA PNG
  const width = 4
  const height = 4
  const rawRows: number[] = []
  for (let y = 0; y < height; y++) {
    rawRows.push(0) // filter type 0
    for (let x = 0; x < width; x++) {
      rawRows.push(178, 34, 34, 255)
    }
  }
  const idatData = zlib.deflateSync(Buffer.from(rawRows))

  function crc32(buf: Buffer): number {
    let c = 0xffffffff
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i]
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      }
    }
    return (c ^ 0xffffffff) >>> 0
  }

  function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const t = Buffer.from(type, 'ascii')
    const crcBuf = Buffer.alloc(4)
    crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0)
    return Buffer.concat([len, t, data, crcBuf])
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idatData), chunk('IEND', Buffer.alloc(0))])
}
