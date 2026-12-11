import 'server-only'

import { sendSmsWithRetry } from '@/lib/sms'
import { twilioAdapter } from '@/lib/sms/providers/twilio'

export type TwilioSendResult =
  | { ok: true }
  | { ok: false; error: string; status?: number }

export function isTwilioConfigured(): boolean {
  return twilioAdapter.isConfigured()
}

/**
 * Legacy-compatible wrapper delegating to the unified provider-agnostic SMS layer.
 * Preserved so any existing imports of `@/lib/twilio` continue working cleanly.
 */
export async function sendTwilioSms({
  to,
  body,
}: {
  to: string
  body: string
}): Promise<TwilioSendResult> {
  const result = await sendSmsWithRetry(
    { to, body },
    { adapter: twilioAdapter },
  )
  if (result.ok) {
    return { ok: true }
  }
  return {
    ok: false,
    status: result.rawStatusCode,
    error: result.errorMessage ?? 'The SMS provider could not deliver the message.',
  }
}
