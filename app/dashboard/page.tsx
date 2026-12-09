import { AlertCircle, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'
import { logout } from '@/app/auth/actions'
import DonorDashboard, { type DonorTabId } from '@/app/dashboard/DonorDashboard'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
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
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link href="/" className="inline-flex items-center">
              <Logo variant="full" size="sm" priority />
            </Link>
            <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
            <div className="hidden sm:block">
              <SectionLabel>Donor portal</SectionLabel>
              <p className="text-sm font-semibold text-foreground">Donor Dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant="neutral" className="hidden sm:inline-flex">
              {user.email}
            </Badge>
            <form action={logout}>
              <SubmitButton size="sm" pendingText="Logging out...">
                Log out
              </SubmitButton>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {params.error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Request failed: {params.error}</span>
          </div>
        )}
        {params.request === 'success' && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#00B4B7] bg-success/20 px-4 py-3 text-sm font-medium text-[#062E2F]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Request sent to the admin successfully.</span>
          </div>
        )}
        {params.profile === 'updated' && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#00B4B7] bg-success/20 px-4 py-3 text-sm font-medium text-[#062E2F]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Your donor settings were updated.</span>
          </div>
        )}
        {params.data_request === 'submitted' && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#00B4B7] bg-success/20 px-4 py-3 text-sm font-medium text-[#062E2F]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Your data privacy request has been logged for review.</span>
          </div>
        )}

        <DonorDashboard
          email={user.email ?? 'donor@example.com'}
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
      </main>
    </div>
  )
}
