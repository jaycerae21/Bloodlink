import 'server-only'

import crypto from 'node:crypto'
import type {
  SmsDeliveryStatus,
  SmsErrorCategory,
  SmsHealthCheckResult,
  SmsProviderAdapter,
  SmsSendRequest,
  SmsWebhookParseResult,
} from '@/lib/sms/types'
import { SMS_PROVIDER_LABELS } from '@/lib/sms/types'

const SMS_HTTP_TIMEOUT_MS = 10_000
const WEBHOOK_REPLAY_WINDOW_SECONDS = 300

function getUniSmsConfig() {
  const apiKey = process.env.UNISMS_API_KEY?.trim() || ''
  const senderName = process.env.UNISMS_SENDER_NAME?.trim() || ''
  const baseUrl =
    process.env.UNISMS_API_BASE_URL?.trim().replace(/\/+$/, '') ||
    'https://unismsapi.com'
  const webhookSecret = process.env.UNISMS_WEBHOOK_SECRET?.trim() || ''
  return { apiKey, senderName, baseUrl, webhookSecret }
}

function buildBasicAuthHeader(apiKey: string): string {
  return `Basic ${Buffer.from(`${apiKey}:`).toString('base64')}`
}

function extractUniSmsErrorDetail(
  parsed: Record<string, unknown> | null,
  rawText: string,
  status: number,
): string {
  if (parsed) {
    if (typeof parsed.message === 'string' && parsed.message) return parsed.message
    if (typeof parsed.errors === 'string' && parsed.errors) return parsed.errors
    if (parsed.errors && typeof parsed.errors === 'object') {
      return JSON.stringify(parsed.errors)
    }
    if (typeof parsed.error === 'string' && parsed.error) return parsed.error
  }
  return rawText || `HTTP ${status}`
}

function classifyUniSmsError(
  status: number,
  parsed: Record<string, unknown> | null,
  detail: string,
): {
  category: SmsErrorCategory
  userMessage: string
  retryable: boolean
} {
  const lower = detail.toLowerCase()
  const errorCode = typeof parsed?.error === 'string' ? parsed.error.toLowerCase() : ''

  if (status === 401 || lower.includes('invalid or missing api key') || lower.includes('banned')) {
    return {
      category: 'unauthorized',
      userMessage: 'SMS provider credentials were rejected. Check your UniSMS API key.',
      retryable: false,
    }
  }

  if (status === 403 || errorCode === 'ip_not_allowed') {
    return {
      category: 'unauthorized',
      userMessage:
        errorCode === 'ip_not_allowed'
          ? 'Server IP is not on your UniSMS API key allowlist.'
          : 'UniSMS rejected the configured API key or Sender ID.',
      retryable: false,
    }
  }

  if (
    status === 402 ||
    lower.includes('insufficient credit') ||
    lower.includes('postpaid cap') ||
    lower.includes('credit') ||
    lower.includes('balance')
  ) {
    return {
      category: 'insufficient_credit',
      userMessage: 'Insufficient SMS credits or UniSMS monthly cap reached.',
      retryable: false,
    }
  }

  if (status === 429 || lower.includes('too many requests')) {
    return {
      category: 'rate_limited',
      userMessage: 'SMS gateway rate limit reached. Please retry shortly.',
      retryable: true,
    }
  }

  if (
    status === 400 ||
    status === 422 ||
    lower.includes('recipient') ||
    lower.includes('phone') ||
    lower.includes('sender') ||
    lower.includes('skipped')
  ) {
    return {
      category: 'invalid_number',
      userMessage:
        'SMS could not be delivered: recipient mobile number, sender ID, or message payload was rejected.',
      retryable: false,
    }
  }

  if (status >= 500 || errorCode === 'origin_unverified') {
    return {
      category: 'provider_down',
      userMessage: 'UniSMS gateway is temporarily unavailable.',
      retryable: true,
    }
  }

  return {
    category: 'unknown',
    userMessage: `SMS provider rejected the message (HTTP ${status}).`,
    retryable: false,
  }
}

