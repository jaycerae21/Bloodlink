'use client'

import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  ClipboardList,
  Download,
  Droplets,
  ExternalLink,
  HeartHandshake,
  LogOut,
  MapPin,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import {
  logout,
  submitBloodRequest,
  submitDataRequest,
  updateDonorAvailability,
  updateSmsPreference,
} from '@/app/auth/actions'
import { DonorCardSection } from '@/app/dashboard/DonorCardSection'
import { DONATION_SITES, type DonationSite } from '@/app/donation-sites'
import { hospitals } from '@/app/hospitals'
import { requestUrgencyOptions } from '@/app/request-urgency'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Button, SubmitButton } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { SkeletonMap } from '@/components/ui/Skeleton'
import { StatCard } from '@/components/ui/StatCard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'
import {
  AVAILABILITY_OPTIONS,
  BLOOD_TYPES,
  MAX_OPEN_PENDING_REQUESTS,
  MAX_UNITS_NEEDED,
  UNKNOWN_BLOOD_TYPE_HINT,
  UNKNOWN_BLOOD_TYPE_LABEL,
  formatBloodTypeLabel,
} from '@/lib/constants'
import { formatManilaDate, formatManilaDateTime } from '@/lib/date'
import {
  evaluateRequestEligibility,
  getDonorVerification,
  type DonorCardSummary,
} from '@/lib/donor-cards'

const DonorLeafletMap = dynamic(
  () => import('@/app/dashboard/DonorLeafletMap'),
  {
    ssr: false,
    loading: () => (
      <SkeletonMap
        heightClass="h-[60dvh] min-h-[300px] max-h-[440px] lg:h-[440px] lg:max-h-none"
        label="Loading Manolo Fortich map..."
      />
    ),
  },
)

const validTabs = [
  'overview',
  'profile',
  'availability',
  'request',
  'requests',
  'map',
] as const

export type DonorTabId = (typeof validTabs)[number]

export type DonorProfile = {
  full_name: string
  contact_number: string
  barangay: string
  blood_type: string
  availability: string
  consent: boolean
  consent_policy_version: string
  verification_status: 'unverified' | 'pending' | 'approved' | 'rejected'
  verification_grace_until?: string | null
  donor_status: 'active' | 'inactive' | 'unavailable' | 'deferred'
  sms_opt_out: boolean
  previous_donation_count: number | null
  medical_condition_status: 'yes' | 'no' | 'prefer_not_to_say' | null
  medical_condition_details: string | null
}

export type DonorBloodRequest = {
  id: string
  patient_name: string
  blood_type: string
  units_needed: number
  urgency: string
  hospital: string
  barangay: string
  status: string
  created_at: string
}

export type DonorDataRequest = {
  id: string
  request_type: string
  status: string
  created_at: string
}

type DonorDashboardProps = {
  initialTab?: DonorTabId
  profile: DonorProfile
  myRequests: DonorBloodRequest[]
  myDataRequests: DonorDataRequest[]
  profileLoadError: string | null
  donorCard: DonorCardSummary | null
  donorCardSignedUrl: string | null
  requireVerifiedCard: boolean
}

