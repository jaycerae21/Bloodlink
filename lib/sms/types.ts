export const SMS_PROVIDER_IDS = ['textbee', 'semaphore', 'twilio', 'fake'] as const

export type SmsProviderId = (typeof SMS_PROVIDER_IDS)[number]

export type SmsErrorCategory =
  | 'invalid_number'
  | 'insufficient_credit'
  | 'rate_limited'
  | 'provider_down'
  | 'device_offline'
  | 'unauthorized'
  | 'unconfigured'
  | 'unknown'

export type SmsDeliveryStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'unconfirmed'

export type SmsSegmentInfo = {
  encoding: 'gsm7' | 'ucs2'
  length: number
  units: number
  segments: number
  perSegmentLimit: number
  remainingInSegment: number
}

export type SmsSendRequest = {
  to: string
  body: string
  idempotencyKey?: string
}

export type SmsSendResult = {
  ok: boolean
  provider: SmsProviderId
  providerMessageId: string | null
  deliveryStatus: SmsDeliveryStatus
  errorCategory?: SmsErrorCategory
  errorMessage?: string
  internalError?: string
  retryable: boolean
  attemptCount: number
  segments: SmsSegmentInfo
  rawStatusCode?: number
}

export type SmsHealthCheckResult = {
  ok: boolean
  provider: SmsProviderId
  providerLabel: string
  configured: boolean
  reachable: boolean
  statusLabel: string
  summary: string
  deviceOffline?: boolean
  details?: {
    balanceLabel?: string
    accountLabel?: string
    deviceLabel?: string
    warning?: string
  }
  checkedAt: string
}

export type SmsWebhookEvent =
  | {
      kind: 'delivery_status'
      provider: SmsProviderId
      providerMessageId: string
      deliveryStatus: Extract<SmsDeliveryStatus, 'sent' | 'delivered' | 'failed'>
      deliveredAt?: string | null
      errorCategory?: SmsErrorCategory | null
    }
  | {
      kind: 'inbound_opt_out'
      provider: SmsProviderId
      fromPhone: string
      keyword: string
    }
  | {
      kind: 'ignored'
      provider: SmsProviderId
      reason: string
    }

export type SmsWebhookParseResult =
  | { valid: true; event: SmsWebhookEvent }
  | { valid: false; status: number; reason: string }

export type SmsProviderMetadata = {
  id: SmsProviderId
  label: string
  modeLabel: string
  supportsDeliveryWebhook: boolean
  supportsBalanceCheck: boolean
  supportsDeviceStatus: boolean
}

export type SmsProviderAdapter = {
  readonly id: SmsProviderId
  readonly metadata: SmsProviderMetadata
  isConfigured: () => boolean
  validateEnv: () => { ok: true } | { ok: false; missing: string[]; message: string }
  send: (request: SmsSendRequest) => Promise<Omit<SmsSendResult, 'attemptCount' | 'segments'>>
  healthCheck: () => Promise<SmsHealthCheckResult>
  parseDeliveryWebhook?: (params: {
    headers: Headers
    rawBody: string
    url: string
  }) => SmsWebhookParseResult
}

export const SMS_PROVIDER_LABELS: Record<SmsProviderId, SmsProviderMetadata> = {
  textbee: {
    id: 'textbee',
    label: 'TextBee (Own Android SIM)',
    modeLabel: 'SIM / Carrier Load',
    supportsDeliveryWebhook: true,
    supportsBalanceCheck: false,
    supportsDeviceStatus: true,
  },
  semaphore: {
    id: 'semaphore',
    label: 'Semaphore PH API',
    modeLabel: 'Hosted PH Gateway',
    supportsDeliveryWebhook: false,
    supportsBalanceCheck: true,
    supportsDeviceStatus: false,
  },
  twilio: {
    id: 'twilio',
    label: 'Twilio Legacy Adapter',
    modeLabel: 'Global CPaaS',
    supportsDeliveryWebhook: true,
    supportsBalanceCheck: true,
    supportsDeviceStatus: false,
  },
  fake: {
    id: 'fake',
    label: 'Fake / Sandbox Adapter',
    modeLabel: 'Local Test Mode (No Real SMS)',
    supportsDeliveryWebhook: true,
    supportsBalanceCheck: true,
    supportsDeviceStatus: false,
  },
}
