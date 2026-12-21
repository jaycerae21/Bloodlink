import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import DonorDashboard, { type DonorTabId } from '@/app/dashboard/DonorDashboard'
import NonDonorDashboard, {
  type NonDonorTabId,
} from '@/app/dashboard/NonDonorDashboard'
import { Badge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { RouteToast, type RouteToastItem } from '@/components/ui/Toast'
import { requireConsentedMember } from '@/lib/auth'
import {
  DONOR_CARD_BUCKET,
  DONOR_CARD_SIGNED_URL_TTL_SECONDS,
  isUnknownBloodType,
} from '@/lib/constants'
import {
  isVerifiedDonorCardRequired,
  type DonorCardSummary,
} from '@/lib/donor-cards'

const validDonorTabs: DonorTabId[] = [
  'overview',
  'profile',
  'availability',
  'request',
  'requests',
  'map',
]

const validNonDonorTabs: NonDonorTabId[] = [
  'overview',
  'profile',
  'request',
  'requests',
  'map',
]

type DashboardSearchParams = {
  error?: string
  request?: string
  profile?: string
  data_request?: string
  card?: string
  tab?: string
  hospital?: string
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<DashboardSearchParams>
}) {
  const { supabase, user, profile, role, consentRecord, activeCard, verification } =
    await requireConsentedMember()
  const params = await searchParams
  const isNonDonor = role === 'non_donor'

  // Server-side guard: non-donors cannot access donor-only tabs such as ?tab=availability.
  if (isNonDonor && params.tab === 'availability') {
    redirect(
      `/dashboard?error=${encodeURIComponent(
        'Availability scheduling is only available for registered blood donors.',
      )}`,
    )
  }

  const [{ data: healthDetailRow, error: profileLoadError }, { data: myRequests }, { data: myDataRequests }] =
    await Promise.all([
      isNonDonor
        ? Promise.resolve({ data: null, error: null })
        : supabase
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

  let verificationDoc: DonorCardSummary | null = null
  let verificationSignedUrl: string | null = null

  if (activeCard) {
    // Strip storage_path before passing props to client components.
    const { storage_path: storagePath, ...safeCard } = activeCard
    verificationDoc = safeCard

    if (storagePath) {
      const { data: signed } = await supabase.storage
        .from(DONOR_CARD_BUCKET)
        .createSignedUrl(storagePath, DONOR_CARD_SIGNED_URL_TTL_SECONDS)
      verificationSignedUrl = signed?.signedUrl ?? null
    }
  }

  const userFullName =
    profile.full_name ?? (user.email ? user.email.split('@')[0] : isNonDonor ? 'Requester' : 'Donor')

  const docWord = isNonDonor ? 'Valid ID' : 'Donor card'
  const routeToasts: RouteToastItem[] = [
    ...(params.error
      ? [
          {
            id: `dash-err:${params.error}`,
            variant: 'error' as const,
            title: 'Request failed',
            message: `Request failed: ${params.error}`,
          },
        ]
      : []),
    ...(params.request === 'success'
      ? [
          {
            id: 'dash-request-success',
            variant: 'success' as const,
            title: 'Blood request sent',
            message: 'Request sent to the admin successfully.',
          },
        ]
      : []),
    ...(params.profile === 'updated'
      ? [
          {
            id: 'dash-profile-updated',
            variant: 'success' as const,
            title: 'Settings saved',
            message: 'Your settings were updated.',
          },
        ]
      : []),
    ...(params.data_request === 'submitted'
      ? [
          {
            id: 'dash-data-request',
            variant: 'success' as const,
            title: 'Privacy request logged',
            message: 'Your data privacy request has been logged for review.',
          },
        ]
      : []),
    ...(params.card === 'uploaded'
      ? [
          {
            id: 'dash-card-uploaded',
            variant: 'success' as const,
            title: `${docWord} uploaded`,
            message: isNonDonor
              ? 'Your valid ID was uploaded and queued for administrator verification.'
              : 'Your donor card was uploaded and queued for administrator verification.',
          },
        ]
      : []),
    ...(params.card === 'removed'
      ? [
          {
            id: 'dash-card-removed',
            variant: 'success' as const,
            title: `${docWord} removed`,
            message: isNonDonor
              ? 'Your valid ID was removed from your profile.'
              : 'Your donor card was removed from your profile.',
          },
        ]
      : []),
  ]

  if (isNonDonor) {
    const initialTab: NonDonorTabId = validNonDonorTabs.includes(
      params.tab as NonDonorTabId,
    )
      ? (params.tab as NonDonorTabId)
      : params.request === 'success'
        ? 'requests'
        : params.data_request === 'submitted' || params.card === 'removed'
          ? 'profile'
          : 'overview'

    return (
      <section className="space-y-6">
        <PageHeader
          eyebrow="Requester portal"
          title="Requester Dashboard"
          description="Verify your valid ID, submit and track blood requests, and find Manolo Fortich partner hospitals and clinics."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">Non-donor</Badge>
              <StatusBadge
                status={verification.status}
                label={`Verification: ${verification.status.replace('_', ' ')}`}
              />
            </div>
          }
        />

        <RouteToast items={routeToasts} />

        <Suspense fallback={null}>
          <NonDonorDashboard
            initialTab={initialTab}
            initialHospital={params.hospital ?? ''}
            profile={{
              full_name: userFullName,
              contact_number: profile.contact_number ?? 'Not provided',
              barangay: profile.barangay ?? 'Not set',
              consent: Boolean(consentRecord),
              consent_policy_version: consentRecord.policy_version,
              verification_status: profile.verification_status,
              sms_opt_out: profile.sms_opt_out,
            }}
            myRequests={myRequests ?? []}
            myDataRequests={myDataRequests ?? []}
            validIdCard={verificationDoc}
            validIdSignedUrl={verificationSignedUrl}
            requireVerifiedCard={isVerifiedDonorCardRequired()}
          />
        </Suspense>
      </section>
    )
  }

  const initialTab: DonorTabId = validDonorTabs.includes(params.tab as DonorTabId)
    ? (params.tab as DonorTabId)
    : params.request === 'success'
      ? 'requests'
      : params.data_request === 'submitted' || params.card === 'removed'
        ? 'profile'
        : 'overview'

  const savedBloodType = profile.blood_type
  const bloodType = isUnknownBloodType(savedBloodType)
    ? 'Unknown'
    : savedBloodType!.trim()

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
              status={verification.status}
              label={`Verification: ${verification.status.replace('_', ' ')}`}
            />
          </div>
        }
      />

      <RouteToast items={routeToasts} />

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
            verification_grace_until: profile.verification_grace_until,
            donor_status: profile.donor_status,
            sms_opt_out: profile.sms_opt_out,
            previous_donation_count: profile.previous_donation_count ?? null,
            medical_condition_status: profile.medical_condition_status ?? null,
            medical_condition_details: healthDetailRow?.medical_condition_details ?? null,
          }}
          myRequests={myRequests ?? []}
          myDataRequests={myDataRequests ?? []}
          profileLoadError={profileLoadError?.message ?? null}
          donorCard={verificationDoc}
          donorCardSignedUrl={verificationSignedUrl}
          requireVerifiedCard={isVerifiedDonorCardRequired()}
        />
      </Suspense>
    </section>
  )
}
