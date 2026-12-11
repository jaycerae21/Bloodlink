import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:3460',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node tests/e2e/mock-supabase-server.mjs',
      url: 'http://127.0.0.1:54399/__e2e/health',
      reuseExistingServer: false,
      timeout: 15_000,
    },
    {
      command: 'npx next dev -H 127.0.0.1 -p 3460',
      url: 'http://127.0.0.1:3460/login',
      reuseExistingServer: false,
      timeout: 90_000,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54399',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'e2e-test-anon-key',
        REQUIRE_VERIFIED_DONOR_CARD: 'true',
        ADMIN_MFA_REQUIRED: 'false',
        SMS_PROVIDER: 'textbee',
        TEXTBEE_API_KEY: 'e2e-textbee-key',
        TEXTBEE_DEVICE_ID: 'e2e-android-1',
        TEXTBEE_API_BASE_URL: 'http://127.0.0.1:54399',
        TEXTBEE_WEBHOOK_SECRET: 'e2e-webhook-secret',
        TWILIO_ACCOUNT_SID: 'AC00000000000000000000000000000000',
        TWILIO_AUTH_TOKEN: 'e2e-twilio-token',
        TWILIO_FROM_NUMBER: '+15005550006',
        TWILIO_API_BASE_URL: 'http://127.0.0.1:54399',
      },
    },
  ],
})
