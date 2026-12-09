import { describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'

vi.mock('server-only', () => ({}))

import {
  computeDefaultVerifiedUntilYmd,
  detectImageFormatFromBytes,
  evaluateRequestEligibility,
  evaluateRequestEligibilityWithCard,
  getDonorVerification,
  isVerifiedDonorCardRequired,
} from '@/lib/donor-cards'
import { sanitizeDonorCardImage } from '@/lib/donor-cards-server'

describe('donor-cards validation & EXIF stripping', () => {
  it('validates image formats strictly by magic bytes and rejects spoofed files', () => {
    const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
    const webpHeader = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ])
    const fakePdf = new Uint8Array(Buffer.from('%PDF-1.7 fake image content'))
    const fakeSvg = new Uint8Array(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))

    expect(detectImageFormatFromBytes(jpegHeader)).toEqual({
      mimeType: 'image/jpeg',
      extension: 'jpg',
    })
    expect(detectImageFormatFromBytes(pngHeader)).toEqual({
      mimeType: 'image/png',
      extension: 'png',
    })
    expect(detectImageFormatFromBytes(webpHeader)).toEqual({
      mimeType: 'image/webp',
      extension: 'webp',
    })
    expect(detectImageFormatFromBytes(fakePdf)).toBeNull()
    expect(detectImageFormatFromBytes(fakeSvg)).toBeNull()
    expect(detectImageFormatFromBytes(new Uint8Array([0xff, 0xd8]))).toBeNull()
  })

  it('strips EXIF metadata and downscales images via sharp', async () => {
    const jpegWithExif = await sharp({
      create: {
        width: 2200,
        height: 1100,
        channels: 3,
        background: { r: 178, g: 34, b: 34 },
      },
    })
      .withMetadata({
        exif: {
          IFD0: {
            Make: 'TestPhone',
            Model: 'CamGPS',
          },
        },
      })
      .jpeg()
      .toBuffer()

    const beforeMeta = await sharp(jpegWithExif).metadata()
    expect(beforeMeta.exif).toBeDefined()

    const cleaned = await sanitizeDonorCardImage(jpegWithExif)
    const afterMeta = await sharp(cleaned.buffer).metadata()

    expect(cleaned.contentType).toBe('image/webp')
    expect(afterMeta.exif).toBeUndefined()
    expect(afterMeta.width).toBeLessThanOrEqual(1600)
    expect(afterMeta.height).toBeLessThanOrEqual(1600)
  })

  it('defaults REQUIRE_VERIFIED_DONOR_CARD to true unless explicitly set to false', () => {
    expect(isVerifiedDonorCardRequired(undefined)).toBe(true)
    expect(isVerifiedDonorCardRequired('')).toBe(true)
    expect(isVerifiedDonorCardRequired('true')).toBe(true)
    expect(isVerifiedDonorCardRequired('false')).toBe(false)
    expect(isVerifiedDonorCardRequired(' FALSE ')).toBe(false)
  })

  it('derives getDonorVerification across unverified, pending, approved, expiring_soon, expired, rejected, re-verify window, and grace period', () => {
    const refNow = new Date('2026-12-09T04:00:00.000Z') // 2026-12-09 Manila

    // 1. Unverified (no card, no grace)
    expect(getDonorVerification({ verification_status: 'unverified' }, null, refNow)).toMatchObject({
      status: 'unverified',
      isVerified: false,
      hasActiveCard: false,
      isGraceActive: false,
    })

    // 2. Pending card
    expect(
      getDonorVerification(
        { verification_status: 'pending' },
        { status: 'pending', expires_on: null, rejection_reason: null },
        refNow,
      ),
    ).toMatchObject({
      status: 'pending',
      isVerified: false,
      hasActiveCard: true,
    })

    // 3. Approved with 12-month verified_until well in the future (> 30 days)
    expect(
      getDonorVerification(
        { verification_status: 'approved' },
        {
          status: 'approved',
          expires_on: null,
          verified_until: computeDefaultVerifiedUntilYmd(refNow),
          rejection_reason: null,
        },
        refNow,
      ),
    ).toMatchObject({
      status: 'approved',
      isVerified: true,
      hasActiveCard: true,
      effectiveExpiryYmd: '2027-12-09',
    })

    // 4. Expiring soon (within 30 days)
    expect(
      getDonorVerification(
        { verification_status: 'approved' },
        { status: 'approved', expires_on: '2026-12-20', rejection_reason: null },
        refNow,
      ),
    ).toMatchObject({
      status: 'expiring_soon',
      isVerified: true,
      daysRemaining: 11,
    })

    // 5. Expired (expires_on or verified_until before Manila today)
    expect(
      getDonorVerification(
        { verification_status: 'approved' },
        { status: 'approved', expires_on: '2026-12-08', rejection_reason: null },
        refNow,
      ),
    ).toMatchObject({
      status: 'expired',
      isVerified: false,
      hasActiveCard: true,
    })

    // 6. Rejected
    expect(
      getDonorVerification(
        { verification_status: 'rejected' },
        { status: 'rejected', expires_on: null, rejection_reason: 'Blurry image' },
        refNow,
      ),
    ).toMatchObject({
      status: 'rejected',
      isVerified: false,
      rejectionReason: 'Blurry image',
    })

    // 7. Existing approved donor without card inside grace period -> approved + isGraceActive
    expect(
      getDonorVerification(
        {
          verification_status: 'approved',
          verification_grace_until: '2026-12-25T00:00:00.000Z',
        },
        null,
        refNow,
      ),
    ).toMatchObject({
      status: 'approved',
      isVerified: true,
      hasActiveCard: false,
      isGraceActive: true,
    })

    // 8. Existing approved donor whose grace deadline passed -> treated as unverified
    expect(
      getDonorVerification(
        {
          verification_status: 'approved',
          verification_grace_until: '2026-12-01T00:00:00.000Z',
        },
        null,
        refNow,
      ),
    ).toMatchObject({
      status: 'unverified',
      isVerified: false,
      hasActiveCard: false,
      isGraceActive: false,
    })
  })

  it('enforces request eligibility across states and REQUIRE_VERIFIED_DONOR_CARD on/off', () => {
    const refNow = new Date('2026-12-09T04:00:00.000Z')

    expect(evaluateRequestEligibilityWithCard(null, false, refNow)).toMatchObject({
      allowed: false,
      effectiveStatus: 'unverified',
    })

    const pendingCard = {
      status: 'pending' as const,
      expires_on: null,
      rejection_reason: null,
    }
    expect(evaluateRequestEligibilityWithCard(pendingCard, false, refNow)).toMatchObject({
      allowed: true,
      effectiveStatus: 'pending',
    })
    expect(evaluateRequestEligibilityWithCard(pendingCard, true, refNow)).toMatchObject({
      allowed: false,
      effectiveStatus: 'pending',
    })

    const approvedFuture = getDonorVerification(
      null,
      { status: 'approved', expires_on: '2027-06-01', rejection_reason: null },
      refNow,
    )
    expect(evaluateRequestEligibility(approvedFuture, true)).toMatchObject({
      allowed: true,
      status: 'approved',
    })

    const expiringSoon = getDonorVerification(
      null,
      { status: 'approved', expires_on: '2026-12-25', rejection_reason: null },
      refNow,
    )
    expect(evaluateRequestEligibility(expiringSoon, true)).toMatchObject({
      allowed: true,
      status: 'expiring_soon',
    })

    const expiredCard = {
      status: 'approved' as const,
      expires_on: '2026-12-08',
      rejection_reason: null,
    }
    expect(evaluateRequestEligibilityWithCard(expiredCard, false, refNow)).toMatchObject({
      allowed: false,
      effectiveStatus: 'expired',
    })

    const rejectedCard = {
      status: 'rejected' as const,
      expires_on: null,
      rejection_reason: 'Photo is blurry or unreadable',
    }
    expect(evaluateRequestEligibilityWithCard(rejectedCard, false, refNow)).toMatchObject({
      allowed: false,
      effectiveStatus: 'rejected',
    })
  })
})
