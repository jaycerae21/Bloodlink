import 'server-only'

export type TwilioSendResult =
  | { ok: true }
  | { ok: false; error: string; status?: number }

export function isTwilioConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER,
  )
}

export async function sendTwilioSms({
  to,
  body,
}: {
  to: string
  body: string
}): Promise<TwilioSendResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_FROM_NUMBER

  if (!accountSid || !authToken || !fromNumber) {
    return {
      ok: false,
      error: 'SMS sending is not configured on the server.',
    }
  }

  const apiBase =
    process.env.TWILIO_API_BASE_URL?.trim().replace(/\/+$/, '') ||
    'https://api.twilio.com'

  let response: Response
  try {
    response = await fetch(
      `${apiBase}/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          To: to,
          From: fromNumber,
          Body: body,
        }),
      },
    )
  } catch (err) {
    console.error('[twilio] Network error sending SMS:', err instanceof Error ? err.message : 'unknown')
    return {
      ok: false,
      error: 'Could not connect to the SMS provider.',
    }
  }

  if (!response.ok) {
    console.error('[twilio] SMS provider rejected request with HTTP', response.status)
    return {
      ok: false,
      status: response.status,
      error: `The SMS provider rejected the message (HTTP ${response.status}).`,
    }
  }

  return { ok: true }
}
