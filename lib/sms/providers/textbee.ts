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

function getTextBeeConfig() {
  const apiKey = process.env.TEXTBEE_API_KEY?.trim() || ''
  const deviceId = process.env.TEXTBEE_DEVICE_ID?.trim() || ''
  const simSlotRaw = process.env.TEXTBEE_SIM_SLOT_INDEX?.trim()
  const simSlotIndex =
    simSlotRaw !== undefined && simSlotRaw !== '' && /^\d+$/.test(simSlotRaw)
      ? Number.parseInt(simSlotRaw, 10)
      : undefined
  const baseUrl =
    process.env.TEXTBEE_API_BASE_URL?.trim().replace(/\/+$/, '') ||
    'https://api.textbee.dev'
  const webhookSecret = process.env.TEXTBEE_WEBHOOK_SECRET?.trim() || ''
  return { apiKey, deviceId, simSlotIndex, baseUrl, webhookSecret }
}

function classifyTextBeeError(status: number, bodyText: string): {
  category: SmsErrorCategory
  userMessage: string
  retryable: boolean
} {
  const lower = bodyText.toLowerCase()
  if (status === 401 || status === 403 || lower.includes('unauthorized') || lower.includes('invalid api key')) {
    return {
      category: 'unauthorized',
      userMessage: 'SMS provider credentials were rejected. Check your TextBee API key.',
      retryable: false,
    }
  }
  if (lower.includes('offline') || lower.includes('no online device') || lower.includes('device not connected') || lower.includes('not active')) {
    return {
      category: 'device_offline',
      userMessage: 'Gateway Android phone is offline or unreachable in TextBee.',
      retryable: true,
    }
  }
  if (status === 402 || lower.includes('limit') || lower.includes('quota') || lower.includes('credit')) {
    return {
      category: 'insufficient_credit',
      userMessage: 'SMS gateway plan limit or carrier load appears exhausted.',
      retryable: false,
    }
  }
  if (status === 429) {
    return {
      category: 'rate_limited',
      userMessage: 'SMS gateway rate limit reached. Please retry shortly.',
      retryable: true,
    }
  }
  if (status === 400 || status === 422 || lower.includes('invalid') || lower.includes('recipient') || lower.includes('phone')) {
    return {
      category: 'invalid_number',
      userMessage: 'SMS could not be delivered: recipient mobile number or message payload was rejected.',
      retryable: false,
    }
  }
  if (status >= 500) {
    return {
      category: 'provider_down',
      userMessage: 'TextBee gateway is temporarily unavailable.',
      retryable: true,
    }
  }
  return {
    category: 'unknown',
    userMessage: `SMS provider rejected the message (HTTP ${status}).`,
    retryable: false,
  }
}

