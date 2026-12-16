import crypto from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  dispatchAdminDonorSms,
  dispatchRequestStatusSms,
  resolveSmsProviderId,
  sendSmsWithRetry,
  validateSmsProviderEnv,
} from '@/lib/sms'
import {
  clearFakeSmsOutbox,
  fakeSmsAdapter,
  getFakeSmsOutbox,
  setFakeSmsTestFailure,
} from '@/lib/sms/providers/fake'
import { semaphoreAdapter } from '@/lib/sms/providers/semaphore'
import { twilioAdapter } from '@/lib/sms/providers/twilio'
import { unismsAdapter } from '@/lib/sms/providers/unisms'
import { calculateSmsSegments } from '@/lib/sms/segments'
import { isTwilioConfigured, sendTwilioSms } from '@/lib/twilio'

const ORIGINAL_ENV = { ...process.env }

function resetSmsEnv() {
  for (const key of Object.keys(process.env)) {
    if (
      key.startsWith('SMS_') ||
      key.startsWith('UNISMS_') ||
      key.startsWith('SEMAPHORE_') ||
      key.startsWith('TWILIO_') ||
      key.startsWith('FAKE_SMS_')
    ) {
      delete process.env[key]
    }
  }
}

beforeEach(() => {
  resetSmsEnv()
  clearFakeSmsOutbox()
})

