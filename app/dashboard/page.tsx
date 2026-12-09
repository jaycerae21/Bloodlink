import { Suspense } from 'react'
import DonorDashboard, { type DonorTabId } from '@/app/dashboard/DonorDashboard'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { requireConsentedDonor } from '@/lib/auth'

const validTabs: DonorTabId[] = [
  'overview',
  'profile',
  'availability',
  'request',
  'requests',
  'map',
]

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string
    request?: string
    profile?: string
    data_request?: string
    tab?: string
  }>
}) {
  const { supabase, user, profile, consentRecord } = await requireConsentedDonor()
  const params = await searchParams

  const initialTab: DonorTabId = validTabs.includes(params.tab as DonorTabId)
    ? (params.tab as DonorTabId)
    : params.request === 'success'
      ? 'requests'
      : params.data_request === 'submitted'
        ? 'profile'
        : 'overview'

  const [
    { data: healthDetailRow, error: profileLoadError },
    { data: myRequests },
    { data: myDataRequests },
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
  ])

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
        description="Manage your availability, track submitted blood requests, and review Manolo Fortich donation venues."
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
        />
      </Suspense>
    </section>
  )
}
