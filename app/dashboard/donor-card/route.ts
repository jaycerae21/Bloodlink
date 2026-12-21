import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { getOptionalSessionContext } from '@/lib/auth'
import { processAndStoreDonorCard } from '@/lib/donor-cards-server'
import { isRequesterMemberRole, UNDETERMINED_ROLE_ERROR } from '@/lib/roles'

export async function POST(request: Request) {
  const ctx = await getOptionalSessionContext({ checkMfa: false })

  if (!ctx) {
    return NextResponse.json(
      { ok: false, error: 'Authentication required.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  if (ctx.role === 'admin') {
    return NextResponse.json(
      { ok: false, error: 'Administrators cannot upload verification documents.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  if (!isRequesterMemberRole(ctx.role) || !ctx.profile) {
    return NextResponse.json(
      { ok: false, error: UNDETERMINED_ROLE_ERROR },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  if (!ctx.hasConsent) {
    return NextResponse.json(
      {
        ok: false,
        error:
          ctx.role === 'non_donor'
            ? 'Complete privacy onboarding before uploading a valid ID.'
            : 'Complete privacy onboarding before uploading a donor card.',
      },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid upload payload.' },
      { status: 400 },
    )
  }

  const result = await processAndStoreDonorCard({
    supabase: ctx.supabase,
    userId: ctx.user.id,
    formData,
    documentType: ctx.role === 'non_donor' ? 'valid_id' : 'donor_card',
  })

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  revalidatePath('/onboarding')
  revalidatePath('/dashboard')
  revalidatePath('/admin')
  revalidatePath('/admin/donors')
  revalidatePath('/admin/requests')
  revalidatePath('/admin/reports')
  revalidatePath('/admin/map')
  revalidatePath('/admin/sms')

  return NextResponse.json(
    { ok: true, card: result.card, signedUrl: result.signedUrl },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  )
}
