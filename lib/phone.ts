export function normalizeSmsPhoneNumber(phone: string): string | null {
  const trimmedPhone = phone.trim()
  const digits = trimmedPhone.replace(/\D/g, '')

  if (/^09\d{9}$/.test(digits)) {
    return `+63${digits.slice(1)}`
  }

  if (/^9\d{9}$/.test(digits)) {
    return `+63${digits}`
  }

  if (/^639\d{9}$/.test(digits)) {
    return `+${digits}`
  }

  if (trimmedPhone.startsWith('+') && /^\+[1-9]\d{7,14}$/.test(`+${digits}`)) {
    return `+${digits}`
  }

  return null
}

export function isValidSmsPhoneNumber(phone: string): boolean {
  return normalizeSmsPhoneNumber(phone) !== null
}

/** Converts +639XXXXXXXXX to Philippine local 09XXXXXXXXX format when applicable. */
export function toPhilippinesLocal09(e164OrPhone: string): string | null {
  const e164 = normalizeSmsPhoneNumber(e164OrPhone)
  if (!e164) return null
  if (/^\+639\d{9}$/.test(e164)) {
    return `0${e164.slice(3)}`
  }
  return e164
}

/** Masks phone numbers for logs and previews so full subscriber numbers never hit logs. */
export function maskPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return '—'
  const cleaned = phone.trim()
  if (cleaned.length <= 6) return '***'
  return `${cleaned.slice(0, 4)}****${cleaned.slice(-3)}`
}
