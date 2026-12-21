export const CONSENT_POLICY_VERSION = '2026-01'

export const BLOOD_TYPES = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
] as const

export const PROFILE_BLOOD_TYPES = ['Unknown', ...BLOOD_TYPES] as const

export const UNKNOWN_BLOOD_TYPE_LABEL = 'N/A'
export const UNKNOWN_BLOOD_TYPE_HINT =
  'If you are unsure, choose N/A. Blood type should be confirmed by medical staff.'

export function isUnknownBloodType(value: string | null | undefined): boolean {
  if (!value) return true
  const normalized = value.trim().toLowerCase()
  return (
    normalized === '' ||
    normalized === 'unknown' ||
    normalized === 'not set' ||
    normalized === 'n/a'
  )
}

export function formatBloodTypeLabel(value: string | null | undefined): string {
  return isUnknownBloodType(value) ? UNKNOWN_BLOOD_TYPE_LABEL : value!.trim()
}

export const AVAILABILITY_OPTIONS = [
  'Weekends',
  'Weekdays',
  'Any time',
  'Only emergencies',
  'Not available',
] as const

export const MEDICAL_CONDITION_STATUSES = [
  'yes',
  'no',
  'prefer_not_to_say',
] as const

export const VERIFICATION_STATUSES = [
  'unverified',
  'pending',
  'approved',
  'rejected',
] as const

export const DONOR_STATUSES = [
  'active',
  'inactive',
  'unavailable',
  'deferred',
] as const

export const BLOOD_REQUEST_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'fulfilled',
] as const

export const MAX_OPEN_PENDING_REQUESTS = 3
export const MAX_DAILY_REQUESTS = 5
export const MAX_UNITS_NEEDED = 10

export const SMS_MAX_RECIPIENTS_PER_SEND = 10
export const SMS_MAX_MESSAGE_LENGTH = 800
export const SMS_ADMIN_RATE_LIMIT_PER_HOUR = 30
export const SMS_OPT_OUT_FOOTER =
  ' Reply STOP or disable SMS in your BloodLink profile to opt out.'

export const DONOR_CARD_BUCKET = 'donor-cards'
export const DONOR_CARD_MAX_BYTES = 5 * 1024 * 1024
export const DONOR_CARD_MAX_DIMENSION_PX = 1600
export const DONOR_CARD_CLIENT_QUALITY = 0.8
export const DONOR_CARD_SIGNED_URL_TTL_SECONDS = 180
export const ADMIN_CARD_PREVIEW_TTL_SECONDS = 120
export const DONOR_CARD_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const
export const DONOR_CARD_STATUSES = [
  'pending',
  'approved',
  'rejected',
] as const
export const DONOR_REVERIFICATION_MONTHS = 12
export const DONOR_EXPIRY_WARNING_DAYS = 30
export const EXISTING_DONOR_GRACE_DAYS = 30

export const DONOR_CARD_REJECTION_PRESETS = [
  'Photo is blurry or unreadable',
  'Details do not match account profile',
  'Document appears expired or cut off',
  'Wrong or invalid document uploaded',
] as const

export const DOCUMENT_TYPES = ['donor_card', 'valid_id'] as const
export type VerificationDocumentType = (typeof DOCUMENT_TYPES)[number]

/**
 * Neutral alias for REQUIRE_VERIFIED_DONOR_CARD: both donor cards and non-donor valid IDs
 * gate blood request submission when verification is required.
 */
export const VERIFICATION_REQUIRED_ENV_KEY = 'REQUIRE_VERIFIED_DONOR_CARD' as const
