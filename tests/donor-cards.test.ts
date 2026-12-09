import { describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'

vi.mock('server-only', () => ({}))

import {
  detectImageFormatFromBytes,
  evaluateRequestEligibilityWithCard,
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

  it('enforces request eligibility across none, pending, approved, rejected, expired, and flag states', () => {
    const refNow = new Date('2026-12-09T04:00:00.000Z')

    expect(evaluateRequestEligibilityWithCard(null, false, refNow)).toMatchObject({
      allowed: false,
      effectiveStatus: 'none',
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

    const approvedCard = {
      status: 'approved' as const,
      expires_on: '2027-01-01',
      rejection_reason: null,
    }
    expect(evaluateRequestEligibilityWithCard(approvedCard, true, refNow)).toMatchObject({
      allowed: true,
      effectiveStatus: 'approved',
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
