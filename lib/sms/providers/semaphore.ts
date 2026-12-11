import 'server-only'

import crypto from 'node:crypto'
import { toPhilippinesLocal09 } from '@/lib/phone'
import type {
  SmsErrorCategory,
  SmsHealthCheckResult,
  SmsProviderAdapter,
  SmsSendRequest,
  SmsWebhookParseResult,
} from '@/lib/sms/types'
import { SMS_PROVIDER_LABELS } from '@/lib/sms/types'

const SMS_HTTP_TIMEOUT_MS = 10_000

function getSemaphoreConfig() {
  const apiKey = process.env.SEMAPHORE_API_KEY?.trim() || ''
  const senderName = process.env.SEMAPHORE_SENDER_NAME?.trim() || ''
  const baseUrl =
    process.env.SEMAPHORE_API_BASE_URL?.trim().replace(/\/+$/, '') ||
    'https://api.semaphore.co'
  const webhookSecret = process.env.SEMAPHORE_WEBHOOK_SECRET?.trim() || ''
  return { apiKey, senderName, baseUrl, webhookSecret }
}

function classifySemaphoreError(status: number, bodyText: string): {
  category: SmsErrorCategory
  userMessage: string
  retryable: boolean
} {
  const lower = bodyText.toLowerCase()
  if (status === 401 || status === 403 || lower.includes('apikey') || lower.includes('unauthorized')) {
    return {
      category: 'unauthorized',
      userMessage: 'Semaphore rejected the configured API key.',
      retryable: false,
    }
  }
  if (lower.includes('balance') || lower.includes('credit') || lower.includes('insufficient')) {
    return {
      category: 'insufficient_credit',
      userMessage: 'Semaphore credit balance is insufficient.',
      retryable: false,
    }
  }
  if (status === 429 || lower.includes('rate')) {
    return {
      category: 'rate_limited',
      userMessage: 'Semaphore rate limit reached. Please retry shortly.',
      retryable: true,
    }
  }
  if (status === 400 || status === 422 || lower.includes('number') || lower.includes('sender')) {
    return {
      category: 'invalid_number',
      userMessage: 'SMS could not be delivered: recipient number or sender ID was rejected.',
      retryable: false,
    }
  }
  if (status >= 500) {
    return {
      category: 'provider_down',
      userMessage: 'Semaphore gateway is temporarily unavailable.',
      retryable: true,
    }
  }
  return {
    category: 'unknown',
    userMessage: `Semaphore rejected the message (HTTP ${status}).`,
    retryable: false,
  }
}