function mapUniSmsStatus(
  rawStatus: string,
  hasWebhookSecret: boolean,
): SmsDeliveryStatus {
  const normalized = rawStatus.trim().toLowerCase()
  if (normalized === 'failed' || normalized === 'skipped') return 'failed'
  if (normalized === 'delivered') return 'delivered'
  if (normalized === 'sent') {
    return hasWebhookSecret ? 'sent' : 'unconfirmed'
  }
  return hasWebhookSecret ? 'queued' : 'unconfirmed'
}

export async function fetchUniSmsMessageStatus(referenceId: string): Promise<
  | {
      ok: true
      referenceId: string
      deliveryStatus: SmsDeliveryStatus
      rawStatus: string
      creditsUsed?: number
    }
  | { ok: false; error: string }
> {
  const cfg = getUniSmsConfig()
  if (!cfg.apiKey) {
    return { ok: false, error: 'SMS provider not configured.' }
  }

  const trimmedId = referenceId.trim()
  if (!trimmedId) {
    return { ok: false, error: 'Missing message reference ID.' }
  }

  try {
    const res = await fetch(
      `${cfg.baseUrl}/api/sms/${encodeURIComponent(trimmedId)}`,
      {
        method: 'GET',
        headers: {
          Authorization: buildBasicAuthHeader(cfg.apiKey),
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
      },
    )

    const rawText = await res.text().catch(() => '')
    let parsed: Record<string, unknown> | null = null
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null
    } catch {
      parsed = null
    }

    if (!res.ok) {
      const detail = extractUniSmsErrorDetail(parsed, rawText, res.status)
      return {
        ok: false,
        error: `UniSMS status lookup failed (HTTP ${res.status}): ${detail.slice(0, 160)}`,
      }
    }

    const msgObj =
      parsed && typeof parsed.message === 'object' && parsed.message !== null
        ? (parsed.message as Record<string, unknown>)
        : parsed

    const rawStatus = String(msgObj?.status ?? parsed?.status ?? 'pending').toLowerCase()
    const creditsUsed =
      typeof msgObj?.credits_used === 'number'
        ? msgObj.credits_used
        : typeof parsed?.credits_used === 'number'
          ? parsed.credits_used
          : undefined

    const deliveryStatus: SmsDeliveryStatus =
      rawStatus === 'delivered'
        ? 'delivered'
        : rawStatus === 'sent'
          ? 'sent'
          : rawStatus === 'failed' || rawStatus === 'skipped'
            ? 'failed'
            : cfg.webhookSecret
              ? 'queued'
              : 'unconfirmed'

    return {
      ok: true,
      referenceId: String(msgObj?.reference_id ?? parsed?.reference_id ?? trimmedId),
      deliveryStatus,
      rawStatus,
      creditsUsed,
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not reach UniSMS API.',
    }
  }
}

function timingSafeHexOrTextEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8')
  const bBuf = Buffer.from(b, 'utf8')
  return aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf)
}

