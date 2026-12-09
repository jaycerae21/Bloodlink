export type DonorCardDbStatus = 'pending' | 'approved' | 'rejected'
export type EffectiveDonorCardStatus = DonorCardDbStatus | 'none' | 'expired'

export type DonorCardSummary = {
  id: string
  donor_id?: string
  status: DonorCardDbStatus
  card_number: string | null
  issued_date: string | null
  expires_on: string | null
  rejection_reason: string | null
  reviewed_at: string | null
  created_at: string
  updated_at?: string | null
}

export type DetectedImageFormat = {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
  extension: 'jpg' | 'png' | 'webp'
}

export function isVerifiedDonorCardRequired(
  envValue: string | undefined = process.env.REQUIRE_VERIFIED_DONOR_CARD,
): boolean {
  return envValue?.trim().toLowerCase() === 'true'
}

function getManilaTodayYmd(now: Date = new Date()): string {
  const manilaMs = now.getTime() + 8 * 60 * 60 * 1000
  return new Date(manilaMs).toISOString().slice(0, 10)
}

export function isDonorCardExpired(
  expiresOn: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!expiresOn || !/^\d{4}-\d{2}-\d{2}$/.test(expiresOn)) return false
  return expiresOn < getManilaTodayYmd(now)
}

export function getEffectiveDonorCardStatus(
  card: Pick<DonorCardSummary, 'status' | 'expires_on'> | null | undefined,
  now: Date = new Date(),
): EffectiveDonorCardStatus {
  if (!card) return 'none'
  if (isDonorCardExpired(card.expires_on, now)) return 'expired'
  return card.status
}

export function evaluateRequestEligibilityWithCard(
  card: Pick<DonorCardSummary, 'status' | 'expires_on' | 'rejection_reason'> | null | undefined,
  requireVerified: boolean = isVerifiedDonorCardRequired(),
  now: Date = new Date(),
): {
  allowed: boolean
  effectiveStatus: EffectiveDonorCardStatus
  reason: string | null
} {
  const effectiveStatus = getEffectiveDonorCardStatus(card, now)

  if (effectiveStatus === 'none') {
    return {
      allowed: false,
      effectiveStatus,
      reason: 'Please upload a photo of your blood donor card before submitting a blood request.',
    }
  }

  if (effectiveStatus === 'expired') {
    return {
      allowed: false,
      effectiveStatus,
      reason: 'Your donor card has expired. Please upload a new donor card to submit a request.',
    }
  }

  if (effectiveStatus === 'rejected') {
    return {
      allowed: false,
      effectiveStatus,
      reason:
        card?.rejection_reason
          ? `Your donor card was rejected (${card.rejection_reason}). Please upload a clearer card in your Profile tab.`
          : 'Your donor card was rejected. Please upload a valid donor card in your Profile tab.',
    }
  }

  if (requireVerified && effectiveStatus !== 'approved') {
    return {
      allowed: false,
      effectiveStatus,
      reason:
        'An administrator must verify your donor card before you can submit a blood request.',
    }
  }

  return {
    allowed: true,
    effectiveStatus,
    reason: null,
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