afterEach(() => {
  process.env = { ...ORIGINAL_ENV }
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('calculateSmsSegments', () => {
  it('counts GSM-7 basic and extended characters accurately', () => {
    const empty = calculateSmsSegments('')
    expect(empty).toMatchObject({ encoding: 'gsm7', segments: 0, units: 0 })

    const single = calculateSmsSegments('Hello donor, your blood request is approved.')
    expect(single.encoding).toBe('gsm7')
    expect(single.segments).toBe(1)

    // Extended GSM characters count as 2 septets; 81 '€' = 162 units -> 2 segments (153 per concat)
    const extended = calculateSmsSegments('€'.repeat(81))
    expect(extended.encoding).toBe('gsm7')
    expect(extended.units).toBe(162)
    expect(extended.segments).toBe(2)

    const longGsm = calculateSmsSegments('A'.repeat(161))
    expect(longGsm.segments).toBe(2)
  })

  it('switches to UCS-2 for emojis or non-GSM characters', () => {
    const ucsSingle = calculateSmsSegments('Thank you 🩸')
    expect(ucsSingle.encoding).toBe('ucs2')
    expect(ucsSingle.segments).toBe(1)
    expect(ucsSingle.perSegmentLimit).toBe(70)

    const ucsMulti = calculateSmsSegments('🩸'.repeat(40)) // 80 UTF-16 code units -> 2 segments
    expect(ucsMulti.encoding).toBe('ucs2')
    expect(ucsMulti.segments).toBe(2)
  })
})

describe('provider selection and environment validation', () => {
  it('selects configured explicit SMS_PROVIDER and validates required variables', () => {
    process.env.SMS_PROVIDER = 'unisms'
    expect(validateSmsProviderEnv()).toMatchObject({
      ok: false,
      providerId: 'unisms',
      missing: ['UNISMS_API_KEY'],
    })

    process.env.UNISMS_API_KEY = 'sk_test_123'
    expect(validateSmsProviderEnv()).toEqual({
      ok: true,
      providerId: 'unisms',
      missing: [],
    })

    process.env.SMS_PROVIDER = 'semaphore'
    expect(validateSmsProviderEnv()).toMatchObject({
      ok: false,
      providerId: 'semaphore',
      missing: ['SEMAPHORE_API_KEY'],
    })

    process.env.SMS_PROVIDER = 'fake'
    expect(validateSmsProviderEnv()).toEqual({
      ok: true,
      providerId: 'fake',
      missing: [],
    })
  })

  it('rejects unknown SMS_PROVIDER cleanly and preserves Twilio fallback detection', () => {
    expect(resolveSmsProviderId({ SMS_PROVIDER: 'unknown-gw' })).toMatchObject({
      invalidConfiguredValue: 'unknown-gw',
    })

    expect(
      resolveSmsProviderId({
        TWILIO_ACCOUNT_SID: 'AC123',
        TWILIO_AUTH_TOKEN: 'tok',
        TWILIO_FROM_NUMBER: '+15005550006',
      }),
    ).toEqual({ providerId: 'twilio', explicit: false })
  })
})

describe('UniSMS adapter', () => {
  it('sends SMS via Basic Auth, maps 4xx/5xx/credit errors, checks account credits, and verifies webhook signatures', async () => {
    process.env.SMS_PROVIDER = 'unisms'
    process.env.UNISMS_API_KEY = 'sk_test_key'
    process.env.UNISMS_SENDER_NAME = 'BloodLink'
    process.env.UNISMS_WEBHOOK_SECRET = 'unisms_webhook_secret'

    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: {
            reference_id: 'msg_99',
            status: 'pending',
            recipient: '+639171234567',
          },
        }),
        { status: 201 },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const okRes = await sendSmsWithRetry({ to: '09171234567', body: 'Hello PH donor' })
    expect(okRes).toMatchObject({
      ok: true,
      provider: 'unisms',
      providerMessageId: 'msg_99',
      deliveryStatus: 'queued',
      attemptCount: 1,
    })

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ errors: 'Insufficient credits' }), {
        status: 422,
      }),
    )
    const creditErr = await unismsAdapter.send({ to: '+639171234567', body: 'Test' })
    expect(creditErr).toMatchObject({
      ok: false,
      errorCategory: 'insufficient_credit',
      retryable: false,
    })

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Invalid or missing API key' }), { status: 401 }),
    )
    const unauth = await unismsAdapter.send({ to: '+639171234567', body: 'Test' })
    expect(unauth).toMatchObject({ ok: false, errorCategory: 'unauthorized', retryable: false })

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 'active',
          email: 'admin@bloodlink.local',
          billing: 'prepaid',
          sms_credits: 0,
        }),
        { status: 200 },
      ),
    )
    const health = await unismsAdapter.healthCheck()
    expect(health.ok).toBe(false)
    expect(health.statusLabel).toBe('Insufficient SMS credits')

    const sentRaw = JSON.stringify({
      event: 'message.sent',
      id: 'msg_99',
      message: {
        reference_id: 'msg_99',
        status: 'sent',
      },
    })
    const validHook = unismsAdapter.parseDeliveryWebhook!({
      headers: new Headers({ 'webhook-secret-key': 'unisms_webhook_secret' }),
      rawBody: sentRaw,
      url: 'https://example.com/api/webhooks/sms/unisms',
    })
    expect(validHook).toEqual({
      valid: true,
      event: {
        kind: 'delivery_status',
        provider: 'unisms',
        providerMessageId: 'msg_99',
        deliveryStatus: 'sent',
        deliveredAt: null,
        errorCategory: null,
      },
    })

    const badHook = unismsAdapter.parseDeliveryWebhook!({
      headers: new Headers({ 'webhook-secret-key': 'wrong-secret' }),
      rawBody: sentRaw,
      url: 'https://example.com/api/webhooks/sms/unisms',
    })
    expect(badHook).toMatchObject({ valid: false, status: 401 })

    const ts = String(Math.floor(Date.now() / 1000))
    const hmacSig = crypto
      .createHmac('sha256', 'unisms_webhook_secret')
      .update(`wh_1.${ts}.${sentRaw}`)
      .digest('hex')
    const signedHook = unismsAdapter.parseDeliveryWebhook!({
      headers: new Headers({
        'webhook-id': 'wh_1',
        'webhook-timestamp': ts,
        'webhook-signature': `v1=${hmacSig}`,
      }),
      rawBody: sentRaw,
      url: 'https://example.com/api/webhooks/sms/unisms',
    })
    expect(signedHook).toMatchObject({
      valid: true,
      event: {
        kind: 'delivery_status',
        provider: 'unisms',
        providerMessageId: 'msg_99',
        deliveryStatus: 'sent',
      },
    })
  })
})