export const unismsAdapter: SmsProviderAdapter = {
  id: 'unisms',
  metadata: SMS_PROVIDER_LABELS.unisms,

  isConfigured() {
    return Boolean(getUniSmsConfig().apiKey)
  },

  validateEnv() {
    const { apiKey } = getUniSmsConfig()
    if (!apiKey) {
      return {
        ok: false,
        missing: ['UNISMS_API_KEY'],
        message: 'SMS provider not configured: UNISMS_API_KEY is required when SMS_PROVIDER=unisms.',
      }
    }
    return { ok: true }
  },

  async send(request: SmsSendRequest) {
    const cfg = getUniSmsConfig()
    if (!cfg.apiKey) {
      return {
        ok: false,
        provider: 'unisms',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: 'unconfigured',
        errorMessage: 'SMS provider not configured on the server.',
        internalError: 'SMS provider not configured: missing UNISMS_API_KEY.',
        retryable: false,
      }
    }

    const payload: Record<string, unknown> = {
      recipient: request.to,
      content: request.body,
    }
    if (cfg.senderName) {
      payload.sender_id = cfg.senderName
    }
    if (request.idempotencyKey) {
      payload.metadata = { idempotency_key: request.idempotencyKey }
    }

    let response: Response
    try {
      response = await fetch(`${cfg.baseUrl}/api/sms`, {
        method: 'POST',
        headers: {
          Authorization: buildBasicAuthHeader(cfg.apiKey),
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'network error'
      return {
        ok: false,
        provider: 'unisms',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: 'provider_down',
        errorMessage: 'Could not reach the UniSMS gateway.',
        internalError: msg,
        retryable: true,
      }
    }

    const rawText = await response.text().catch(() => '')
    let parsed: Record<string, unknown> | null = null
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null
    } catch {
      parsed = null
    }

    if (!response.ok) {
      const detail = extractUniSmsErrorDetail(parsed, rawText, response.status)
      const classified = classifyUniSmsError(response.status, parsed, detail)
      const retryAfterMs = response.headers.get('x-retry-after-ms')
      const retryHint = retryAfterMs ? ` retry_after_ms=${retryAfterMs}` : ''
      return {
        ok: false,
        provider: 'unisms',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: classified.category,
        errorMessage: classified.userMessage,
        internalError: `HTTP ${response.status}${retryHint}: ${detail.slice(0, 240)}`,
        retryable: classified.retryable,
        rawStatusCode: response.status,
      }
    }

    const msgObj =
      parsed && typeof parsed.message === 'object' && parsed.message !== null
        ? (parsed.message as Record<string, unknown>)
        : parsed

    const rawId =
      msgObj?.reference_id ?? parsed?.reference_id ?? msgObj?.id ?? parsed?.id
    const providerMessageId = rawId != null ? String(rawId) : null
    const rawStatus = String(msgObj?.status ?? parsed?.status ?? 'pending').toLowerCase()

    if (rawStatus === 'failed' || rawStatus === 'skipped') {
      return {
        ok: false,
        provider: 'unisms',
        providerMessageId,
        deliveryStatus: 'failed',
        errorCategory: rawStatus === 'skipped' ? 'invalid_number' : 'unknown',
        errorMessage:
          rawStatus === 'skipped'
            ? 'UniSMS skipped this recipient (invalid number or unsupported network for the active Sender ID).'
            : 'UniSMS reported that the message could not be sent.',
        internalError: `status=${rawStatus}`,
        retryable: false,
        rawStatusCode: response.status,
      }
    }

    return {
      ok: true,
      provider: 'unisms',
      providerMessageId,
      deliveryStatus: mapUniSmsStatus(rawStatus, Boolean(cfg.webhookSecret)),
      retryable: false,
      rawStatusCode: response.status,
    }
  },

  async healthCheck(): Promise<SmsHealthCheckResult> {
    const checkedAt = new Date().toISOString()
    const cfg = getUniSmsConfig()
    if (!cfg.apiKey) {
      return {
        ok: false,
        provider: 'unisms',
        providerLabel: SMS_PROVIDER_LABELS.unisms.label,
        configured: false,
        reachable: false,
        statusLabel: 'Not configured',
        summary: 'SMS provider not configured: missing UNISMS_API_KEY in server environment.',
        checkedAt,
      }
    }

    try {
      const res = await fetch(`${cfg.baseUrl}/api/account`, {
        method: 'GET',
        headers: {
          Authorization: buildBasicAuthHeader(cfg.apiKey),
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
      })

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          provider: 'unisms',
          providerLabel: SMS_PROVIDER_LABELS.unisms.label,
          configured: true,
          reachable: true,
          statusLabel: 'Unauthorized',
          summary: 'UniSMS rejected the configured API key or origin IP.',
          checkedAt,
        }
      }

      if (!res.ok) {
        return {
          ok: false,
          provider: 'unisms',
          providerLabel: SMS_PROVIDER_LABELS.unisms.label,
          configured: true,
          reachable: false,
          statusLabel: `HTTP ${res.status}`,
          summary: 'UniSMS account endpoint returned an error.',
          checkedAt,
        }
      }

      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
      const accountStatus = typeof json?.status === 'string' ? json.status.toLowerCase() : 'active'
      const billing = typeof json?.billing === 'string' ? json.billing.toLowerCase() : 'prepaid'
      const email = typeof json?.email === 'string' ? json.email : undefined
      const postpaidObj =
        json?.postpaid && typeof json.postpaid === 'object'
          ? (json.postpaid as Record<string, unknown>)
          : null

      if (accountStatus === 'banned' || accountStatus === 'suspended') {
        return {
          ok: false,
          provider: 'unisms',
          providerLabel: SMS_PROVIDER_LABELS.unisms.label,
          configured: true,
          reachable: true,
          statusLabel: 'Account suspended',
          summary: `UniSMS account status is "${accountStatus}".`,
          details: { accountLabel: email },
          checkedAt,
        }
      }

      const senderWarning = !cfg.senderName
        ? 'No UNISMS_SENDER_NAME set. UniSMS default testing Sender ID ("Unisoft") delivers to Globe/DITO only; register a custom Sender ID for Smart/TNT/Sun.'
        : undefined

      if (billing === 'postpaid' && postpaidObj) {
        const suspended = postpaidObj.suspended === true
        const capRemaining =
          typeof postpaidObj.cap_remaining === 'number'
            ? postpaidObj.cap_remaining
            : Number(postpaidObj.cap_remaining ?? NaN)
        const hasCap = Number.isFinite(capRemaining)
        const capExhausted = hasCap && capRemaining <= 0

        return {
          ok: !suspended && !capExhausted,
          provider: 'unisms',
          providerLabel: SMS_PROVIDER_LABELS.unisms.label,
          configured: true,
          reachable: true,
          statusLabel: suspended
            ? 'Postpaid suspended'
            : capExhausted
              ? 'Insufficient SMS credits'
              : 'Active (Postpaid)',
          summary: suspended
            ? 'UniSMS postpaid account is suspended.'
            : capExhausted
              ? 'UniSMS postpaid monthly credit cap is exhausted.'
              : 'UniSMS postpaid account verified and ready to send PH SMS.',
          details: {
            accountLabel: email ? `${email} (Postpaid)` : 'Postpaid',
            balanceLabel: hasCap ? `${capRemaining} credit(s) remaining` : undefined,
            warning: capExhausted
              ? 'Increase your UniSMS postpaid monthly cap or top up prepaid credits before sending.'
              : senderWarning,
          },
          checkedAt,
        }
      }

      const credits =
        typeof json?.sms_credits === 'number'
          ? json.sms_credits
          : Number(json?.sms_credits ?? NaN)
      const hasCredits = Number.isFinite(credits)
      const lowCredits = hasCredits && credits <= 0

      return {
        ok: !lowCredits,
        provider: 'unisms',
        providerLabel: SMS_PROVIDER_LABELS.unisms.label,
        configured: true,
        reachable: true,
        statusLabel: lowCredits ? 'Insufficient SMS credits' : 'Active & funded',
        summary: lowCredits
          ? 'UniSMS account is reachable, but SMS credit balance is 0.'
          : 'UniSMS account verified and ready to send PH SMS.',
        details: {
          accountLabel: email ? `${email} (Prepaid)` : 'Prepaid',
          balanceLabel: hasCredits ? `${credits} SMS credit(s)` : undefined,
          warning: lowCredits
            ? 'Top up UniSMS credits before sending.'
            : senderWarning,
        },
        checkedAt,
      }
    } catch {
      return {
        ok: false,
        provider: 'unisms',
        providerLabel: SMS_PROVIDER_LABELS.unisms.label,
        configured: true,
        reachable: false,
        statusLabel: 'Unreachable',
        summary: 'Timed out or failed connecting to UniSMS API.',
        checkedAt,
      }
    }
  },

  parseDeliveryWebhook({ headers, rawBody }): SmsWebhookParseResult {
    const { webhookSecret } = getUniSmsConfig()
    if (!webhookSecret) {
      return { valid: false, status: 503, reason: 'Webhook secret not configured.' }
    }

    const sigHeader = headers.get('webhook-signature')?.trim() ?? ''
    const timestampHeader = headers.get('webhook-timestamp')?.trim() ?? ''
    const webhookId = headers.get('webhook-id')?.trim() ?? ''
    const secretHeader = headers.get('webhook-secret-key')?.trim() ?? ''

    if (sigHeader && timestampHeader && webhookId) {
      const tsSeconds = Number.parseInt(timestampHeader, 10)
      const nowSeconds = Math.floor(Date.now() / 1000)
      if (
        !Number.isFinite(tsSeconds) ||
        Math.abs(nowSeconds - tsSeconds) > WEBHOOK_REPLAY_WINDOW_SECONDS
      ) {
        return { valid: false, status: 401, reason: 'Stale or invalid webhook-timestamp.' }
      }

      const providedHex = sigHeader.replace(/^v1=/i, '').toLowerCase()
      const expectedHex = crypto
        .createHmac('sha256', webhookSecret)
        .update(`${webhookId}.${timestampHeader}.${rawBody}`)
        .digest('hex')
        .toLowerCase()

      if (!timingSafeHexOrTextEqual(providedHex, expectedHex)) {
        return { valid: false, status: 401, reason: 'Invalid webhook signature.' }
      }
    } else if (secretHeader) {
      if (!timingSafeHexOrTextEqual(secretHeader, webhookSecret)) {
        return { valid: false, status: 401, reason: 'Invalid webhook secret key.' }
      }
    } else {
      return {
        valid: false,
        status: 401,
        reason: 'Missing webhook-secret-key or signed webhook headers.',
      }
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>
    } catch {
      return { valid: false, status: 400, reason: 'Invalid JSON payload.' }
    }

    const eventName = String(payload.event ?? '').toLowerCase()
    const msgObj =
      payload.message && typeof payload.message === 'object' && payload.message !== null
        ? (payload.message as Record<string, unknown>)
        : null

    const rawMsgId =
      msgObj?.reference_id ?? payload.reference_id ?? payload.id
    const messageId = rawMsgId ? String(rawMsgId) : ''

    if (!messageId) {
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'unisms', reason: 'Missing message reference_id.' },
      }
    }

    const msgStatus = String(msgObj?.status ?? '').toLowerCase()
    const statusMap: Record<string, Extract<SmsDeliveryStatus, 'sent' | 'delivered' | 'failed'>> = {
      'message.sent': 'sent',
      'message.delivered': 'delivered',
      'message.failed': 'failed',
    }
    const mapped =
      statusMap[eventName] ??
      (msgStatus === 'sent'
        ? 'sent'
        : msgStatus === 'delivered'
          ? 'delivered'
          : msgStatus === 'failed'
            ? 'failed'
            : undefined)

    if (!mapped) {
      return {
        valid: true,
        event: {
          kind: 'ignored',
          provider: 'unisms',
          reason: `Unhandled UniSMS event ${eventName || msgStatus || 'unknown'}.`,
        },
      }
    }

    const failReason =
      typeof msgObj?.fail_reason === 'string' ? msgObj.fail_reason.toLowerCase() : ''
    const errorCategory: SmsErrorCategory | null =
      mapped === 'failed'
        ? failReason.includes('credit') || failReason.includes('balance')
          ? 'insufficient_credit'
          : failReason.includes('number') || failReason.includes('invalid')
            ? 'invalid_number'
            : 'unknown'
        : null

    return {
      valid: true,
      event: {
        kind: 'delivery_status',
        provider: 'unisms',
        providerMessageId: messageId,
        deliveryStatus: mapped,
        deliveredAt: mapped === 'delivered' ? new Date().toISOString() : null,
        errorCategory,
      },
    }
  },
}
