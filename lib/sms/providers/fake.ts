import 'server-only'

import crypto from 'node:crypto'
import { maskPhoneNumber } from '@/lib/phone'
import type {
  SmsDeliveryStatus,
  SmsErrorCategory,
  SmsHealthCheckResult,
  SmsProviderAdapter,
  SmsSendRequest,
  SmsWebhookParseResult,
} from '@/lib/sms/types'
import { SMS_PROVIDER_LABELS } from '@/lib/sms/types'

export type FakeSmsOutboxEntry = {
  id: string
  toMasked: string
  toRaw: string
  bodyLength: number
  body: string
  idempotencyKey?: string
  createdAt: string
}

const MAX_OUTBOX_ENTRIES = 100
const fakeOutbox: FakeSmsOutboxEntry[] = []

let testNextFailure: {
  category: SmsErrorCategory
  retryable: boolean
  errorMessage: string
  failAttemptsRemaining?: number
} | null = null

export function getFakeSmsOutbox(): FakeSmsOutboxEntry[] {
  return [...fakeOutbox]
}

export function clearFakeSmsOutbox(): void {
  fakeOutbox.length = 0
  testNextFailure = null
}

/** Test-only helper for simulating retries/failures cleanly in Vitest. */
export function setFakeSmsTestFailure(
  failure: {
    category: SmsErrorCategory
    retryable: boolean
    errorMessage: string
    failAttemptsRemaining?: number
  } | null,
): void {
  testNextFailure = failure
}

export const fakeSmsAdapter: SmsProviderAdapter = {
  id: 'fake',
  metadata: SMS_PROVIDER_LABELS.fake,

  isConfigured() {
    return true
  },

  validateEnv() {
    return { ok: true }
  },

  async send(request: SmsSendRequest) {
    if (testNextFailure) {
      const current = testNextFailure
      if (current.failAttemptsRemaining !== undefined) {
        current.failAttemptsRemaining -= 1
        if (current.failAttemptsRemaining <= 0) {
          testNextFailure = null
        }
      } else {
        testNextFailure = null
      }

      return {
        ok: false,
        provider: 'fake',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: current.category,
        errorMessage: current.errorMessage,
        retryable: current.retryable,
      }
    }

    // Idempotency guard inside fake adapter so duplicate keys return existing ID without duplicate entry
    if (request.idempotencyKey) {
      const existing = fakeOutbox.find(
        (entry) => entry.idempotencyKey === request.idempotencyKey,
      )
      if (existing) {
        return {
          ok: true,
          provider: 'fake',
          providerMessageId: existing.id,
          deliveryStatus: 'sent',
          retryable: false,
        }
      }
    }

    const id = `fake_${crypto.randomUUID()}`
    const masked = maskPhoneNumber(request.to)
    fakeOutbox.push({
      id,
      toMasked: masked,
      toRaw: request.to,
      bodyLength: request.body.length,
      body: request.body,
      idempotencyKey: request.idempotencyKey,
      createdAt: new Date().toISOString(),
    })
    if (fakeOutbox.length > MAX_OUTBOX_ENTRIES) {
      fakeOutbox.shift()
    }

    if (process.env.NODE_ENV !== 'test') {
      console.info(`[fake-sms] Captured SMS -> ${masked} (${request.body.length} chars, id=${id})`)
    }

    return {
      ok: true,
      provider: 'fake',
      providerMessageId: id,
      deliveryStatus: 'sent',
      retryable: false,
    }
  },

  async healthCheck(): Promise<SmsHealthCheckResult> {
    return {
      ok: true,
      provider: 'fake',
      providerLabel: SMS_PROVIDER_LABELS.fake.label,
      configured: true,
      reachable: true,
      statusLabel: 'Sandbox active (no real SMS sent)',
      summary:
        'Fake adapter is active for local development and testing. Messages are captured in memory and never transmitted to carriers.',
      details: {
        balanceLabel: 'Unlimited test sandbox',
      },
      checkedAt: new Date().toISOString(),
    }
  },

  parseDeliveryWebhook({ headers, rawBody }): SmsWebhookParseResult {
    const secret = process.env.FAKE_SMS_WEBHOOK_SECRET?.trim() || 'dev-fake-webhook-secret'
    const headerSecret = headers.get('x-webhook-secret')?.trim() ?? ''
    if (headerSecret !== secret) {
      return { valid: false, status: 401, reason: 'Invalid fake webhook secret.' }
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>
    } catch {
      return { valid: false, status: 400, reason: 'Invalid JSON payload.' }
    }

    if (payload.event === 'inbound_opt_out') {
      return {
        valid: true,
        event: {
          kind: 'inbound_opt_out',
          provider: 'fake',
          fromPhone: String(payload.from ?? ''),
          keyword: 'STOP',
        },
      }
    }

    const messageId = typeof payload.providerMessageId === 'string' ? payload.providerMessageId : ''
    const status = String(payload.deliveryStatus ?? '') as Extract<
      SmsDeliveryStatus,
      'sent' | 'delivered' | 'failed'
    >
    if (!messageId || !['sent', 'delivered', 'failed'].includes(status)) {
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'fake', reason: 'Unrecognized fake event.' },
      }
    }

    return {
      valid: true,
      event: {
        kind: 'delivery_status',
        provider: 'fake',
        providerMessageId: messageId,
        deliveryStatus: status,
        deliveredAt: status === 'delivered' ? new Date().toISOString() : null,
      },
    }
  },
}