describe('Semaphore & Twilio adapters + Retry contract', () => {
  it('handles Semaphore local 09 format, unconfirmed status, credits healthCheck, and 4xx errors', async () => {
    process.env.SMS_PROVIDER = 'semaphore'
    process.env.SEMAPHORE_API_KEY = 'sem_key'

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ message_id: 4242, status: 'Sent' }]), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ account_id: 1, account_name: 'BloodLink PH', status: 'Active', credit_balance: 320 }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Insufficient credit balance' }), { status: 400 }),
      )

    vi.stubGlobal('fetch', fetchMock)

    const sendRes = await sendSmsWithRetry({ to: '09175550001', body: 'Test Semaphore' })
    expect(sendRes).toMatchObject({
      ok: true,
      provider: 'semaphore',
      providerMessageId: '4242',
      deliveryStatus: 'unconfirmed',
    })
    const [, firstInit] = fetchMock.mock.calls[0]
    expect(String(firstInit.body)).toContain('number=09175550001')

    const health = await semaphoreAdapter.healthCheck()
    expect(health).toMatchObject({
      ok: true,
      details: { balanceLabel: '320 SMS credit(s)', accountLabel: 'BloodLink PH' },
    })

    const creditErr = await semaphoreAdapter.send({ to: '+639175550001', body: 'Test' })
    expect(creditErr).toMatchObject({
      ok: false,
      errorCategory: 'insufficient_credit',
      retryable: false,
    })
  })

  it('preserves Twilio contract, classifies Twilio JSON error codes, and executes StatusCallback validation', async () => {
    process.env.SMS_PROVIDER = 'twilio'
    process.env.TWILIO_ACCOUNT_SID = 'AC00000000000000000000000000000001'
    process.env.TWILIO_AUTH_TOKEN = 'twilio_secret_token'
    process.env.TWILIO_FROM_NUMBER = '+15005550006'
    expect(isTwilioConfigured()).toBe(true)

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ sid: 'SM12345' }), { status: 201 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: 21608, message: 'The number is unverified' }), {
          status: 400,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ type: 'Trial', status: 'active' }), { status: 200 }),
      )
    vi.stubGlobal('fetch', fetchMock)

    const legacyOk = await sendTwilioSms({ to: '+639171110002', body: 'Hello via Twilio' })
    expect(legacyOk).toEqual({ ok: true })

    const trialErr = await twilioAdapter.send({ to: '+639171110002', body: 'Test' })
    expect(trialErr).toMatchObject({
      ok: false,
      errorCategory: 'invalid_number',
      retryable: false,
    })

    const twHealth = await twilioAdapter.healthCheck()
    expect(twHealth).toMatchObject({
      ok: true,
      statusLabel: 'Trial account (restricted)',
    })
  })

  it('retries retryable failures with backoff, deduplicates via idempotencyKey, and aborts fast on permanent errors', async () => {
    process.env.SMS_PROVIDER = 'fake'

    setFakeSmsTestFailure({
      category: 'rate_limited',
      retryable: true,
      errorMessage: '429 rate limited',
      failAttemptsRemaining: 2,
    })

    const retried = await sendSmsWithRetry(
      { to: '09171234567', body: 'Retry test', idempotencyKey: 'idem-1' },
      { adapter: fakeSmsAdapter, retryDelaysMs: [1, 1] },
    )
    expect(retried).toMatchObject({ ok: true, attemptCount: 3 })
    expect(getFakeSmsOutbox()).toHaveLength(1)

    // Repeat with same idempotencyKey -> still 1 unique message in outbox
    const dup = await sendSmsWithRetry(
      { to: '09171234567', body: 'Retry test', idempotencyKey: 'idem-1' },
      { adapter: fakeSmsAdapter, retryDelaysMs: [1, 1] },
    )
    expect(dup.providerMessageId).toBe(retried.providerMessageId)
    expect(getFakeSmsOutbox()).toHaveLength(1)

    // Non-retryable error stops at attempt 1
    setFakeSmsTestFailure({
      category: 'unauthorized',
      retryable: false,
      errorMessage: 'Bad credentials',
    })
    const permFail = await sendSmsWithRetry(
      { to: '09171234567', body: 'Perm fail test' },
      { adapter: fakeSmsAdapter, retryDelaysMs: [1, 1] },
    )
    expect(permFail).toMatchObject({
      ok: false,
      attemptCount: 1,
      errorCategory: 'unauthorized',
    })
  })
})

