'use client'

import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  Droplets,
  HeartHandshake,
  LayoutGrid,
  MapPin,
  Send,
  UserCheck,
} from 'lucide-react'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { submitBloodRequest, updateDonorAvailability } from '@/app/auth/actions'
import { hospitals } from '@/app/hospitals'
import { requestUrgencyOptions } from '@/app/request-urgency'
import { Badge } from '@/components/ui/Badge'
import { Button, SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { SkeletonMap } from '@/components/ui/Skeleton'
import { Textarea } from '@/components/ui/Textarea'
import { cn } from '@/lib/cn'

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
  { id: 'map', label: 'Map of Manolo', icon: MapPin },
] as const

type TabId = (typeof navItems)[number]['id']

export type DonorProfile = {
  full_name: string
  contact_number: string
  barangay: string
  blood_type: string
  availability: string
  consent: boolean
  previous_donation_count: number | null
  medical_condition_status: 'yes' | 'no' | 'prefer_not_to_say' | null
  medical_condition_details: string | null
}

type DonorDashboardProps = {
  email: string
  profile: DonorProfile
  profileLoadError: string | null
}

export default function DonorDashboard({
  email,
  profile,
  profileLoadError,
}: DonorDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabId>('overview')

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
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-all duration-150 cursor-pointer lg:w-full',
                      isActive
                        ? 'bg-primary text-white shadow-xs'
                        : 'text-foreground hover:bg-surface-muted',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive ? 'text-white' : 'text-muted',
                      )}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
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
            <div className="mt-3 flex items-center gap-2">
              <Badge variant="available">Donor status: active</Badge>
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
              <div className="mt-3 flex items-center gap-2">
                <Badge variant="available">Active</Badge>
                <Badge variant="neutral">RA 10173 Consented</Badge>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Your donor profile is active for Manolo Fortich coordination.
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
                onClick={() => setActiveTab('availability')}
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
                  <Button onClick={() => setActiveTab('request')}>
                    Request blood now
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setActiveTab('availability')}
                  >
                    Update availability
                  </Button>
                </div>
              </div>
            </Card>

            {/* Nearby requests card */}
            <Card
              className="animate-fade-up md:col-span-5"
              style={{ animationDelay: '200ms' }}
            >
              <div className="flex items-center justify-between gap-2">
                <SectionLabel tone="secondary">Nearby requests</SectionLabel>
                <Badge variant="urgent">3 active</Badge>
              </div>
              <p className="mt-3 font-mono text-3xl font-bold tabular-nums text-foreground">
                3
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Active community blood requests across nearby barangays. Keep your blood type and availability updated for faster matching.
              </p>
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
                MHO & Tankulan Covered Court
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
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setActiveTab('map')}
                >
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
                  <dt className="text-xs text-muted">Health disclosure</dt>
                  <dd className="mt-0.5 font-semibold text-foreground">
                    {profile.medical_condition_status === 'yes'
                      ? 'Yes'
                      : profile.medical_condition_status === 'no'
                        ? 'No'
                        : profile.medical_condition_status === 'prefer_not_to_say'
                          ? 'Prefer not to say'
                          : 'Not recorded'}
                  </dd>
                </div>
              </dl>
              <div className="mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('profile')}
                >
                  View full profile
                </Button>
              </div>
            </Card>
          </div>
        )}

        {activeTab === 'profile' && (
          <Card className="animate-fade-up space-y-6" padding="lg">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <SectionLabel>Donor profile</SectionLabel>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                  Complete your donor details
                </h2>
              </div>
              <Badge variant="available">Synced from onboarding</Badge>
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
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </Select>

                <Select
                  name="availability"
                  label="Current status"
                  defaultValue={profile.availability}
                >
                  <option>Weekends</option>
                  <option>Weekdays</option>
                  <option>Any time</option>
                  <option>Only emergencies</option>
                  <option>Not available</option>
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
            <div className="border-b border-border pb-4">
              <SectionLabel>Request blood</SectionLabel>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                Send a request to the admin team
              </h2>
            </div>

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
                <Select
                  name="blood_type"
                  label="Blood type needed"
                  defaultValue="O+"
                >
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </Select>
                <Input
                  name="units_needed"
                  type="number"
                  min={1}
                  defaultValue="1"
                  label="Units needed"
                  required
                />
                <Select
                  name="urgency"
                  label="Urgency"
                  defaultValue="normal"
                >
                  {requestUrgencyOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <Select
                  name="hospital"
                  label="Hospital"
                  defaultValue=""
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
                    placeholder="Optional clinical context or ward details"
                  />
                </div>
              </div>

              <SubmitButton pendingText="Submitting request...">
                Submit blood request
              </SubmitButton>
            </form>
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
