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

function getTwilioConfig() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim() || ''
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim() || ''
  const fromNumber = process.env.TWILIO_FROM_NUMBER?.trim() || ''
  const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID?.trim() || ''
  const statusCallbackUrl = process.env.TWILIO_STATUS_CALLBACK_URL?.trim() || ''
  const apiBase =
    process.env.TWILIO_API_BASE_URL?.trim().replace(/\/+$/, '') ||
    'https://api.twilio.com'
  return {
    accountSid,
    authToken,
    fromNumber,
    messagingServiceSid,
    statusCallbackUrl,
    apiBase,
  }
}

function classifyTwilioError(httpStatus: number, twilioCode?: number, message?: string): {
  category: SmsErrorCategory
  userMessage: string
  retryable: boolean
} {
  if (httpStatus === 401 || httpStatus === 403 || twilioCode === 20003 || twilioCode === 20005) {
    return {
      category: 'unauthorized',
      userMessage: 'Twilio authentication failed. Verify Account SID and Auth Token.',
      retryable: false,
    }
  }
  if (twilioCode === 21608) {
    return {
      category: 'invalid_number',
      userMessage: 'Twilio trial restriction: recipient number is not verified in your Twilio Console.',
      retryable: false,
    }
  }
  if (twilioCode === 21408) {
    return {
      category: 'invalid_number',
      userMessage: 'Twilio geo-permissions for the Philippines (+63) are disabled in your Twilio Console.',
      retryable: false,
    }
  }
  if (twilioCode === 21211 || twilioCode === 21614 || twilioCode === 21612 || twilioCode === 21606) {
    return {
      category: 'invalid_number',
      userMessage: 'SMS could not be delivered: recipient or sender number is invalid for SMS.',
      retryable: false,
    }
  }
  if (httpStatus === 402 || (message && /balance|funds|credit/i.test(message))) {
    return {
      category: 'insufficient_credit',
      userMessage: 'Twilio account balance is insufficient.',
      retryable: false,
    }
  }
  if (httpStatus === 429 || twilioCode === 20429) {
    return {
      category: 'rate_limited',
      userMessage: 'Twilio rate limit reached. Please retry shortly.',
      retryable: true,
    }
  }
  if (httpStatus >= 500) {
    return {
      category: 'provider_down',
      userMessage: 'Twilio API is temporarily unavailable.',
      retryable: true,
    }
  }
  if (httpStatus === 400 || httpStatus === 422) {
    return {
      category: 'invalid_number',
      userMessage: 'Twilio rejected the recipient number or sender configuration.',
      retryable: false,
    }
  }
  return {
    category: 'unknown',
    userMessage: `Twilio rejected the message (HTTP ${httpStatus}).`,
    retryable: false,
  }
}

