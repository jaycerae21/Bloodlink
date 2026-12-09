import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth'
import { DONOR_CARD_BUCKET } from '@/lib/constants'
import { getEffectiveDonorCardStatus } from '@/lib/donor-cards'

const donorIdSchema = z.string().uuid()

export async function GET(request: NextRequest) {
  const { supabase } = await requireAdmin()
  const rawDonorId = request.nextUrl.searchParams.get('donorId') ?? ''
  const parsedId = donorIdSchema.safeParse(rawDonorId)

  if (!parsedId.success) {
    return NextResponse.json(
      { error: 'Invalid donor identifier.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const donorId = parsedId.data

  const [{ data: donor }, { data: card, error: cardError }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email, contact_number, barangay, blood_type, availability, verification_status, donor_status')
      .eq('id', donorId)
      .eq('role', 'donor')
      .maybeSingle(),
    supabase
      .from('donor_cards')
      .select('id, donor_id, storage_path, status, card_number, issued_date, expires_on, rejection_reason, reviewed_at, created_at, updated_at')
      .eq('donor_id', donorId)
      .is('superseded_at', null)
      .maybeSingle(),
  ])

  if (!donor) {
    return NextResponse.json(
      { error: 'Donor not found.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  if (cardError) {
    console.error('[admin/donors/card-preview] Query failed:', cardError.message)
    return NextResponse.json(
      { error: 'Could not load donor card.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  if (!card) {
    return NextResponse.json(
      {
        donor,
        card: null,
        effectiveStatus: 'none',
        signedUrl: null,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(DONOR_CARD_BUCKET)
    .createSignedUrl(card.storage_path, 120)

  if (signError) {
    console.error('[admin/donors/card-preview] Sign failed:', signError.message)
  }

  // Never include storage_path in response JSON.
  const { storage_path: _omitted, ...safeCard } = card
  void _omitted

  return NextResponse.json(
    {
      donor,
      card: safeCard,
      effectiveStatus: getEffectiveDonorCardStatus(card),
      signedUrl: signed?.signedUrl ?? null,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  )
}
