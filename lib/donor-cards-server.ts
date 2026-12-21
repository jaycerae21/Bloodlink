import 'server-only'

import crypto from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import {
  DONOR_CARD_BUCKET,
  DONOR_CARD_MAX_BYTES,
  DONOR_CARD_MAX_DIMENSION_PX,
} from '@/lib/constants'
import {
  detectImageFormatFromBytes,
  type DonorCardSummary,
} from '@/lib/donor-cards'
import { donorCardMetaSchema } from '@/lib/validation'

export type UploadDonorCardResult =
  | { ok: true; card: DonorCardSummary; signedUrl: string | null }
  | { ok: false; error: string }

/**
 * Strips EXIF/GPS/IPTC/XMP metadata, respects initial EXIF orientation,
 * bounds dimensions to 1600px, and re-encodes cleanly via sharp.
 */
export async function sanitizeDonorCardImage(
  rawBuffer: Buffer,
): Promise<{ buffer: Buffer; contentType: 'image/webp' | 'image/png' | 'image/jpeg'; extension: 'webp' | 'png' | 'jpg' }> {
  const detected = detectImageFormatFromBytes(rawBuffer)
  if (!detected) {
    throw new Error('UNSUPPORTED_IMAGE_FORMAT')
  }

  const pipeline = sharp(rawBuffer, { failOn: 'error' })
    .rotate()
    .resize({
      width: DONOR_CARD_MAX_DIMENSION_PX,
      height: DONOR_CARD_MAX_DIMENSION_PX,
      fit: 'inside',
      withoutEnlargement: true,
    })

  // Omitting `.withMetadata()` ensures all EXIF, GPS, IPTC, and XMP data are stripped.
  if (detected.mimeType === 'image/png') {
    const buffer = await pipeline.png({ compressionLevel: 9 }).toBuffer()
    return { buffer, contentType: 'image/png', extension: 'png' }
  }

  const buffer = await pipeline.webp({ quality: 82 }).toBuffer()
  return { buffer, contentType: 'image/webp', extension: 'webp' }
}

export async function processAndStoreDonorCard({
  supabase,
  userId,
  formData,
  documentType = 'donor_card',
}: {
  supabase: SupabaseClient
  userId: string
  formData: FormData
  documentType?: 'donor_card' | 'valid_id'
}): Promise<UploadDonorCardResult> {
  const docLabel = documentType === 'valid_id' ? 'valid ID' : 'donor card'
  const metaParsed = donorCardMetaSchema.safeParse({
    card_number: formData.get('card_number') ?? '',
    issued_date: formData.get('issued_date') ?? '',
    expires_on: formData.get('expires_on') ?? '',
  })

  if (!metaParsed.success) {
    return {
      ok: false,
      error:
        metaParsed.error.issues[0]?.message ??
        'Please check the optional document dates and number.',
    }
  }

  const fileEntry = formData.get('card_image')
  if (!(fileEntry instanceof File) || fileEntry.size <= 0) {
    return { ok: false, error: `Please select or capture a photo of your ${docLabel}.` }
  }

  if (fileEntry.size > DONOR_CARD_MAX_BYTES) {
    return {
      ok: false,
      error: `${documentType === 'valid_id' ? 'Valid ID' : 'Donor card'} image must be 5 MB or smaller.`,
    }
  }

  let inputBuffer: Buffer
  try {
    inputBuffer = Buffer.from(await fileEntry.arrayBuffer())
  } catch {
    return { ok: false, error: 'Could not read the uploaded image.' }
  }

  const detected = detectImageFormatFromBytes(inputBuffer)
  if (!detected) {
    return {
      ok: false,
      error: 'Only valid JPEG, PNG, or WebP images are accepted.',
    }
  }

  let sanitized: Awaited<ReturnType<typeof sanitizeDonorCardImage>>
  try {
    sanitized = await sanitizeDonorCardImage(inputBuffer)
  } catch {
    return {
      ok: false,
      error: 'The uploaded file appears corrupted or is not a valid image.',
    }
  }

  if (sanitized.buffer.byteLength > DONOR_CARD_MAX_BYTES) {
    return {
      ok: false,
      error: 'Processed image still exceeds 5 MB. Please try a smaller photo.',
    }
  }

  const storagePath = `${userId}/${crypto.randomUUID()}.${sanitized.extension}`

  const { error: uploadError } = await supabase.storage
    .from(DONOR_CARD_BUCKET)
    .upload(storagePath, sanitized.buffer, {
      contentType: sanitized.contentType,
      upsert: false,
    })

  if (uploadError) {
    console.error('[donor-cards] Storage upload failed', {
      step: 'card_storage',
      userId,
      statusCode: (uploadError as { statusCode?: string }).statusCode ?? null,
      message: uploadError.message,
    })
    return {
      ok: false,
      error: `We couldn't upload your ${docLabel}. Please try again.`,
    }
  }

  const { data: insertedCard, error: insertError } = await supabase
    .from('donor_cards')
    .insert({
      donor_id: userId,
      document_type: documentType,
      storage_path: storagePath,
      status: 'pending',
      card_number: metaParsed.data.card_number || null,
      issued_date: metaParsed.data.issued_date || null,
      expires_on: metaParsed.data.expires_on || null,
    })
    .select(
      'id, document_type, status, card_number, issued_date, expires_on, verified_until, rejection_reason, reviewed_at, created_at, updated_at',
    )
    .single<DonorCardSummary>()

  if (insertError || !insertedCard) {
    console.error('[donor-cards] Database insert failed', {
      step: 'card_record',
      userId,
      code: insertError?.code ?? null,
      message: insertError?.message ?? 'No donor card row returned',
      details: insertError?.details ?? null,
      hint: insertError?.hint ?? null,
    })
    await supabase.storage.from(DONOR_CARD_BUCKET).remove([storagePath])
    return {
      ok: false,
      error: `We couldn't upload your ${docLabel}. Please try again.`,
    }
  }

  const { data: signed } = await supabase.storage
    .from(DONOR_CARD_BUCKET)
    .createSignedUrl(storagePath, 180)

  return {
    ok: true,
    card: insertedCard,
    signedUrl: signed?.signedUrl ?? null,
  }
}
