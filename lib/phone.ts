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
