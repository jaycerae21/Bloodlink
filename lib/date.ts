const MANILA_TIMEZONE = 'Asia/Manila'
const MANILA_LOCALE = 'en-PH'

const dateFormatter = new Intl.DateTimeFormat(MANILA_LOCALE, {
  timeZone: MANILA_TIMEZONE,
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat(MANILA_LOCALE, {
  timeZone: MANILA_TIMEZONE,
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const timeFormatter = new Intl.DateTimeFormat(MANILA_LOCALE, {
  timeZone: MANILA_TIMEZONE,
  hour: 'numeric',
  minute: '2-digit',
})

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatManilaDate(value: string | Date | null | undefined): string {
  const date = toValidDate(value)
  return date ? dateFormatter.format(date) : '—'
}

export function formatManilaDateTime(value: string | Date | null | undefined): string {
  const date = toValidDate(value)
  return date ? dateTimeFormatter.format(date) : '—'
}

export function formatManilaTime(value: string | Date | null | undefined): string {
  const date = toValidDate(value)
  return date ? timeFormatter.format(date) : '—'
}
