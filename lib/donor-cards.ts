import {
  DONOR_EXPIRY_WARNING_DAYS,
  DONOR_REVERIFICATION_MONTHS,
} from '@/lib/constants'

export type DonorCardDbStatus = 'pending' | 'approved' | 'rejected'
export type EffectiveDonorCardStatus = DonorCardDbStatus | 'none' | 'expired'
export type VerificationDocumentType = 'donor_card' | 'valid_id'

export type DonorVerificationStatus =
  | 'unverified'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'expiring_soon'
  | 'not_applicable'

export type DonorCardSummary = {
  id: string
  donor_id?: string
  document_type?: VerificationDocumentType | string | null
  status: DonorCardDbStatus
  card_number: string | null
  issued_date: string | null
  expires_on: string | null
  verified_until?: string | null
  rejection_reason: string | null
  reviewed_at: string | null
  created_at: string
  updated_at?: string | null
}

export type DonorProfileVerificationInput = {
  role?: string | null
  verification_status?: string | null
  verification_grace_until?: string | null
} | null | undefined

export type DonorCardVerificationInput = {
  status: DonorCardDbStatus
  expires_on?: string | null
  verified_until?: string | null
  rejection_reason?: string | null
} | null | undefined

export type DonorVerificationResult = {
  status: DonorVerificationStatus
  isVerified: boolean
  hasActiveCard: boolean
  effectiveExpiryYmd: string | null
  daysRemaining: number | null
  isGraceActive: boolean
  graceUntilIso: string | null
  rejectionReason: string | null
}

export type DetectedImageFormat = {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
  extension: 'jpg' | 'png' | 'webp'
}

/**
 * Default true: only donors with an approved, non-expired verification may submit blood requests.
 * Set REQUIRE_VERIFIED_DONOR_CARD=false to allow uploaded (pending/approved, non-expired) cards.
 */
export function isVerifiedDonorCardRequired(
  envValue: string | undefined = process.env.REQUIRE_VERIFIED_DONOR_CARD,
): boolean {
  if (envValue === undefined) return true
  const trimmed = envValue.trim().toLowerCase()
  if (trimmed === '') return true
  return trimmed !== 'false'
}

/** Neutral alias for REQUIRE_VERIFIED_DONOR_CARD across donor cards and non-donor valid IDs. */
export const isVerifiedDocumentRequired = isVerifiedDonorCardRequired

export function getManilaTodayYmd(now: Date = new Date()): string {
  const manilaMs = now.getTime() + 8 * 60 * 60 * 1000
  return new Date(manilaMs).toISOString().slice(0, 10)
}

function diffYmdDays(targetYmd: string, baseYmd: string): number {
  const targetMs = Date.parse(`${targetYmd}T00:00:00.000Z`)
  const baseMs = Date.parse(`${baseYmd}T00:00:00.000Z`)
  return Math.round((targetMs - baseMs) / 86400000)
}

export function computeDefaultVerifiedUntilYmd(now: Date = new Date()): string {
  const today = getManilaTodayYmd(now)
  const [y, m, d] = today.split('-').map((part) => Number.parseInt(part, 10))
  const target = new Date(Date.UTC(y, m - 1 + DONOR_REVERIFICATION_MONTHS, d))
  return target.toISOString().slice(0, 10)
}

export function isDonorCardExpired(
  expiresOn: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!expiresOn || !/^\d{4}-\d{2}-\d{2}$/.test(expiresOn)) return false
  return expiresOn < getManilaTodayYmd(now)
}

export function getEffectiveDonorCardStatus(
  card: Pick<DonorCardSummary, 'status' | 'expires_on' | 'verified_until'> | null | undefined,
  now: Date = new Date(),
): EffectiveDonorCardStatus {
  if (!card) return 'none'
  const effectiveDate = card.expires_on ?? card.verified_until ?? null
  if (isDonorCardExpired(effectiveDate, now)) return 'expired'
  return card.status
}

export function isDonorVerifiedStatus(status: DonorVerificationStatus): boolean {
  return status === 'approved' || status === 'expiring_soon'
}

/**
 * Single source of truth for deriving a donor's verification state across dashboard,
 * server actions, admin tables, SMS outreach, and coverage maps.
 */