export const semaphoreAdapter: SmsProviderAdapter = {
  id: 'semaphore',
  metadata: SMS_PROVIDER_LABELS.semaphore,

  isConfigured() {
    return Boolean(getSemaphoreConfig().apiKey)
  },

  validateEnv() {
    if (!getSemaphoreConfig().apiKey) {
      return {
        ok: false,
        missing: ['SEMAPHORE_API_KEY'],
        message: 'SEMAPHORE_API_KEY is required when SMS_PROVIDER=semaphore.',
      }
    }
    return { ok: true }
  },

  async send(request: SmsSendRequest) {
    const cfg = getSemaphoreConfig()
    if (!cfg.apiKey) {
      return {
        ok: false,
        provider: 'semaphore',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: 'unconfigured',
        errorMessage: 'Semaphore API key is not configured on the server.',
        retryable: false,
      }
    }

    const formattedNumber = toPhilippinesLocal09(request.to) ?? request.to
    const params = new URLSearchParams({
      apikey: cfg.apiKey,
      number: formattedNumber,
      message: request.body,
    })
    if (cfg.senderName) {
      params.set('sendername', cfg.senderName)
    }

    let response: Response
    try {
      response = await fetch(`${cfg.baseUrl}/api/v4/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: params,
        signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
      })
    } catch (err) {
      return {
        ok: false,
        provider: 'semaphore',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: 'provider_down',
        errorMessage: 'Could not reach Semaphore SMS API.',
        internalError: err instanceof Error ? err.message : 'network error',
        retryable: true,
      }
    }

    const rawText = await response.text().catch(() => '')
    let parsed: unknown = null
    try {
      parsed = rawText ? JSON.parse(rawText) : null
    } catch {
      parsed = null
    }

    if (!response.ok) {
      const classified = classifySemaphoreError(response.status, rawText)
      return {
        ok: false,
        provider: 'semaphore',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: classified.category,
        errorMessage: classified.userMessage,
        internalError: `HTTP ${response.status}: ${rawText.slice(0, 240)}`,
        retryable: classified.retryable,
        rawStatusCode: response.status,
      }
    }

    const firstItem = Array.isArray(parsed)
      ? (parsed[0] as Record<string, unknown> | undefined)
      : typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : undefined

    const messageId =
      firstItem?.message_id != null ? String(firstItem.message_id) : null
    const providerStatus = String(firstItem?.status ?? '').toLowerCase()

    if (providerStatus === 'failed' || firstItem?.err_code) {
      return {
        ok: false,
        provider: 'semaphore',
        providerMessageId: messageId,
        deliveryStatus: 'failed',
        errorCategory: 'invalid_number',
        errorMessage: 'Semaphore rejected or failed to queue the recipient number.',
        internalError: `err_code=${String(firstItem?.err_code ?? 'unknown')}`,
        retryable: false,
        rawStatusCode: response.status,
      }
    }

    return {
      ok: true,
      provider: 'semaphore',
      providerMessageId: messageId,
      // Semaphore standard REST v4 does not provide push delivery webhooks out of the box.
      deliveryStatus: 'unconfirmed',
      retryable: false,
      rawStatusCode: response.status,
    }
  },

  async healthCheck(): Promise<SmsHealthCheckResult> {
    const checkedAt = new Date().toISOString()
    const cfg = getSemaphoreConfig()
    if (!cfg.apiKey) {
      return {
        ok: false,
        provider: 'semaphore',
        providerLabel: SMS_PROVIDER_LABELS.semaphore.label,
        configured: false,
        reachable: false,
        statusLabel: 'Not configured',
        summary: 'Missing SEMAPHORE_API_KEY in server environment.',
        checkedAt,
      }
    }

    try {
      const res = await fetch(
        `${cfg.baseUrl}/api/v4/account?apikey=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
        },
      )

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          provider: 'semaphore',
          providerLabel: SMS_PROVIDER_LABELS.semaphore.label,
          configured: true,
          reachable: true,
          statusLabel: 'Unauthorized',
          summary: 'Semaphore rejected the API key.',
          checkedAt,
        }
      }

      if (!res.ok) {
        return {
          ok: false,
          provider: 'semaphore',
          providerLabel: SMS_PROVIDER_LABELS.semaphore.label,
          configured: true,
          reachable: false,
          statusLabel: `HTTP ${res.status}`,
          summary: 'Semaphore account endpoint returned an error.',
          checkedAt,
        }
      }

      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
      const credits =
        typeof json?.credit_balance === 'number'
          ? json.credit_balance
          : Number(json?.credit_balance ?? NaN)
      const hasCredits = Number.isFinite(credits)
      const lowCredits = hasCredits && credits <= 0

      return {
        ok: !lowCredits,
        provider: 'semaphore',
        providerLabel: SMS_PROVIDER_LABELS.semaphore.label,
        configured: true,
        reachable: true,
        statusLabel: lowCredits ? 'No credits remaining' : 'Active & funded',
        summary: lowCredits
          ? 'Semaphore account is reachable, but credit balance is 0.'
          : 'Semaphore account verified and ready to send PH SMS.',
        details: {
          accountLabel: typeof json?.account_name === 'string' ? json.account_name : undefined,
          balanceLabel: hasCredits ? `${credits} SMS credit(s)` : undefined,
          warning: lowCredits ? 'Top up Semaphore credits before sending.' : undefined,
        },
        checkedAt,
      }
    } catch {
      return {
        ok: false,
        provider: 'semaphore',
        providerLabel: SMS_PROVIDER_LABELS.semaphore.label,
        configured: true,
        reachable: false,
        statusLabel: 'Unreachable',
        summary: 'Timed out or failed connecting to Semaphore API.',
        checkedAt,
      }
    }
  },

  parseDeliveryWebhook({ headers, rawBody }): SmsWebhookParseResult {
    const { webhookSecret } = getSemaphoreConfig()
    if (!webhookSecret) {
      return { valid: false, status: 503, reason: 'Webhook secret not configured.' }
    }

    const token = headers.get('x-webhook-secret')?.trim() ?? ''
    const expectedBuf = Buffer.from(webhookSecret, 'utf8')
    const tokenBuf = Buffer.from(token, 'utf8')
    if (tokenBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(tokenBuf, expectedBuf)) {
      return { valid: false, status: 401, reason: 'Invalid webhook secret.' }
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>
    } catch {
      return { valid: false, status: 400, reason: 'Invalid JSON payload.' }
    }

    const messageId = payload.message_id != null ? String(payload.message_id) : ''
    const status = String(payload.status ?? '').toLowerCase()
    if (!messageId) {
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'semaphore', reason: 'Missing message_id.' },
      }
    }

    const mapped =
      status === 'sent' || status === 'delivered'
        ? 'delivered'
        : status === 'failed' || status === 'refunded'
          ? 'failed'
          : null

    if (!mapped) {
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'semaphore', reason: `Status ${status} ignored.` },
      }
    }

    return {
      valid: true,
      event: {
        kind: 'delivery_status',
        provider: 'semaphore',
        providerMessageId: messageId,
        deliveryStatus: mapped,
        deliveredAt: mapped === 'delivered' ? new Date().toISOString() : null,
      },
    }
  },
}