export default function DonorDashboard({
  initialTab = 'overview',
  profile,
  myRequests,
  myDataRequests,
  profileLoadError,
  donorCard,
  donorCardSignedUrl,
  requireVerifiedCard,
}: DonorDashboardProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab') as DonorTabId | null
  const activeTab: DonorTabId =
    tabParam && validTabs.includes(tabParam) ? tabParam : initialTab

  const [liveCard, setLiveCard] = useState<DonorCardSummary | null>(donorCard)
  const [liveCardSignedUrl, setLiveCardSignedUrl] = useState<string | null>(
    donorCardSignedUrl,
  )
  const [prevPropCard, setPrevPropCard] = useState(donorCard)
  const [selectedAvailability, setSelectedAvailability] = useState(
    profile.availability || 'Weekends',
  )
  const [prevPropAvailability, setPrevPropAvailability] = useState(
    profile.availability,
  )
  const [selectedSiteId, setSelectedSiteId] = useState<DonationSite['id']>(
    DONATION_SITES[0].id,
  )
  const [mapFocusTick, setMapFocusTick] = useState(0)

  if (donorCard !== prevPropCard) {
    setPrevPropCard(donorCard)
    setLiveCard(donorCard)
    setLiveCardSignedUrl(donorCardSignedUrl)
  }

  if (profile.availability !== prevPropAvailability) {
    setPrevPropAvailability(profile.availability)
    setSelectedAvailability(profile.availability || 'Weekends')
  }

  const selectTab = (tab: DonorTabId) => {
    const url = tab === 'overview' ? '/dashboard' : `/dashboard?tab=${tab}`
    router.replace(url, { scroll: false })
  }

  const handleCardSaved = (nextCard: DonorCardSummary, nextUrl: string | null) => {
    setLiveCard(nextCard)
    setLiveCardSignedUrl(nextUrl)
  }

  const verification = getDonorVerification(
    {
      verification_status: profile.verification_status,
      verification_grace_until: profile.verification_grace_until,
    },
    liveCard,
  )
  const cardEligibility = evaluateRequestEligibility(
    verification,
    requireVerifiedCard,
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
            <strong>Verification pending:</strong> an administrator is reviewing your donor card. You can browse your dashboard and update availability while blood request submission awaits approval.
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
            {verification.rejectionReason ? `: ${verification.rejectionReason}` : '.'} Upload a clearer donor card to unlock blood requests.
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectTab('profile')}
              className="min-h-[44px] px-1 font-semibold underline cursor-pointer sm:min-h-0"
            >
              Upload a new card
            </button>
            {bannerLogoutForm}
          </span>
        </span>
      </AlertBanner>
    ) : verification.status === 'expired' ? (
      <AlertBanner variant="error">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Your donor card expired, please upload a new one.</strong> Blood request submission is locked until re-verified.
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectTab('profile')}
              className="min-h-[44px] px-1 font-semibold underline cursor-pointer sm:min-h-0"
            >
              Upload a new card
            </button>
            {bannerLogoutForm}
          </span>
        </span>
      </AlertBanner>
    ) : verification.status === 'expiring_soon' ? (
      <AlertBanner variant="info">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Your donor verification expires in{' '}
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
    ) : verification.isGraceActive && !liveCard ? (
      <AlertBanner variant="info">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Existing donor grace period:</strong> upload your donor card by{' '}
            <span className="font-mono font-semibold">
              {verification.effectiveExpiryYmd}
            </span>{' '}
            to keep full verified access.
          </span>
          <button
            type="button"
            onClick={() => selectTab('profile')}
            className="font-semibold underline cursor-pointer"
          >
            Upload card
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
              <SectionLabel>Status</SectionLabel>
              <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusBadge status={profile.donor_status} />
              <StatusBadge
                status={verification.status}
                label={`Verification: ${verification.status.replace('_', ' ')}`}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              RA 10173 consent v{profile.consent_policy_version} recorded.
            </p>
          </Card>

          {/* Blood type card */}
          <StatCard
            label="Blood type"
            value={formatBloodTypeLabel(profile.blood_type)}
            subtext="Self-reported type"
            tone="primary"
            badge={<Droplets className="h-4 w-4 text-primary" aria-hidden="true" />}
            className="lg:col-span-4"
            style={{ animationDelay: '50ms' }}
          />

          {/* Availability card */}
          <Card
            interactive
            className="animate-fade-up sm:col-span-2 lg:col-span-4"
            style={{ animationDelay: '100ms' }}
          >
            <div className="flex items-center justify-between gap-2">
              <SectionLabel tone="secondary">Availability</SectionLabel>
              <CalendarClock className="h-4 w-4 text-secondary" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">
              {profile.availability || 'Weekends'}
            </p>
            <button
              type="button"
              onClick={() => selectTab('availability')}
              className="mt-2 inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-secondary hover:underline sm:min-h-0 cursor-pointer"
            >
              Adjust schedule
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Card>

          {/* Quick request card */}
          <Card
            className="animate-fade-up border-primary/20 bg-primary/[0.03] sm:col-span-2 lg:col-span-7"
            style={{ animationDelay: '150ms' }}
          >
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <SectionLabel>Quick request</SectionLabel>
                <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground">
                  Need blood for a patient in Manolo Fortich?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Send a routine or urgent request directly to administrators for Bukidnon Provincial Hospital, Phillips Memorial, or Mission Buenaventure.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  disabled={!cardEligibility.allowed}
                  onClick={() => selectTab('request')}
                >
                  Request blood now
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                {!cardEligibility.allowed ? (
                  <Button variant="outline" onClick={() => selectTab('profile')}>
                    View verification status
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => selectTab('availability')}>
                    Update availability
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {/* My Requests summary card */}
          <Card
            interactive
            className="animate-fade-up sm:col-span-2 lg:col-span-5"
            style={{ animationDelay: '200ms' }}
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
              Total blood requests submitted from your account. Track approval and fulfillment status.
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

          {/* Map preview card */}
          <Card
            interactive
            className="animate-fade-up lg:col-span-6"
            style={{ animationDelay: '250ms' }}
          >
            <div className="flex items-center justify-between gap-2">
              <SectionLabel tone="secondary">Donation venues</SectionLabel>
              <MapPin className="h-4 w-4 text-secondary" aria-hidden="true" />
            </div>
            <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
              Manolo Fortich donation sites
            </h3>
            <ul className="mt-3 space-y-2 border-t border-border pt-3 text-xs text-muted">
              {DONATION_SITES.map((site) => (
                <li key={site.id} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{site.name}</span>
                  <span className="font-mono shrink-0">{site.shortName}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <Button variant="secondary" size="sm" onClick={() => selectTab('map')}>
                Open interactive map
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </Card>

          {/* Profile summary card */}
          <Card
            interactive
            className="animate-fade-up lg:col-span-6"
            style={{ animationDelay: '300ms' }}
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
              <div>
                <dt className="text-xs text-muted">Past donations</dt>
                <dd className="mt-0.5 font-mono font-semibold text-foreground">
                  {profile.previous_donation_count ?? 'Not recorded'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">SMS notifications</dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  {profile.sms_opt_out ? 'Opted out' : 'Enabled'}
                </dd>
              </div>
            </dl>
            <div className="mt-4">
              <Button variant="outline" size="sm" onClick={() => selectTab('profile')}>
                Manage profile &amp; privacy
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
            profileVerificationStatus={profile.verification_status}
            profileGraceUntil={profile.verification_grace_until}
            onCardSaved={handleCardSaved}
            mode="profile"
          />

          <Card className="animate-fade-up space-y-6" padding="lg">
            <CardHeader>
              <div>
                <SectionLabel>Donor profile</SectionLabel>
                <CardTitle className="mt-1 text-2xl">Your donor details</CardTitle>
              </div>
              <Badge variant={profile.consent ? 'available' : 'pending'}>
                {profile.consent
                  ? `RA 10173 Consent v${profile.consent_policy_version}`
                  : 'Consent pending'}
              </Badge>
            </CardHeader>

            <div className="grid gap-4 md:grid-cols-2">
              <Input label="Full name" value={profile.full_name} readOnly />
              <Input
                label="Blood type (self-reported)"
                value={formatBloodTypeLabel(profile.blood_type)}
                readOnly
              />
              <Input label="Barangay" value={profile.barangay} readOnly />
              <Input
                label="Contact number"
                value={profile.contact_number}
                readOnly
              />
            </div>

            <Input label="Availability" value={profile.availability} readOnly />

            <section className="rounded-lg border border-border bg-background p-5">
              <SectionLabel tone="secondary">Health record</SectionLabel>
              <h3 className="mt-1.5 text-lg font-semibold tracking-tight text-foreground">
                Donation history and health
              </h3>
              {profileLoadError ? (
                <AlertBanner variant="error" className="mt-3">
                  Could not load your donation history and health details: {profileLoadError}
                </AlertBanner>
              ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-border bg-surface p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                      Previous blood donations
                    </p>
                    <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.02em] tabular-nums text-foreground">
                      {profile.previous_donation_count ?? 'Not recorded'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                      Medical condition disclosure
                    </p>
                    <p className="mt-2 text-base font-semibold text-foreground">
                      {profile.medical_condition_status === 'yes'
                        ? 'Yes'
                        : profile.medical_condition_status === 'no'
                          ? 'No'
                          : profile.medical_condition_status === 'prefer_not_to_say'
                            ? 'Prefer not to say'
                            : 'Not recorded'}
                    </p>
                  </div>
                  {profile.medical_condition_status === 'yes' && (
                    <div className="rounded-lg border border-border bg-surface p-4 md:col-span-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                        Additional note
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
                        {profile.medical_condition_details || 'No additional details provided.'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>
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
              Choose whether coordinators may send you SMS outreach or blood request updates.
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
                  Log a request for a portable copy of your donor profile and request history.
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

      {activeTab === 'availability' && (
        <Card className="animate-fade-up" padding="lg">
          <form action={updateDonorAvailability} className="space-y-6">
            <CardHeader>
              <div>
                <SectionLabel>Availability</SectionLabel>
                <CardTitle className="mt-1 text-2xl">Set your donation schedule</CardTitle>
              </div>
            </CardHeader>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                Quick schedule presets
              </p>
              <div className="flex flex-wrap gap-2">
                {AVAILABILITY_OPTIONS.map((option) => {
                  const selected = selectedAvailability === option
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedAvailability(option)}
                      className={cn(
                        'min-h-[44px] rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer sm:min-h-[36px]',
                        selected
                          ? 'border-primary bg-primary text-white'
                          : 'border-border bg-background text-foreground hover:border-border-strong',
                      )}
                    >
                      {option}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Select
                name="blood_type"
                label="Blood type (self-reported)"
                defaultValue={profile.blood_type}
                hint={UNKNOWN_BLOOD_TYPE_HINT}
              >
                <option value="Unknown">{UNKNOWN_BLOOD_TYPE_LABEL}</option>
                {BLOOD_TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </Select>

              <Select
                name="availability"
                label="Current status"
                value={selectedAvailability}
                onChange={(e) => setSelectedAvailability(e.target.value)}
              >
                {AVAILABILITY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            </div>

            <SubmitButton pendingText="Updating availability...">
              Update availability
            </SubmitButton>
          </form>
        </Card>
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

          {cardEligibility.allowed ? (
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
                Manage in Verification
              </button>
            </div>
          ) : (
            <AlertBanner variant="error">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={verification.status} />
                  <span>{cardEligibility.reason}</span>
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
              <Select name="hospital" label="Hospital" defaultValue="" required>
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
                !cardEligibility.allowed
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
        <Card className="animate-fade-up space-y-5" padding="lg">
          <CardHeader>
            <div>
              <SectionLabel tone="secondary">Map of Manolo</SectionLabel>
              <CardTitle className="mt-1 text-2xl">
                Manolo Fortich donation venues
              </CardTitle>
              <p className="mt-1 text-xs text-muted">
                Select any marker or venue card below to pan the map and view directions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
              {DONATION_SITES.map((site) => (
                <span key={site.id} className="inline-flex items-center gap-1.5">
                  <span
                    className={cn(
                      'h-2.5 w-2.5 rounded-full',
                      site.tone === 'primary'
                        ? 'bg-primary'
                        : site.tone === 'secondary'
                          ? 'bg-secondary'
                          : 'bg-accent',
                    )}
                  />
                  <span>
                    {site.order}. {site.shortName}
                  </span>
                </span>
              ))}
            </div>
          </CardHeader>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <DonorLeafletMap
                selectedSiteId={selectedSiteId}
                focusTick={mapFocusTick}
                onSelectSite={(siteId) => {
                  setSelectedSiteId(siteId)
                  setMapFocusTick((t) => t + 1)
                }}
              />
            </div>

            <div className="space-y-3 lg:col-span-4">
              <SectionLabel tone="muted">All 3 donation sites</SectionLabel>
              <div className="space-y-2.5">
                {DONATION_SITES.map((site) => {
                  const selected = site.id === selectedSiteId
                  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`

                  return (
                    <div
                      key={site.id}
                      className={cn(
                        'rounded-lg border p-3.5 transition-colors',
                        selected
                          ? 'border-primary bg-primary/[0.04]'
                          : 'border-border bg-background hover:border-border-strong',
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setSelectedSiteId(site.id)
                          setMapFocusTick((t) => t + 1)
                        }}
                        className="w-full min-h-[44px] text-left focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-primary">
                            #{site.order}
                          </span>
                          <Badge
                            variant={
                              site.tone === 'secondary' ? 'secondary' : 'rejected'
                            }
                          >
                            {site.shortName}
                          </Badge>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-foreground">
                          {site.name}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted">
                          {site.address}
                        </p>
                      </button>
                      <div className="mt-2.5 border-t border-border pt-2">
                        <a
                          href={directionsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-secondary"
                        >
                          <span>Get directions</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