export function getDonorVerification(
  profile: DonorProfileVerificationInput,
  card: DonorCardVerificationInput,
  now: Date = new Date(),
): DonorVerificationResult {
  if (profile?.role === 'admin') {
    return {
      status: 'not_applicable',
      isVerified: false,
      hasActiveCard: false,
      effectiveExpiryYmd: null,
      daysRemaining: null,
      isGraceActive: false,
      graceUntilIso: null,
      rejectionReason: null,
    }
  }

  const todayYmd = getManilaTodayYmd(now)

  if (card) {
    const rawExpiry = card.expires_on ?? card.verified_until ?? null
    const effectiveExpiryYmd =
      rawExpiry && /^\d{4}-\d{2}-\d{2}$/.test(rawExpiry) ? rawExpiry : null

    if (card.status === 'rejected') {
      return {
        status: 'rejected',
        isVerified: false,
        hasActiveCard: true,
        effectiveExpiryYmd,
        daysRemaining: effectiveExpiryYmd ? diffYmdDays(effectiveExpiryYmd, todayYmd) : null,
        isGraceActive: false,
        graceUntilIso: null,
        rejectionReason: card.rejection_reason ?? null,
      }
    }

    if (card.status === 'pending') {
      return {
        status: 'pending',
        isVerified: false,
        hasActiveCard: true,
        effectiveExpiryYmd,
        daysRemaining: null,
        isGraceActive: false,
        graceUntilIso: null,
        rejectionReason: null,
      }
    }

    // Approved card: enforce expires_on / verified_until
    if (effectiveExpiryYmd) {
      const daysRemaining = diffYmdDays(effectiveExpiryYmd, todayYmd)
      if (daysRemaining < 0) {
        return {
          status: 'expired',
          isVerified: false,
          hasActiveCard: true,
          effectiveExpiryYmd,
          daysRemaining,
          isGraceActive: false,
          graceUntilIso: null,
          rejectionReason: null,
        }
      }

      if (daysRemaining <= DONOR_EXPIRY_WARNING_DAYS) {
        return {
          status: 'expiring_soon',
          isVerified: true,
          hasActiveCard: true,
          effectiveExpiryYmd,
          daysRemaining,
          isGraceActive: false,
          graceUntilIso: null,
          rejectionReason: null,
        }
      }

      return {
        status: 'approved',
        isVerified: true,
        hasActiveCard: true,
        effectiveExpiryYmd,
        daysRemaining,
        isGraceActive: false,
        graceUntilIso: null,
        rejectionReason: null,
      }
    }

    return {
      status: 'approved',
      isVerified: true,
      hasActiveCard: true,
      effectiveExpiryYmd: null,
      daysRemaining: null,
      isGraceActive: false,
      graceUntilIso: null,
      rejectionReason: null,
    }
  }

  // No active card on file: check existing-donor grace window.
  const graceIso = profile?.verification_grace_until ?? null
  if (profile?.verification_status === 'approved' && graceIso) {
    const graceMs = Date.parse(graceIso)
    if (Number.isFinite(graceMs) && graceMs >= now.getTime()) {
      const daysRemaining = Math.max(0, Math.ceil((graceMs - now.getTime()) / 86400000))
      return {
        status: 'approved',
        isVerified: true,
        hasActiveCard: false,
        effectiveExpiryYmd: new Date(graceMs + 8 * 60 * 60 * 1000).toISOString().slice(0, 10),
        daysRemaining,
        isGraceActive: true,
        graceUntilIso: graceIso,
        rejectionReason: null,
      }
    }

    return {
      status: 'unverified',
      isVerified: false,
      hasActiveCard: false,
      effectiveExpiryYmd: null,
      daysRemaining: null,
      isGraceActive: false,
      graceUntilIso: graceIso,
      rejectionReason: null,
    }
  }

  if (profile?.verification_status === 'rejected') {
    return {
      status: 'rejected',
      isVerified: false,
      hasActiveCard: false,
      effectiveExpiryYmd: null,
      daysRemaining: null,
      isGraceActive: false,
      graceUntilIso: null,
      rejectionReason: null,
    }
  }

  return {
    status: 'unverified',
    isVerified: false,
    hasActiveCard: false,
    effectiveExpiryYmd: null,
    daysRemaining: null,
    isGraceActive: false,
    graceUntilIso: null,
    rejectionReason: null,
  }
}

export function evaluateRequestEligibility(
  verification: DonorVerificationResult,
  requireVerified: boolean = isVerifiedDonorCardRequired(),
  documentLabel: string = 'donor card',
): {
  allowed: boolean
  status: DonorVerificationStatus
  reason: string | null
} {
  const { status } = verification

  if (status === 'expired') {
    return {
      allowed: false,
      status,
      reason: `Your ${documentLabel} expired, please upload a new one.`,
    }
  }

  if (status === 'rejected') {
    return {
      allowed: false,
      status,
      reason: verification.rejectionReason
        ? `Your ${documentLabel} was rejected (${verification.rejectionReason}). Please upload a new one in your Profile verification section.`
        : `Your ${documentLabel} was rejected. Please upload a new one in your Profile verification section.`,
    }
  }

  if (status === 'unverified') {
    return {
      allowed: false,
      status,
      reason: `Your account is not verified yet. Upload a ${documentLabel} in the Verification section to unlock blood requests.`,
    }
  }

  if (status === 'pending') {
    if (requireVerified) {
      return {
        allowed: false,
        status,
        reason: `Verification pending: an administrator is reviewing your ${documentLabel} before you can submit a blood request.`,
      }
    }
    return {
      allowed: verification.hasActiveCard,
      status,
      reason: verification.hasActiveCard
        ? null
        : `Please upload a photo of your ${documentLabel} before submitting a blood request.`,
    }
  }

  return {
    allowed: true,
    status,
    reason: null,
  }
}

/**
 * Legacy-compatible adapter kept for unit tests and direct card evaluation.
 */
export function evaluateRequestEligibilityWithCard(
  card: Pick<DonorCardSummary, 'status' | 'expires_on' | 'verified_until' | 'rejection_reason'> | null | undefined,
  requireVerified: boolean = isVerifiedDonorCardRequired(),
  now: Date = new Date(),
): {
  allowed: boolean
  effectiveStatus: DonorVerificationStatus
  reason: string | null
} {
  const verification = getDonorVerification(null, card, now)
  const decision = evaluateRequestEligibility(verification, requireVerified)
  return {
    allowed: decision.allowed,
    effectiveStatus: decision.status,
    reason: decision.reason,
  }
}

/**
 * Inspects file signature bytes so renamed non-image files are always rejected,
 * regardless of file extension or browser-supplied MIME headers.
 */
export function detectImageFormatFromBytes(
  bytes: Uint8Array,
): DetectedImageFormat | null {
  if (bytes.length < 12) return null

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' }
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png' }
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mimeType: 'image/webp', extension: 'webp' }
  }

  return null
}
