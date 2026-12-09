import { Suspense } from 'react'
import DonorDashboard, { type DonorTabId } from '@/app/dashboard/DonorDashboard'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { requireConsentedDonor } from '@/lib/auth'
import { DONOR_CARD_BUCKET } from '@/lib/constants'
import {
  isVerifiedDonorCardRequired,
  type DonorCardSummary,
} from '@/lib/donor-cards'

const validTabs: DonorTabId[] = [
  'overview',
  'profile',
  'availability',
  'request',
  'requests',
  'map',
]

type ActiveDonorCardRow = DonorCardSummary & {
  storage_path: string
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string
    request?: string
    profile?: string
    data_request?: string
    card?: string
    tab?: string
  }>
}) {
  const { supabase, user, profile, consentRecord } = await requireConsentedDonor()
  const params = await searchParams

  const initialTab: DonorTabId = validTabs.includes(params.tab as DonorTabId)
    ? (params.tab as DonorTabId)
    : params.request === 'success'
      ? 'requests'
      : params.data_request === 'submitted' || params.card
        ? 'profile'
        : 'overview'

  const [
    { data: healthDetailRow, error: profileLoadError },
    { data: myRequests },
    { data: myDataRequests },
    { data: activeCardRow },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('medical_condition_details')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('blood_requests')
      .select('id, patient_name, blood_type, units_needed, urgency, hospital, barangay, status, created_at')
      .eq('requester_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('data_requests')
      .select('id, request_type, status, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('donor_cards')
      .select(
        'id, status, card_number, issued_date, expires_on, rejection_reason, reviewed_at, created_at, updated_at, storage_path',
      )
      .eq('donor_id', user.id)
      .is('superseded_at', null)
      .maybeSingle<ActiveDonorCardRow>(),
  ])

  let donorCard: DonorCardSummary | null = null
  let donorCardSignedUrl: string | null = null

  if (activeCardRow) {
    // Strip storage_path before passing props to client components.
    const { storage_path: storagePath, ...safeCard } = activeCardRow
    donorCard = safeCard

    if (storagePath) {
      const { data: signed } = await supabase.storage
        .from(DONOR_CARD_BUCKET)
        .createSignedUrl(storagePath, 180)
      donorCardSignedUrl = signed?.signedUrl ?? null
    }
  }

  const userFullName =
    profile.full_name ?? (user.email ? user.email.split('@')[0] : 'Donor')
  const savedBloodType = profile.blood_type
  const bloodType =
    savedBloodType && savedBloodType !== 'Not set' ? savedBloodType : 'Unknown'

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Donor portal"
        title="Donor Dashboard"
        description="Manage your availability, verify your donor card, track blood requests, and view Manolo Fortich donation venues."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={profile.donor_status} />
            <StatusBadge
              status={profile.verification_status}
              label={`Verification: ${profile.verification_status}`}
            />
          </div>
        }
      />

      {params.error && (
        <AlertBanner variant="error">Request failed: {params.error}</AlertBanner>
      )}
      {params.request === 'success' && (
        <AlertBanner variant="success">
          Request sent to the admin successfully.
        </AlertBanner>
      )}
      {params.profile === 'updated' && (
        <AlertBanner variant="success">Your donor settings were updated.</AlertBanner>
      )}
      {params.data_request === 'submitted' && (
        <AlertBanner variant="success">
          Your data privacy request has been logged for review.
        </AlertBanner>
      )}
      {params.card === 'uploaded' && (
        <AlertBanner variant="success">
          Your donor card was uploaded and queued for administrator verification.
        </AlertBanner>
      )}
      {params.card === 'removed' && (
        <AlertBanner variant="success">
          Your donor card was removed from your profile.
        </AlertBanner>
      )}

      <Suspense fallback={null}>
        <DonorDashboard
          initialTab={initialTab}
          profile={{
            full_name: userFullName,
            contact_number: profile.contact_number ?? 'Not provided',
            barangay: profile.barangay ?? 'Not set',
            blood_type: bloodType,
            availability: profile.availability ?? 'Weekends',
            consent: Boolean(consentRecord),
            consent_policy_version: consentRecord.policy_version,
            verification_status: profile.verification_status,
            donor_status: profile.donor_status,
            sms_opt_out: profile.sms_opt_out,
            previous_donation_count: profile.previous_donation_count ?? null,
            medical_condition_status: profile.medical_condition_status ?? null,
            medical_condition_details: healthDetailRow?.medical_condition_details ?? null,
          }}
          myRequests={myRequests ?? []}
          myDataRequests={myDataRequests ?? []}
          profileLoadError={profileLoadError?.message ?? null}
          donorCard={donorCard}
          donorCardSignedUrl={donorCardSignedUrl}
          requireVerifiedCard={isVerifiedDonorCardRequired()}
        />
      </Suspense>
    </section>
  )
}
