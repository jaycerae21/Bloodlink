'use client'

import {
  Activity,
  ArrowUpRight,
  ClipboardList,
  Download,
  HeartHandshake,
  LogOut,
  MapPin,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import {
  logout,
  submitBloodRequest,
  submitDataRequest,
  updateSmsPreference,
} from '@/app/auth/actions'
import { DonorCardSection } from '@/app/dashboard/DonorCardSection'
import type {
  DonorBloodRequest,
  DonorDataRequest,
} from '@/app/dashboard/DonorDashboard'
import { RequestLocationsMapPanel } from '@/app/dashboard/RequestLocationsMapPanel'
import { hospitals } from '@/app/hospitals'
import { REQUEST_LOCATIONS } from '@/app/request-locations'
import { requestUrgencyOptions } from '@/app/request-urgency'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Button, SubmitButton } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Textarea } from '@/components/ui/Textarea'
import {
  BLOOD_TYPES,
  MAX_OPEN_PENDING_REQUESTS,
  MAX_UNITS_NEEDED,
} from '@/lib/constants'
import { formatManilaDate, formatManilaDateTime } from '@/lib/date'
import {
  evaluateRequestEligibility,
  getDonorVerification,
  type DonorCardSummary,
} from '@/lib/donor-cards'

const validNonDonorTabs = [
  'overview',
  'profile',
  'request',
  'requests',
  'map',
] as const

export type NonDonorTabId = (typeof validNonDonorTabs)[number]

export type NonDonorProfile = {
  full_name: string
  contact_number: string
  barangay: string
  consent: boolean
  consent_policy_version: string
  verification_status: 'unverified' | 'pending' | 'approved' | 'rejected'
  sms_opt_out: boolean
}

type NonDonorDashboardProps = {
  initialTab?: NonDonorTabId
  initialHospital?: string
  profile: NonDonorProfile
  myRequests: DonorBloodRequest[]
  myDataRequests: DonorDataRequest[]
  validIdCard: DonorCardSummary | null
  validIdSignedUrl: string | null
  requireVerifiedCard: boolean
}