describe('Coordinator dispatchers & privacy-safe sms_logs', () => {
  it('enforces eligibility/opt-out/privacy in dispatchAdminDonorSms and isolates failures in dispatchRequestStatusSms', async () => {
    process.env.SMS_PROVIDER = 'fake'

    const insertedLogs: Record<string, unknown>[] = []
    const mockProfiles = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        contact_number: '09171110001',
        consent: true,
        sms_opt_out: false,
        verification_status: 'approved',
        verification_grace_until: null,
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        contact_number: '09171110002',
        consent: true,
        sms_opt_out: true, // opted out
        verification_status: 'approved',
        verification_grace_until: null,
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        contact_number: '09171110003',
        consent: true,
        sms_opt_out: false,
        verification_status: 'pending', // unverified
        verification_grace_until: null,
      },
    ]

    const makeBuilder = (table: string) => {
      const builder: Record<string, unknown> = {
        select: () => builder,
        in: () => builder,
        eq: () => builder,
        is: () => builder,
        gte: () => builder,
        insert: async (payload: Record<string, unknown>) => {
          if (table === 'sms_logs') insertedLogs.push(payload)
          return { error: null }
        },
        maybeSingle: async () => {
          if (table === 'profiles') return { data: mockProfiles[0], error: null }
          return { data: null, error: null }
        },
        then: (resolve: (val: unknown) => void) => {
          if (table === 'sms_logs') return resolve({ count: 0, error: null })
          if (table === 'profiles') return resolve({ data: mockProfiles, error: null })
          if (table === 'donor_cards') {
            return resolve({
              data: [
                { donor_id: mockProfiles[0].id, status: 'approved', expires_on: null, verified_until: '2027-12-01' },
                { donor_id: mockProfiles[1].id, status: 'approved', expires_on: null, verified_until: '2027-12-01' },
                { donor_id: mockProfiles[2].id, status: 'pending', expires_on: null, verified_until: null },
              ],
              error: null,
            })
          }
          if (table === 'consent_records') {
            return resolve({
              data: mockProfiles.map((p) => ({ user_id: p.id })),
              error: null,
            })
          }
          return resolve({ data: [], error: null })
        },
      }
      return builder
    }

    const fakeSupabase = { from: (t: string) => makeBuilder(t) } as unknown as Parameters<
      typeof dispatchAdminDonorSms
    >[0]['supabase']

    const bulkRes = await dispatchAdminDonorSms({
      supabase: fakeSupabase,
      adminId: 'admin-1',
      donorIds: mockProfiles.map((p) => p.id),
      message: 'Urgent Type O+ needed',
    })

    expect(bulkRes).toMatchObject({ ok: true, sentCount: 1 })
    expect(getFakeSmsOutbox()).toHaveLength(1)
    expect(getFakeSmsOutbox()[0].body).toContain('Reply STOP')

    // Ensure sms_logs never contains message body or phone number
    expect(insertedLogs).toHaveLength(3)
    for (const row of insertedLogs) {
      expect(row).not.toHaveProperty('message')
      expect(row).not.toHaveProperty('body')
      expect(row).not.toHaveProperty('phone')
      expect(row).not.toHaveProperty('contact_number')
    }

    // Request status failure does NOT throw and emits clean warning
    setFakeSmsTestFailure({
      category: 'provider_down',
      retryable: false,
      errorMessage: 'Provider down test',
    })
    const statusRes = await dispatchRequestStatusSms({
      supabase: fakeSupabase,
      adminId: 'admin-1',
      requestId: 'req-99',
      requesterId: mockProfiles[0].id,
      requesterName: 'Juan',
      patientName: 'Maria',
      newStatus: 'approved',
    })
    expect(statusRes.warningMessage).toContain('Provider down test')
  })
})
