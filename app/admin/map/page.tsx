import AdminMap from '@/app/admin/AdminMap'
import { requireAdmin } from '@/lib/auth'
import { getDonorVerification, type DonorCardDbStatus } from '@/lib/donor-cards'

export default async function AdminMapPage() {
  const { supabase } = await requireAdmin()
  const [{ data: donors, error }, { data: cardRows }] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, full_name, blood_type, barangay, availability, donor_status, verification_status, verification_grace_until',
      )
      .eq('role', 'donor'),
    supabase
      .from('donor_card_status_summary')
      .select('donor_id, status, expires_on, verified_until'),
  ])

  const cardByDonor = new Map(
    (cardRows ?? []).map((row) => [row.donor_id as string, row]),
  )

  const verifiedDonors = (donors ?? []).filter((donor) => {
    const cardRow = cardByDonor.get(donor.id)
    const verification = getDonorVerification(
      donor,
      cardRow
        ? {
            status: cardRow.status as DonorCardDbStatus,
            expires_on: (cardRow.expires_on as string | null) ?? null,
            verified_until: (cardRow.verified_until as string | null) ?? null,
          }
        : null,
    )
    return verification.isVerified
  })

  return <AdminMap donors={verifiedDonors} error={error?.message ?? null} />
}