export const twilioAdapter: SmsProviderAdapter = {
  id: 'twilio',
  metadata: SMS_PROVIDER_LABELS.twilio,

  isConfigured() {
    const cfg = getTwilioConfig()
    return Boolean(cfg.accountSid && cfg.authToken && (cfg.fromNumber || cfg.messagingServiceSid))
  },

  validateEnv() {
    const cfg = getTwilioConfig()
    const missing: string[] = []
    if (!cfg.accountSid) missing.push('TWILIO_ACCOUNT_SID')
    if (!cfg.authToken) missing.push('TWILIO_AUTH_TOKEN')
    if (!cfg.fromNumber && !cfg.messagingServiceSid) {
      missing.push('TWILIO_FROM_NUMBER')
    }
    if (missing.length > 0) {
      return {
        ok: false,
        missing,
        message: `Missing Twilio environment variables: ${missing.join(', ')}.`,
      }
    }
    return { ok: true }
  },

  async send(request: SmsSendRequest) {
    const cfg = getTwilioConfig()
    if (!cfg.accountSid || !cfg.authToken || (!cfg.fromNumber && !cfg.messagingServiceSid)) {
      return {
        ok: false,
        provider: 'twilio',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: 'unconfigured',
        errorMessage: 'Twilio SMS credentials are not configured on the server.',
        retryable: false,
      }
    }

    const bodyParams = new URLSearchParams({
      To: request.to,
      Body: request.body,
    })
    if (cfg.messagingServiceSid) {
      bodyParams.set('MessagingServiceSid', cfg.messagingServiceSid)
    } else {
      bodyParams.set('From', cfg.fromNumber)
    }
    if (cfg.statusCallbackUrl) {
      bodyParams.set('StatusCallback', cfg.statusCallbackUrl)
    }

    let response: Response
    try {
      response = await fetch(
        `${cfg.apiBase}/2010-04-01/Accounts/${cfg.accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: bodyParams,
          signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
        },
      )
    } catch (err) {
      return {
        ok: false,
        provider: 'twilio',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: 'provider_down',
        errorMessage: 'Could not connect to Twilio.',
        internalError: err instanceof Error ? err.message : 'network error',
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
      const twilioCode = typeof parsed?.code === 'number' ? parsed.code : undefined
      const twilioMessage = typeof parsed?.message === 'string' ? parsed.message : rawText
      const classified = classifyTwilioError(response.status, twilioCode, twilioMessage)
      return {
        ok: false,
        provider: 'twilio',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: classified.category,
        errorMessage: classified.userMessage,
        internalError: `HTTP ${response.status} code=${twilioCode ?? 'none'}: ${twilioMessage.slice(0, 200)}`,
        retryable: classified.retryable,
        rawStatusCode: response.status,
      }
    }

    const sid = typeof parsed?.sid === 'string' ? parsed.sid : null
    return {
      ok: true,
      provider: 'twilio',
      providerMessageId: sid,
      deliveryStatus: 'queued',
      retryable: false,
      rawStatusCode: response.status,
    }
  },

  async healthCheck(): Promise<SmsHealthCheckResult> {
    const checkedAt = new Date().toISOString()
    const cfg = getTwilioConfig()
    if (!cfg.accountSid || !cfg.authToken || (!cfg.fromNumber && !cfg.messagingServiceSid)) {
      return {
        ok: false,
        provider: 'twilio',
        providerLabel: SMS_PROVIDER_LABELS.twilio.label,
        configured: false,
        reachable: false,
        statusLabel: 'Not configured',
        summary: 'Missing TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_FROM_NUMBER.',
        checkedAt,
      }
    }

    try {
      const res = await fetch(
        `${cfg.apiBase}/2010-04-01/Accounts/${cfg.accountSid}.json`,
        {
          method: 'GET',
          headers: {
            Authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`,
          },
          signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
        },
      )

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          provider: 'twilio',
          providerLabel: SMS_PROVIDER_LABELS.twilio.label,
          configured: true,
          reachable: true,
          statusLabel: 'Unauthorized',
          summary: 'Twilio rejected TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN.',
          checkedAt,
        }
      }

      if (!res.ok) {
        return {
          ok: false,
          provider: 'twilio',
          providerLabel: SMS_PROVIDER_LABELS.twilio.label,
          configured: true,
          reachable: false,
          statusLabel: `HTTP ${res.status}`,
          summary: 'Twilio account lookup returned an HTTP error.',
          checkedAt,
        }
      }

      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
      const accountType = typeof json?.type === 'string' ? json.type : 'Unknown'
      const accountStatus = typeof json?.status === 'string' ? json.status : 'active'
      const isTrial = accountType.toLowerCase() === 'trial'
      const suspended = accountStatus.toLowerCase() !== 'active'

      return {
        ok: !suspended,
        provider: 'twilio',
        providerLabel: SMS_PROVIDER_LABELS.twilio.label,
        configured: true,
        reachable: true,
        statusLabel: suspended
          ? `Account ${accountStatus}`
          : isTrial
            ? 'Trial account (restricted)'
            : 'Active',
        summary: isTrial
          ? 'Twilio credentials are valid, but this is a Trial account (verified numbers only, no PH Alphanumeric Sender ID).'
          : suspended
            ? `Twilio account status is "${accountStatus}".`
            : 'Twilio credentials verified.',
        details: {
          accountLabel: `${accountType} (${accountStatus})`,
          warning: isTrial
            ? 'Trial accounts block unverified Philippine recipients and custom Sender IDs.'
            : undefined,
        },
        checkedAt,
      }
    } catch {
      return {
        ok: false,
        provider: 'twilio',
        providerLabel: SMS_PROVIDER_LABELS.twilio.label,
        configured: true,
        reachable: false,
        statusLabel: 'Unreachable',
        summary: 'Timed out or failed reaching Twilio API.',
        checkedAt,
      }
    }
  },

  parseDeliveryWebhook({ headers, rawBody, url }): SmsWebhookParseResult {
    const cfg = getTwilioConfig()
    if (!cfg.authToken) {
      return { valid: false, status: 503, reason: 'Twilio auth token not configured.' }
    }

    const signature = headers.get('x-twilio-signature')?.trim() ?? ''
    if (!signature) {
      return { valid: false, status: 401, reason: 'Missing X-Twilio-Signature header.' }
    }

    const params = new URLSearchParams(rawBody)
    const sortedKeys = Array.from(params.keys()).sort()
    const dataToSign =
      url + sortedKeys.map((k) => `${k}${params.get(k) ?? ''}`).join('')
    const expected = crypto
      .createHmac('sha1', cfg.authToken)
      .update(dataToSign)
      .digest('base64')

    const sigBuf = Buffer.from(signature, 'utf8')
    const expBuf = Buffer.from(expected, 'utf8')
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false, status: 401, reason: 'Invalid Twilio webhook signature.' }
    }

    const messageSid = params.get('MessageSid') ?? ''
    const messageStatus = (params.get('MessageStatus') ?? '').toLowerCase()
    if (!messageSid) {
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'twilio', reason: 'Missing MessageSid.' },
      }
    }

    const statusMap: Record<string, Extract<SmsDeliveryStatus, 'sent' | 'delivered' | 'failed'>> = {
      sent: 'sent',
      delivered: 'delivered',
      undelivered: 'failed',
      failed: 'failed',
    }
    const mapped = statusMap[messageStatus]
    if (!mapped) {
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'twilio', reason: `Status ${messageStatus} ignored.` },
      }
    }

    return {
      valid: true,
      event: {
        kind: 'delivery_status',
        provider: 'twilio',
        providerMessageId: messageSid,
        deliveryStatus: mapped,
        deliveredAt: mapped === 'delivered' ? new Date().toISOString() : null,
      },
    }
  },
}
