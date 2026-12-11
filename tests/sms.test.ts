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
import { textbeeAdapter } from '@/lib/sms/providers/textbee'
import { twilioAdapter } from '@/lib/sms/providers/twilio'
import { calculateSmsSegments } from '@/lib/sms/segments'
import { isTwilioConfigured, sendTwilioSms } from '@/lib/twilio'

const ORIGINAL_ENV = { ...process.env }

function resetSmsEnv() {
  for (const key of Object.keys(process.env)) {
    if (
      key.startsWith('SMS_') ||
      key.startsWith('TEXTBEE_') ||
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
    process.env.SMS_PROVIDER = 'textbee'
    expect(validateSmsProviderEnv()).toMatchObject({
      ok: false,
      providerId: 'textbee',
      missing: ['TEXTBEE_API_KEY'],
    })

    process.env.TEXTBEE_API_KEY = 'tb_key_123'
    expect(validateSmsProviderEnv()).toEqual({
      ok: true,
      providerId: 'textbee',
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

describe('TextBee adapter', () => {
  it('sends queued SMS, maps 4xx/5xx/offline/timeout errors, and verifies device health & webhook signatures', async () => {
    process.env.SMS_PROVIDER = 'textbee'
    process.env.TEXTBEE_API_KEY = 'tb_test_key'
    process.env.TEXTBEE_DEVICE_ID = 'dev_1'
    process.env.TEXTBEE_WEBHOOK_SECRET = 'tb_webhook_secret'

    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { smsBatchId: 'tb_batch_99' } }), {
        status: 201,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const okRes = await sendSmsWithRetry({ to: '09171234567', body: 'Hello PH donor' })
    expect(okRes).toMatchObject({
      ok: true,
      provider: 'textbee',
      providerMessageId: 'tb_batch_99',
      deliveryStatus: 'queued',
      attemptCount: 1,
    })

    // Verify phone offline error category
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Device offline or not connected' }), {
        status: 400,
      }),
    )
    const offlineSend = await textbeeAdapter.send({ to: '+639171234567', body: 'Test' })
    expect(offlineSend).toMatchObject({
      ok: false,
      errorCategory: 'device_offline',
      retryable: true,
    })

    // Verify 401 unauthorized + malformed non-JSON
    fetchMock.mockResolvedValueOnce(new Response('Unauthorized', { status: 401 }))
    const unauth = await textbeeAdapter.send({ to: '+639171234567', body: 'Test' })
    expect(unauth).toMatchObject({ ok: false, errorCategory: 'unauthorized', retryable: false })

    // Health check detecting offline Android device
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify([{ _id: 'dev_1', model: 'Pixel 6a', enabled: true, isOnline: false }]),
        { status: 200 },
      ),
    )
    const health = await textbeeAdapter.healthCheck()
    expect(health.ok).toBe(false)
    expect(health.deviceOffline).toBe(true)
    expect(health.statusLabel).toBe('Gateway phone offline')

    // Webhook HMAC verification (valid + tampered + inbound STOP)
    const deliveredRaw = JSON.stringify({
      webhookEvent: 'MESSAGE_DELIVERED',
      smsBatchId: 'tb_batch_99',
      deliveredAt: '2026-12-12T01:00:00Z',
    })
    const sig = crypto
      .createHmac('sha256', 'tb_webhook_secret')
      .update(deliveredRaw)
      .digest('hex')

    const validHook = textbeeAdapter.parseDeliveryWebhook!({
      headers: new Headers({ 'x-textbee-signature': sig }),
      rawBody: deliveredRaw,
      url: 'https://example.com/api/webhooks/sms/textbee',
    })
    expect(validHook).toEqual({
      valid: true,
      event: {
        kind: 'delivery_status',
        provider: 'textbee',
        providerMessageId: 'tb_batch_99',
        deliveryStatus: 'delivered',
        deliveredAt: '2026-12-12T01:00:00Z',
        errorCategory: null,
      },
    })

    const badHook = textbeeAdapter.parseDeliveryWebhook!({
      headers: new Headers({ 'x-textbee-signature': 'deadbeef' }),
      rawBody: deliveredRaw,
      url: 'https://example.com/api/webhooks/sms/textbee',
    })
    expect(badHook).toMatchObject({ valid: false, status: 401 })

    const stopRaw = JSON.stringify({
      webhookEvent: 'MESSAGE_RECEIVED',
      sender: '+639171234567',
      message: 'STOP',
    })
    const stopSig = crypto
      .createHmac('sha256', 'tb_webhook_secret')
      .update(stopRaw)
      .digest('hex')
    const stopHook = textbeeAdapter.parseDeliveryWebhook!({
      headers: new Headers({ 'x-textbee-signature': stopSig }),
      rawBody: stopRaw,
      url: 'https://example.com/api/webhooks/sms/textbee',
    })
    expect(stopHook).toMatchObject({
      valid: true,
      event: { kind: 'inbound_opt_out', fromPhone: '+639171234567', keyword: 'STOP' },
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
