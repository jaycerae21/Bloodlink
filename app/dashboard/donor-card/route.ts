import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireConsentedDonor } from '@/lib/auth'
import { processAndStoreDonorCard } from '@/lib/donor-cards-server'

export async function POST(request: Request) {
  const { supabase, user } = await requireConsentedDonor()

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
    supabase,
    userId: user.id,
    formData,
  })

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  revalidatePath('/dashboard')
  revalidatePath('/admin/donors')
  revalidatePath('/admin/requests')
  revalidatePath('/admin/reports')

  return NextResponse.json(
    { ok: true, card: result.card, signedUrl: result.signedUrl },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  )
}
