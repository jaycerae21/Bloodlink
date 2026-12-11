import { NextResponse, type NextRequest } from 'next/server'
import { getSmsAdapter } from '@/lib/sms'
import { SMS_PROVIDER_IDS, type SmsProviderId } from '@/lib/sms/types'
import { applySmsWebhookEvent } from '@/lib/sms/webhook-store'

// Simple per-instance sliding-window limiter for webhook flood protection (120 req/min).
const WEBHOOK_WINDOW_MS = 60_000
const WEBHOOK_MAX_REQUESTS = 120
const requestTimestamps: number[] = []

function isWebhookRateLimited(nowMs: number): boolean {
  while (requestTimestamps.length > 0 && nowMs - requestTimestamps[0] > WEBHOOK_WINDOW_MS) {
    requestTimestamps.shift()
  }
  if (requestTimestamps.length >= WEBHOOK_MAX_REQUESTS) {
    return true
  }
  requestTimestamps.push(nowMs)
  return false
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  if (isWebhookRateLimited(Date.now())) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 })
  }

  const { provider } = await context.params
  const normalized = provider.trim().toLowerCase()
  if (!(SMS_PROVIDER_IDS as readonly string[]).includes(normalized)) {
    return NextResponse.json({ error: 'Unknown SMS provider.' }, { status: 404 })
  }

  const adapter = getSmsAdapter(normalized as SmsProviderId)
  if (!adapter.parseDeliveryWebhook) {
    return NextResponse.json(
      { error: 'Delivery webhooks are not supported for this provider.' },
      { status: 400 },
    )
  }

  const rawBody = await request.text()
  if (rawBody.length > 64 * 1024) {
    return NextResponse.json({ error: 'Payload too large.' }, { status: 413 })
  }

  const parsed = adapter.parseDeliveryWebhook({
    headers: request.headers,
    rawBody,
    url: request.url,
  })

  if (!parsed.valid) {
    return NextResponse.json({ error: parsed.reason }, { status: parsed.status })
  }

  const result = await applySmsWebhookEvent(parsed.event)
  return NextResponse.json({
    ok: true,
    applied: result.applied,
    reason: result.reason,
  })
}