export const textbeeAdapter: SmsProviderAdapter = {
  id: 'textbee',
  metadata: SMS_PROVIDER_LABELS.textbee,

  isConfigured() {
    return Boolean(getTextBeeConfig().apiKey)
  },

  validateEnv() {
    const { apiKey } = getTextBeeConfig()
    if (!apiKey) {
      return {
        ok: false,
        missing: ['TEXTBEE_API_KEY'],
        message: 'TEXTBEE_API_KEY is required when SMS_PROVIDER=textbee.',
      }
    }
    return { ok: true }
  },

  async send(request: SmsSendRequest) {
    const cfg = getTextBeeConfig()
    if (!cfg.apiKey) {
      return {
        ok: false,
        provider: 'textbee',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: 'unconfigured',
        errorMessage: 'TextBee API key is not configured on the server.',
        retryable: false,
      }
    }

    const payload: Record<string, unknown> = {
      recipients: [request.to],
      message: request.body,
    }
    if (cfg.deviceId) payload.deviceId = cfg.deviceId
    if (cfg.simSlotIndex !== undefined) payload.simSlotIndex = cfg.simSlotIndex

    let response: Response
    try {
      response = await fetch(`${cfg.baseUrl}/api/v1/gateway/send-sms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': cfg.apiKey,
          ...(request.idempotencyKey ? { 'Idempotency-Key': request.idempotencyKey } : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'network error'
      return {
        ok: false,
        provider: 'textbee',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: 'provider_down',
        errorMessage: 'Could not reach the TextBee SMS gateway.',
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
      const errorDetail =
        (typeof parsed?.error === 'string' && parsed.error) ||
        (typeof parsed?.message === 'string' && parsed.message) ||
        rawText ||
        `HTTP ${response.status}`
      const classified = classifyTextBeeError(response.status, errorDetail)
      return {
        ok: false,
        provider: 'textbee',
        providerMessageId: null,
        deliveryStatus: 'failed',
        errorCategory: classified.category,
        errorMessage: classified.userMessage,
        internalError: `HTTP ${response.status}: ${errorDetail.slice(0, 240)}`,
        retryable: classified.retryable,
        rawStatusCode: response.status,
      }
    }

    const dataObj =
      parsed && typeof parsed.data === 'object' && parsed.data !== null
        ? (parsed.data as Record<string, unknown>)
        : parsed

    const rawId =
      dataObj?.smsBatchId ?? dataObj?._id ?? dataObj?.id ?? parsed?.smsBatchId ?? parsed?.id
    const providerMessageId = rawId != null ? String(rawId) : null

    return {
      ok: true,
      provider: 'textbee',
      providerMessageId,
      deliveryStatus: 'queued',
      retryable: false,
      rawStatusCode: response.status,
    }
  },

  async healthCheck(): Promise<SmsHealthCheckResult> {
    const checkedAt = new Date().toISOString()
    const cfg = getTextBeeConfig()
    if (!cfg.apiKey) {
      return {
        ok: false,
        provider: 'textbee',
        providerLabel: SMS_PROVIDER_LABELS.textbee.label,
        configured: false,
        reachable: false,
        statusLabel: 'Not configured',
        summary: 'Missing TEXTBEE_API_KEY in server environment.',
        checkedAt,
      }
    }

    try {
      const res = await fetch(`${cfg.baseUrl}/api/v1/gateway/devices`, {
        method: 'GET',
        headers: {
          'x-api-key': cfg.apiKey,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(SMS_HTTP_TIMEOUT_MS),
      })

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          provider: 'textbee',
          providerLabel: SMS_PROVIDER_LABELS.textbee.label,
          configured: true,
          reachable: true,
          statusLabel: 'Unauthorized',
          summary: 'TextBee rejected the configured API key.',
          checkedAt,
        }
      }

      if (!res.ok) {
        return {
          ok: false,
          provider: 'textbee',
          providerLabel: SMS_PROVIDER_LABELS.textbee.label,
          configured: true,
          reachable: false,
          statusLabel: `HTTP ${res.status}`,
          summary: 'TextBee gateway health endpoint returned an error.',
          checkedAt,
        }
      }

      const json = (await res.json().catch(() => null)) as
        | unknown[]
        | { data?: unknown[]; devices?: unknown[] }
        | null
      const devicesRaw = Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.devices)
            ? json.devices
            : []

      const devices = devicesRaw.filter(
        (d): d is Record<string, unknown> => typeof d === 'object' && d !== null,
      )

      if (devices.length === 0) {
        return {
          ok: false,
          provider: 'textbee',
          providerLabel: SMS_PROVIDER_LABELS.textbee.label,
          configured: true,
          reachable: true,
          statusLabel: 'No Android device paired',
          deviceOffline: true,
          summary:
            'API key is valid, but no Android gateway device is registered on this account.',
          details: {
            balanceLabel: 'Carrier SIM load (phone required)',
            warning: 'Pair your Android phone in the TextBee app before sending SMS.',
          },
          checkedAt,
        }
      }

      const targetDevice =
        (cfg.deviceId
          ? devices.find(
              (d) =>
                String(d._id ?? d.id ?? d.deviceId ?? '') === cfg.deviceId,
            )
          : undefined) ?? devices[0]

      const enabled = targetDevice.enabled !== false
      const explicitOnline =
        typeof targetDevice.isOnline === 'boolean'
          ? targetDevice.isOnline
          : typeof targetDevice.online === 'boolean'
            ? targetDevice.online
            : null
      const heartbeatRaw =
        typeof targetDevice.lastHeartbeat === 'string'
          ? targetDevice.lastHeartbeat
          : typeof targetDevice.updatedAt === 'string'
            ? targetDevice.updatedAt
            : null
      const heartbeatAgeMs = heartbeatRaw
        ? Date.now() - new Date(heartbeatRaw).getTime()
        : null
      const staleHeartbeat =
        heartbeatAgeMs !== null && Number.isFinite(heartbeatAgeMs) && heartbeatAgeMs > 15 * 60 * 1000

      const deviceOffline = !enabled || explicitOnline === false || staleHeartbeat
      const deviceName = String(
        targetDevice.model ?? targetDevice.name ?? targetDevice.brand ?? 'Android device',
      )

      return {
        ok: !deviceOffline,
        provider: 'textbee',
        providerLabel: SMS_PROVIDER_LABELS.textbee.label,
        configured: true,
        reachable: true,
        deviceOffline,
        statusLabel: deviceOffline ? 'Gateway phone offline' : 'Connected & device online',
        summary: deviceOffline
          ? `Gateway device "${deviceName}" appears offline or disabled. Keep the phone powered on, unlocked from battery optimization, and connected to internet.`
          : `TextBee gateway ready on "${deviceName}".`,
        details: {
          balanceLabel: 'Uses client SIM plan / promo load',
          deviceLabel: deviceName,
          warning: deviceOffline
            ? 'Check Android Wi-Fi/mobile data and ensure TextBee is running in the background.'
            : undefined,
        },
        checkedAt,
      }
    } catch {
      return {
        ok: false,
        provider: 'textbee',
        providerLabel: SMS_PROVIDER_LABELS.textbee.label,
        configured: true,
        reachable: false,
        statusLabel: 'Unreachable',
        summary: 'Timed out or failed connecting to TextBee API.',
        checkedAt,
      }
    }
  },

  parseDeliveryWebhook({ headers, rawBody }): SmsWebhookParseResult {
    const { webhookSecret } = getTextBeeConfig()
    if (!webhookSecret) {
      return { valid: false, status: 503, reason: 'Webhook secret not configured.' }
    }

    const signatureHeader = headers.get('x-textbee-signature')?.trim() ?? ''
    if (!signatureHeader) {
      return { valid: false, status: 401, reason: 'Missing X-Textbee-Signature header.' }
    }

    const cleanSig = signatureHeader.replace(/^sha256=/i, '').toLowerCase()
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex')
      .toLowerCase()

    const sigBuf = Buffer.from(cleanSig, 'utf8')
    const expBuf = Buffer.from(expected, 'utf8')
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false, status: 401, reason: 'Invalid webhook signature.' }
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>
    } catch {
      return { valid: false, status: 400, reason: 'Invalid JSON payload.' }
    }

    const eventType = String(payload.webhookEvent ?? payload.event ?? '').toUpperCase()
    const rawMsgId = payload.smsId ?? payload.smsBatchId ?? payload.messageId ?? payload.id
    const messageId = rawMsgId ? String(rawMsgId) : ''

    if (eventType === 'MESSAGE_RECEIVED') {
      const fromPhone = typeof payload.sender === 'string' ? payload.sender : ''
      const text = typeof payload.message === 'string' ? payload.message.trim() : ''
      const upper = text.toUpperCase()
      if (['STOP', 'UNSUBSCRIBE', 'CANCEL', 'OPT OUT', 'OPTOUT'].includes(upper)) {
        return {
          valid: true,
          event: {
            kind: 'inbound_opt_out',
            provider: 'textbee',
            fromPhone,
            keyword: upper,
          },
        }
      }
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'textbee', reason: 'Non-opt-out inbound SMS.' },
      }
    }

    if (!messageId) {
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'textbee', reason: 'Missing message identifier.' },
      }
    }

    const statusMap: Record<string, Extract<SmsDeliveryStatus, 'sent' | 'delivered' | 'failed'>> = {
      MESSAGE_SENT: 'sent',
      MESSAGE_DELIVERED: 'delivered',
      MESSAGE_FAILED: 'failed',
    }

    const mapped = statusMap[eventType]
    if (!mapped) {
      return {
        valid: true,
        event: { kind: 'ignored', provider: 'textbee', reason: `Unhandled event ${eventType || 'unknown'}.` },
      }
    }

    return {
      valid: true,
      event: {
        kind: 'delivery_status',
        provider: 'textbee',
        providerMessageId: messageId,
        deliveryStatus: mapped,
        deliveredAt:
          mapped === 'delivered'
            ? (typeof payload.deliveredAt === 'string' ? payload.deliveredAt : new Date().toISOString())
            : null,
        errorCategory: mapped === 'failed' ? 'unknown' : null,
      },
    }
  },
}
