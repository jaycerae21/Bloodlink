'use client'

import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  ClipboardList,
  Download,
  Droplets,
  HeartHandshake,
  LayoutGrid,
  MapPin,
  Send,
  ShieldAlert,
  Trash2,
  UserCheck,
} from 'lucide-react'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import {
  submitBloodRequest,
  submitDataRequest,
  updateDonorAvailability,
  updateSmsPreference,
} from '@/app/auth/actions'
import { hospitals } from '@/app/hospitals'
import { getRequestUrgencyLabel, requestUrgencyOptions } from '@/app/request-urgency'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { Button, SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { SkeletonMap } from '@/components/ui/Skeleton'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'
import {
  AVAILABILITY_OPTIONS,
  BLOOD_TYPES,
  MAX_OPEN_PENDING_REQUESTS,
} from '@/lib/constants'

const DonorLeafletMap = dynamic(
  () => import('@/app/dashboard/DonorLeafletMap'),
  {
    ssr: false,
    loading: () => (
      <SkeletonMap
        heightClass="h-[420px]"
        label="Loading Manolo Fortich map..."
      />
    ),
  },
)

const navItems = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'profile', label: 'Profile', icon: UserCheck },
  { id: 'availability', label: 'Availability', icon: CalendarClock },
  { id: 'request', label: 'Request blood', icon: Send },
  { id: 'requests', label: 'My requests', icon: ClipboardList },
  { id: 'map', label: 'Map of Manolo', icon: MapPin },
] as const

export type DonorTabId = (typeof navItems)[number]['id']

export type DonorProfile = {
  full_name: string
  contact_number: string
  barangay: string
  blood_type: string
  availability: string
  consent: boolean
  consent_policy_version: string
  verification_status: 'pending' | 'approved' | 'rejected'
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
  email: string
  initialTab?: DonorTabId
  profile: DonorProfile
  myRequests: DonorBloodRequest[]
  myDataRequests: DonorDataRequest[]
  profileLoadError: string | null
}

function statusBadgeVariant(status: string): BadgeVariant {
  if (status === 'approved') return 'approved'
  if (status === 'rejected') return 'rejected'
  if (status === 'fulfilled') return 'fulfilled'
  return 'pending'
}

