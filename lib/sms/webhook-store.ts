import 'server-only'

import { createClient } from '@supabase/supabase-js'
import { normalizeSmsPhoneNumber, toPhilippinesLocal09 } from '@/lib/phone'
import type { SmsWebhookEvent } from '@/lib/sms/types'

function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !serviceKey) return null
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function applySmsWebhookEvent(
  event: SmsWebhookEvent,
): Promise<{ applied: boolean; reason?: string }> {
  if (event.kind === 'ignored') {
    return { applied: false, reason: event.reason }
  }

  const adminClient = createServiceRoleClient()
  if (!adminClient) {
    console.warn(
      `[sms-webhook:${event.provider}] Received valid webhook (${event.kind}), but SUPABASE_SERVICE_ROLE_KEY is not configured.`,
    )
    return {
      applied: false,
      reason: 'SUPABASE_SERVICE_ROLE_KEY not configured for webhook persistence.',
    }
  }

  if (event.kind === 'delivery_status') {
    const updatePayload: Record<string, unknown> = {
      delivery_status: event.deliveryStatus,
    }
    if (event.deliveryStatus === 'failed') {
      updatePayload.status = 'failed'
      if (event.errorCategory) {
        updatePayload.error_category = event.errorCategory
      }
    } else if (event.deliveryStatus === 'delivered') {
      updatePayload.status = 'sent'
      updatePayload.delivered_at = event.deliveredAt ?? new Date().toISOString()
    } else if (event.deliveryStatus === 'sent') {
      updatePayload.status = 'sent'
    }

    const { error } = await adminClient
      .from('sms_logs')
      .update(updatePayload)
      .eq('provider', event.provider)
      .eq('provider_message_id', event.providerMessageId)

    if (error) {
      console.error('[sms-webhook] Failed to update sms_logs delivery status:', error.message)
      return { applied: false, reason: 'Database update failed.' }
    }

    return { applied: true }
  }

  if (event.kind === 'inbound_opt_out') {
    const normalizedE164 = normalizeSmsPhoneNumber(event.fromPhone)
    const local09 = normalizedE164 ? toPhilippinesLocal09(normalizedE164) : null
    const candidates = Array.from(
      new Set([event.fromPhone.trim(), normalizedE164, local09].filter(Boolean) as string[]),
    )

    if (candidates.length === 0) {
      return { applied: false, reason: 'Unparseable sender phone number.' }
    }

    const { error } = await adminClient
      .from('profiles')
      .update({ sms_opt_out: true })
      .in('contact_number', candidates)
      .in('role', ['donor', 'non_donor'])

    if (error) {
      console.error('[sms-webhook] Failed to process inbound STOP opt-out:', error.message)
      return { applied: false, reason: 'Opt-out persistence failed.' }
    }

    return { applied: true }
  }

  return { applied: false }
}