export default function NonDonorDashboard({
  initialTab = 'overview',
  initialHospital = '',
  profile,
  myRequests,
  myDataRequests,
  validIdCard,
  validIdSignedUrl,
  requireVerifiedCard,
}: NonDonorDashboardProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab') as NonDonorTabId | null
  const hospitalParam = searchParams.get('hospital') ?? initialHospital
  const activeTab: NonDonorTabId =
    tabParam && validNonDonorTabs.includes(tabParam) ? tabParam : initialTab

  const matchedHospital = hospitals.includes(hospitalParam as (typeof hospitals)[number])
    ? hospitalParam
    : ''

  const [liveCard, setLiveCard] = useState<DonorCardSummary | null>(validIdCard)
  const [liveCardSignedUrl, setLiveCardSignedUrl] = useState<string | null>(
    validIdSignedUrl,
  )
  const [prevPropCard, setPrevPropCard] = useState(validIdCard)
  const [selectedHospital, setSelectedHospital] = useState(matchedHospital)
  const [prevMatchedHospital, setPrevMatchedHospital] = useState(matchedHospital)

  if (validIdCard !== prevPropCard) {
    setPrevPropCard(validIdCard)
    setLiveCard(validIdCard)
    setLiveCardSignedUrl(validIdSignedUrl)
  }

  if (matchedHospital !== prevMatchedHospital) {
    setPrevMatchedHospital(matchedHospital)
    if (matchedHospital) {
      setSelectedHospital(matchedHospital)
    }
  }

  const selectTab = (tab: NonDonorTabId, extraParams?: Record<string, string>) => {
    const next = new URLSearchParams()
    if (tab !== 'overview') next.set('tab', tab)
    if (extraParams) {
      for (const [k, v] of Object.entries(extraParams)) {
        if (v) next.set(k, v)
      }
    }
    const qs = next.toString()
    router.replace(qs ? `/dashboard?${qs}` : '/dashboard', { scroll: false })
  }

  const handleRequestBloodHere = (hospital: string) => {
    setSelectedHospital(hospital)
    selectTab('request', { hospital })
  }

  const handleCardSaved = (nextCard: DonorCardSummary, nextUrl: string | null) => {
    setLiveCard(nextCard)
    setLiveCardSignedUrl(nextUrl)
  }

  const verification = getDonorVerification(
    {
      role: 'non_donor',
      verification_status: profile.verification_status,
    },
    liveCard,
  )
  const eligibility = evaluateRequestEligibility(
    verification,
    requireVerifiedCard,
    'valid ID',
  )

  const openPendingCount = myRequests.filter((r) => r.status === 'pending').length

  const bannerLogoutForm = (
    <form action={logout}>
      <SubmitButton
        variant="ghost"
        size="sm"
        pendingText="Logging out..."
        className="min-h-[44px] text-muted hover:text-primary"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>Log out</span>
      </SubmitButton>
    </form>
  )

  const verificationBanner =
    verification.status === 'pending' ? (
      <AlertBanner variant="info">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Verification pending:</strong> an administrator is reviewing your valid ID. You can view your dashboard and request map while blood request submission awaits approval.
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectTab('profile')}
              className="min-h-[44px] px-1 font-semibold underline cursor-pointer sm:min-h-0"
            >
              View Verification
            </button>
            {bannerLogoutForm}
          </span>
        </span>
      </AlertBanner>
    ) : verification.status === 'rejected' ? (
      <AlertBanner variant="error">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Verification rejected</strong>
            {verification.rejectionReason ? `: ${verification.rejectionReason}` : '.'} Upload a clearer valid ID to unlock blood requests.
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectTab('profile')}
              className="min-h-[44px] px-1 font-semibold underline cursor-pointer sm:min-h-0"
            >
              Upload a new ID
            </button>
            {bannerLogoutForm}
          </span>
        </span>
      </AlertBanner>
    ) : verification.status === 'expired' ? (
      <AlertBanner variant="error">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Your valid ID expired, please upload a new one.</strong> Blood request submission is locked until re-verified.
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectTab('profile')}
              className="min-h-[44px] px-1 font-semibold underline cursor-pointer sm:min-h-0"
            >
              Upload a new ID
            </button>
            {bannerLogoutForm}
          </span>
        </span>
      </AlertBanner>
    ) : verification.status === 'expiring_soon' ? (
      <AlertBanner variant="info">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Your identity verification expires in{' '}
            <strong>
              {verification.daysRemaining} day{verification.daysRemaining === 1 ? '' : 's'}
            </strong>{' '}
            ({verification.effectiveExpiryYmd}). Renew early to avoid interruption.
          </span>
          <button
            type="button"
            onClick={() => selectTab('profile')}
            className="font-semibold underline cursor-pointer"
          >
            Renew now
          </button>
        </span>
      </AlertBanner>
    ) : null

  return (
    <div className="space-y-6">
      {activeTab === 'overview' && verificationBanner}

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
          {/* Status card */}
          <Card
            interactive
            className="animate-fade-up lg:col-span-4"
            style={{ animationDelay: '0ms' }}
          >
            <div className="flex items-center justify-between gap-2">
              <SectionLabel>Verification status</SectionLabel>
              <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge variant="neutral">Non-donor requester</Badge>
              <StatusBadge
                status={verification.status}
                label={`Verification: ${verification.status.replace('_', ' ')}`}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              RA 10173 consent v{profile.consent_policy_version} recorded.
            </p>
          </Card>

          {/* Quick request card */}
          <Card
            className="animate-fade-up border-primary/20 bg-primary/[0.03] sm:col-span-2 lg:col-span-5"
            style={{ animationDelay: '60ms' }}
          >
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <SectionLabel>Request blood</SectionLabel>
                <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground">
                  Need blood for a patient in Manolo Fortich?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Submit a routine or urgent blood request for Bukidnon Provincial Hospital, Phillips Memorial, or Mission Buenaventure.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  disabled={!eligibility.allowed}
                  onClick={() => selectTab('request')}
                >
                  Request blood now
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                {!eligibility.allowed && (
                  <Button variant="outline" onClick={() => selectTab('profile')}>
                    View verification status
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {/* My Requests summary card */}
          <Card
            interactive
            className="animate-fade-up lg:col-span-3"
            style={{ animationDelay: '120ms' }}
          >
            <div className="flex items-center justify-between gap-2">
              <SectionLabel tone="secondary">My requests</SectionLabel>
              <Badge variant={openPendingCount > 0 ? 'pending' : 'neutral'}>
                {openPendingCount}/{MAX_OPEN_PENDING_REQUESTS} open
              </Badge>
            </div>
            <p className="mt-3 font-display text-3xl font-extrabold tracking-[-0.025em] tabular-nums text-foreground">
              {myRequests.length}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Total blood requests submitted from your account.
            </p>
            <button
              type="button"
              onClick={() => selectTab('requests')}
              className="mt-3 inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-secondary hover:underline sm:min-h-0 cursor-pointer"
            >
              View my requests
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Card>

          {/* Where to request map preview */}
          <Card
            interactive
            className="animate-fade-up lg:col-span-7"
            style={{ animationDelay: '180ms' }}
          >
            <div className="flex items-center justify-between gap-2">
              <SectionLabel tone="secondary">Where to request</SectionLabel>
              <MapPin className="h-4 w-4 text-secondary" aria-hidden="true" />
            </div>
            <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
              Nearest hospitals &amp; clinics
            </h3>
            <ul className="mt-3 space-y-2 border-t border-border pt-3 text-xs text-muted">
              {REQUEST_LOCATIONS.map((loc) => (
                <li key={loc.id} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{loc.name}</span>
                  <span className="font-mono shrink-0">{loc.shortName}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <Button variant="secondary" size="sm" onClick={() => selectTab('map')}>
                Open request locations map
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </Card>

          {/* Profile summary card */}
          <Card
            interactive
            className="animate-fade-up lg:col-span-5"
            style={{ animationDelay: '240ms' }}
          >
            <div className="flex items-center justify-between gap-2">
              <SectionLabel>Profile summary</SectionLabel>
              <HeartHandshake className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="min-w-0">
                <dt className="text-xs text-muted">Barangay</dt>
                <dd className="mt-0.5 truncate font-semibold text-foreground">{profile.barangay}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">Contact</dt>
                <dd className="mt-0.5 truncate font-mono text-xs font-semibold text-foreground">
                  {profile.contact_number}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted">Request status SMS</dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  {profile.sms_opt_out ? 'Opted out' : 'Enabled'}
                </dd>
              </div>
            </dl>
            <div className="mt-4">
              <Button variant="outline" size="sm" onClick={() => selectTab('profile')}>
                Manage valid ID &amp; profile
              </Button>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="space-y-6">
          <DonorCardSection
            card={liveCard}
            signedUrl={liveCardSignedUrl}
            documentType="valid_id"
            profileVerificationStatus={profile.verification_status}
            onCardSaved={handleCardSaved}
            mode="profile"
          />

          <Card className="animate-fade-up space-y-6" padding="lg">
            <CardHeader>
              <div>
                <SectionLabel>Requester profile</SectionLabel>
                <CardTitle className="mt-1 text-2xl">Your account details</CardTitle>
              </div>
              <Badge variant={profile.consent ? 'available' : 'pending'}>
                {profile.consent
                  ? `RA 10173 Consent v${profile.consent_policy_version}`
                  : 'Consent pending'}
              </Badge>
            </CardHeader>

            <div className="grid gap-4 md:grid-cols-3">
              <Input label="Full name" value={profile.full_name} readOnly />
              <Input label="Barangay" value={profile.barangay} readOnly />
              <Input
                label="Contact number"
                value={profile.contact_number}
                readOnly
              />
            </div>
          </Card>

          <Card className="animate-fade-up space-y-4" padding="lg">
            <CardHeader>
              <div>
                <SectionLabel tone="secondary">Communication preference</SectionLabel>
                <CardTitle className="mt-1">SMS Notifications</CardTitle>
              </div>
              <StatusBadge status={profile.sms_opt_out ? 'opted_out' : 'subscribed'} />
            </CardHeader>
            <p className="text-sm text-muted">
              Choose whether administrators may send you SMS updates about your submitted blood requests.
            </p>
            <form action={updateSmsPreference}>
              <input
                type="hidden"
                name="sms_opt_out"
                value={profile.sms_opt_out ? 'false' : 'true'}
              />
              <SubmitButton
                variant={profile.sms_opt_out ? 'secondary' : 'outline'}
                size="sm"
                pendingText="Saving preference..."
              >
                {profile.sms_opt_out
                  ? 'Re-enable SMS notifications'
                  : 'Opt out of SMS notifications'}
              </SubmitButton>
            </form>
          </Card>

          <Card className="animate-fade-up space-y-5" padding="lg">
            <div className="border-b border-border pb-4">
              <SectionLabel>RA 10173 Data Subject Rights</SectionLabel>
              <h3 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
                Export or delete your data
              </h3>
              <p className="mt-1 text-sm text-muted">
                Submit a formal request to receive a copy of your personal data or request account deletion.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <form
                action={submitDataRequest}
                className="space-y-3 rounded-lg border border-border bg-background p-4"
              >
                <input type="hidden" name="request_type" value="export" />
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Download className="h-4 w-4 text-secondary" aria-hidden="true" />
                  <span className="text-sm">Request data export</span>
                </div>
                <p className="text-xs text-muted">
                  Log a request for a portable copy of your profile and blood request history.
                </p>
                <SubmitButton variant="secondary" size="sm" pendingText="Submitting...">
                  Request export
                </SubmitButton>
              </form>

              <form
                action={submitDataRequest}
                className="space-y-3 rounded-lg border border-critical/25 bg-critical/[0.03] p-4"
              >
                <input type="hidden" name="request_type" value="deletion" />
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Trash2 className="h-4 w-4 text-critical" aria-hidden="true" />
                  <span className="text-sm">Request account deletion</span>
                </div>
                <p className="text-xs text-muted">
                  Log a request for the DPO/admin to delete your personal profile and auth record.
                </p>
                <SubmitButton variant="critical" size="sm" pendingText="Submitting...">
                  Request deletion
                </SubmitButton>
              </form>
            </div>

            {myDataRequests.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <SectionLabel tone="muted">Your privacy requests</SectionLabel>
                <ul className="divide-y divide-border rounded-lg border border-border bg-background px-3.5 text-xs">
                  {myDataRequests.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <span className="font-medium capitalize text-foreground">
                        Data {item.request_type} request
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-muted">
                          {formatManilaDate(item.created_at)}
                        </span>
                        <StatusBadge status={item.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'request' && (
        <Card className="animate-fade-up space-y-6" padding="lg">
          <CardHeader>
            <div>
              <SectionLabel>Request blood</SectionLabel>
              <CardTitle className="mt-1 text-2xl">
                Send a request to the admin team
              </CardTitle>
            </div>
            <Badge variant={openPendingCount >= MAX_OPEN_PENDING_REQUESTS ? 'urgent' : 'neutral'}>
              {openPendingCount}/{MAX_OPEN_PENDING_REQUESTS} open pending
            </Badge>
          </CardHeader>

          {openPendingCount >= MAX_OPEN_PENDING_REQUESTS && (
            <AlertBanner variant="error">
              <span className="inline-flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                You currently have {MAX_OPEN_PENDING_REQUESTS} open pending requests. Wait for an admin decision before submitting another request.
              </span>
            </AlertBanner>
          )}

          {eligibility.allowed ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-4 py-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-foreground">Verification:</span>
                <StatusBadge status={verification.status} />
                {verification.effectiveExpiryYmd && (
                  <span className="font-mono text-muted">
                    Valid until {verification.effectiveExpiryYmd}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => selectTab('profile')}
                className="font-medium text-secondary hover:underline cursor-pointer"
              >
                Manage in Profile
              </button>
            </div>
          ) : (
            <AlertBanner variant="error">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={verification.status} />
                  <span>{eligibility.reason}</span>
                </span>
                <button
                  type="button"
                  onClick={() => selectTab('profile')}
                  className="font-semibold underline cursor-pointer"
                >
                  Open Verification section
                </button>
              </div>
            </AlertBanner>
          )}

          <form action={submitBloodRequest} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Input
                name="requester_name"
                label="Your name"
                defaultValue={profile.full_name}
                autoComplete="name"
                required
              />
              <Input
                name="patient_name"
                label="Patient name"
                placeholder="Full name of patient"
                required
              />
              <Select name="blood_type" label="Blood type needed" defaultValue="O+">
                {BLOOD_TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </Select>
              <Input
                name="units_needed"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_UNITS_NEEDED}
                defaultValue="1"
                label="Units needed"
                hint={`Maximum ${MAX_UNITS_NEEDED} units per request.`}
                required
              />
              <Select name="urgency" label="Urgency" defaultValue="normal">
                {requestUrgencyOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <Select
                name="hospital"
                label="Hospital"
                value={selectedHospital}
                onChange={(e) => setSelectedHospital(e.target.value)}
                required
              >
                <option value="" disabled>
                  Select a hospital
                </option>
                {hospitals.map((hospital) => (
                  <option key={hospital} value={hospital}>
                    {hospital}
                  </option>
                ))}
              </Select>
              <div className="md:col-span-2">
                <Textarea
                  name="reason"
                  label="Reason or notes"
                  rows={3}
                  maxLength={1000}
                  placeholder="Optional clinical context or ward details"
                />
              </div>
            </div>

            <SubmitButton
              disabled={
                openPendingCount >= MAX_OPEN_PENDING_REQUESTS ||
                !eligibility.allowed
              }
              pendingText="Submitting request..."
            >
              Submit blood request
            </SubmitButton>
          </form>
        </Card>
      )}

      {activeTab === 'requests' && (
        <Card className="animate-fade-up space-y-5" padding="lg">
          <CardHeader>
            <div>
              <SectionLabel>Request tracking</SectionLabel>
              <CardTitle className="mt-1 text-2xl">My requests</CardTitle>
              <p className="mt-1 text-sm text-muted">
                Read-only status history of blood requests submitted from your account.
              </p>
            </div>
            <Button size="sm" onClick={() => selectTab('request')}>
              New blood request
            </Button>
          </CardHeader>

          {myRequests.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
              title="No blood requests submitted yet"
              description="When you submit a blood request for a patient, its review status will appear here."
              action={
                <Button size="sm" onClick={() => selectTab('request')}>
                  Submit a request
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {myRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {req.patient_name}
                      </span>
                      <Badge variant="rejected">{req.blood_type}</Badge>
                      <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                        {req.units_needed} unit{req.units_needed === 1 ? '' : 's'}
                      </span>
                      <StatusBadge status={req.urgency} />
                    </div>
                    <p className="truncate text-xs text-muted">
                      {req.hospital} · {formatManilaDateTime(req.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={req.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'map' && (
        <RequestLocationsMapPanel
          profileBarangay={profile.barangay}
          onRequestBloodHere={handleRequestBloodHere}
        />
      )}
    </div>
  )
}