export default function DonorDashboard({
  email,
  initialTab = 'overview',
  profile,
  myRequests,
  myDataRequests,
  profileLoadError,
}: DonorDashboardProps) {
  const [activeTab, setActiveTab] = useState<DonorTabId>(initialTab)

  const selectTab = (tab: DonorTabId) => {
    setActiveTab(tab)
    if (typeof window !== 'undefined') {
      const url = tab === 'overview' ? '/dashboard' : `/dashboard?tab=${tab}`
      window.history.replaceState(null, '', url)
    }
  }

  const openPendingCount = myRequests.filter((r) => r.status === 'pending').length

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Sidebar navigation */}
      <aside className="lg:col-span-3">
        <Card padding="sm" className="sticky top-24 space-y-5">
          <div>
            <SectionLabel className="px-2">Donor tools</SectionLabel>
            <nav
              aria-label="Donor dashboard sections"
              className="mt-3 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
            >
              {navItems.map((item) => {
                const Icon = item.icon
                const isActive = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-all duration-150 cursor-pointer lg:w-full',
                      isActive
                        ? 'bg-primary text-white shadow-xs'
                        : 'text-foreground hover:bg-surface-muted',
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-white' : 'text-muted',
                        )}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'requests' && myRequests.length > 0 && (
                      <span
                        className={cn(
                          'rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold',
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-surface-muted text-foreground',
                        )}
                      >
                        {myRequests.length}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </div>

          <div className="hidden border-t border-border pt-4 lg:block">
            <SectionLabel tone="muted">Account</SectionLabel>
            <p className="mt-2 truncate text-sm font-semibold text-foreground">
              {profile.full_name}
            </p>
            <p className="truncate text-xs text-muted">{email}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Badge
                variant={profile.donor_status === 'active' ? 'available' : 'neutral'}
              >
                {profile.donor_status}
              </Badge>
              <Badge variant={statusBadgeVariant(profile.verification_status)}>
                {profile.verification_status}
              </Badge>
            </div>
          </div>
        </Card>
      </aside>

      {/* Main Content */}
      <section className="lg:col-span-9">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Status card */}
            <Card
              interactive
              className="animate-fade-up md:col-span-4"
              style={{ animationDelay: '0ms' }}
            >
              <div className="flex items-center justify-between gap-2">
                <SectionLabel>Status</SectionLabel>
                <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Badge
                  variant={profile.donor_status === 'active' ? 'available' : 'neutral'}
                >
                  {profile.donor_status}
                </Badge>
                <Badge variant={statusBadgeVariant(profile.verification_status)}>
                  Verification: {profile.verification_status}
                </Badge>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                RA 10173 consent v{profile.consent_policy_version} recorded.
              </p>
            </Card>

            {/* Blood type card */}
            <Card
              interactive
              className="animate-fade-up md:col-span-4"
              style={{ animationDelay: '50ms' }}
            >
              <div className="flex items-center justify-between gap-2">
                <SectionLabel>Blood type</SectionLabel>
                <Droplets className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-primary">
                {profile.blood_type}
              </p>
              <p className="mt-1.5 text-xs text-muted">Self-reported type</p>
            </Card>

            {/* Availability card */}
            <Card
              interactive
              className="animate-fade-up md:col-span-4"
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
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline cursor-pointer"
              >
                Adjust schedule
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </Card>

            {/* Quick request card (2x1) */}
            <Card
              className="animate-fade-up border-primary/20 bg-primary/[0.03] md:col-span-7"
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
                  <Button onClick={() => selectTab('request')}>
                    Request blood now
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button variant="outline" onClick={() => selectTab('availability')}>
                    Update availability
                  </Button>
                </div>
              </div>
            </Card>

            {/* My Requests summary card */}
            <Card
              interactive
              className="animate-fade-up md:col-span-5"
              style={{ animationDelay: '200ms' }}
            >
              <div className="flex items-center justify-between gap-2">
                <SectionLabel tone="secondary">My requests</SectionLabel>
                <Badge variant={openPendingCount > 0 ? 'pending' : 'neutral'}>
                  {openPendingCount}/{MAX_OPEN_PENDING_REQUESTS} open
                </Badge>
              </div>
              <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-foreground">
                {myRequests.length}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Total blood requests submitted from your account. Track approval and fulfillment status below.
              </p>
              <button
                type="button"
                onClick={() => selectTab('requests')}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline cursor-pointer"
              >
                View my requests
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </Card>

            {/* Map preview card */}
            <Card
              interactive
              className="animate-fade-up md:col-span-6"
              style={{ animationDelay: '250ms' }}
            >
              <div className="flex items-center justify-between gap-2">
                <SectionLabel tone="secondary">Donation venues</SectionLabel>
                <MapPin className="h-4 w-4 text-secondary" aria-hidden="true" />
              </div>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
                MHO &amp; Tankulan Covered Court
              </h3>
              <ul className="mt-3 space-y-2 border-t border-border pt-3 text-xs text-muted">
                <li className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">Municipal Health Office (MHO)</span>
                  <span className="font-mono">Tankulan</span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">Barangay Tankulan Covered Court</span>
                  <span className="font-mono">Venue</span>
                </li>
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
              className="animate-fade-up md:col-span-6"
              style={{ animationDelay: '300ms' }}
            >
              <div className="flex items-center justify-between gap-2">
                <SectionLabel>Profile summary</SectionLabel>
                <HeartHandshake className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">Barangay</dt>
                  <dd className="mt-0.5 font-semibold text-foreground">{profile.barangay}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Contact</dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-foreground">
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
            <Card className="animate-fade-up space-y-6" padding="lg">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <SectionLabel>Donor profile</SectionLabel>
                  <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                    Your donor details
                  </h2>
                </div>
                <Badge variant={profile.consent ? 'available' : 'pending'}>
                  {profile.consent
                    ? `RA 10173 Consent v${profile.consent_policy_version}`
                    : 'Consent pending'}
                </Badge>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Input label="Full name" value={profile.full_name} readOnly />
                <Input
                  label="Blood type (self-reported)"
                  value={profile.blood_type}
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
                  <p className="mt-3 rounded-lg border border-critical/30 bg-critical/5 p-3 text-sm text-critical">
                    Could not load your donation history and health details: {profileLoadError}
                  </p>
                ) : (
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-border bg-surface p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                        Previous blood donations
                      </p>
                      <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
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

            {/* SMS Preference */}
            <Card className="animate-fade-up space-y-4" padding="lg">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <SectionLabel tone="secondary">Communication preference</SectionLabel>
                  <h3 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
                    SMS Notifications
                  </h3>
                </div>
                <Badge variant={profile.sms_opt_out ? 'rejected' : 'available'}>
                  {profile.sms_opt_out ? 'Opted out' : 'Subscribed'}
                </Badge>
              </div>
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

            {/* Data Privacy Actions (Export / Deletion Request) */}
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
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <span className="font-medium capitalize text-foreground">
                          Data {item.request_type} request
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-muted">
                            {new Date(item.created_at).toLocaleDateString()}
                          </span>
                          <Badge variant={statusBadgeVariant(item.status)}>
                            {item.status}
                          </Badge>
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
              <div className="border-b border-border pb-4">
                <SectionLabel>Availability</SectionLabel>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                  Set your donation schedule
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                  <label
                    key={day}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-border-strong"
                  >
                    <input
                      type="checkbox"
                      defaultChecked={day === 'Sat' || day === 'Sun'}
                      className="h-4 w-4 rounded accent-primary"
                    />
                    <span>{day}</span>
                  </label>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Select
                  name="blood_type"
                  label="Blood type (self-reported)"
                  defaultValue={profile.blood_type}
                >
                  <option value="Unknown">I don&apos;t know / not sure</option>
                  {BLOOD_TYPES.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </Select>

                <Select
                  name="availability"
                  label="Current status"
                  defaultValue={profile.availability}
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
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <SectionLabel>Request blood</SectionLabel>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                  Send a request to the admin team
                </h2>
              </div>
              <Badge variant={openPendingCount >= MAX_OPEN_PENDING_REQUESTS ? 'urgent' : 'neutral'}>
                {openPendingCount}/{MAX_OPEN_PENDING_REQUESTS} open pending
              </Badge>
            </div>

            {openPendingCount >= MAX_OPEN_PENDING_REQUESTS && (
              <div className="flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  You currently have {MAX_OPEN_PENDING_REQUESTS} open pending requests. Wait for an admin decision before submitting another request.
                </span>
              </div>
            )}

            <form action={submitBloodRequest} className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  name="requester_name"
                  label="Your name"
                  defaultValue={profile.full_name}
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
                  min={1}
                  max={10}
                  defaultValue="1"
                  label="Units needed"
                  hint="Maximum 10 units per request."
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
                disabled={openPendingCount >= MAX_OPEN_PENDING_REQUESTS}
                pendingText="Submitting request..."
              >
                Submit blood request
              </SubmitButton>
            </form>
          </Card>
        )}

        {activeTab === 'requests' && (
          <Card className="animate-fade-up space-y-5" padding="lg">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
              <div>
                <SectionLabel>Request tracking</SectionLabel>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                  My requests
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Read-only status history of blood requests submitted from your account.
                </p>
              </div>
              <Button size="sm" onClick={() => selectTab('request')}>
                New blood request
              </Button>
            </div>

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
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {req.patient_name}
                        </span>
                        <span className="font-mono text-xs font-bold text-primary">
                          {req.blood_type} × {req.units_needed}
                        </span>
                        <Badge variant={req.urgency !== 'normal' ? 'urgent' : 'neutral'}>
                          {getRequestUrgencyLabel(req.urgency)}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted">
                        {req.hospital} · {new Date(req.created_at).toLocaleString()}
                      </p>
                    </div>
                    <Badge variant={statusBadgeVariant(req.status)}>
                      {req.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {activeTab === 'map' && (
          <Card className="animate-fade-up space-y-5" padding="lg">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
              <div>
                <SectionLabel tone="secondary">Map view</SectionLabel>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                  MHO and Tankulan Covered Court
                </h2>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                  MHO
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-secondary" />
                  Tankulan Court
                </span>
              </div>
            </div>

            <DonorLeafletMap />
          </Card>
        )}
      </section>
    </div>
  )
}
