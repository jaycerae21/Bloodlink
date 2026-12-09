import { Users } from 'lucide-react'
import Link from 'next/link'
import { DonorActionsCell } from '@/app/admin/donors/DonorActionsCell'
import { InitialReviewDrawerTrigger } from '@/app/admin/donors/InitialReviewDrawerTrigger'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { DataTable, DataTableBody, DataTableHead } from '@/components/ui/DataTable'
import { EmptyState } from '@/components/ui/EmptyState'
import { NavLink } from '@/components/ui/NavLink'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchInput } from '@/components/ui/SearchInput'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { requireAdmin } from '@/lib/auth'
import { cn } from '@/lib/cn'
import {
  DONOR_CARD_STATUSES,
  DONOR_STATUSES,
  VERIFICATION_STATUSES,
} from '@/lib/constants'
import {
  getEffectiveDonorCardStatus,
  type EffectiveDonorCardStatus,
} from '@/lib/donor-cards'
import {
  buildDonorSearchPlan,
  escapeSqlLike,
  matchesDonorSearch,
  sanitizePostgrestFilterValue,
} from '@/lib/donor-search'

const CARD_FILTER_OPTIONS = ['all', 'none', ...DONOR_CARD_STATUSES] as const
type CardFilterOption = (typeof CARD_FILTER_OPTIONS)[number]

function buildFilterHref({
  q,
  verification,
  status,
  cardStatus,
}: {
  q?: string
  verification?: string
  status?: string
  cardStatus?: string
}) {
  const next = new URLSearchParams()
  if (q) next.set('q', q)
  if (verification && verification !== 'all') next.set('verification', verification)
  if (status && status !== 'all') next.set('status', status)
  if (cardStatus && cardStatus !== 'all') next.set('cardStatus', cardStatus)
  const qs = next.toString()
  return qs ? `/admin/donors?${qs}` : '/admin/donors'
}

export default async function AdminDonorsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string
    updated?: string
    cardUpdated?: string
    reviewCard?: string
    q?: string
    verification?: string
    status?: string
    cardStatus?: string
  }>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams

  const selectedVerification = VERIFICATION_STATUSES.includes(
    params.verification as (typeof VERIFICATION_STATUSES)[number],
  )
    ? params.verification!
    : 'all'
  const selectedStatus = DONOR_STATUSES.includes(
    params.status as (typeof DONOR_STATUSES)[number],
  )
    ? params.status!
    : 'all'
  const selectedCardStatus: CardFilterOption = CARD_FILTER_OPTIONS.includes(
    params.cardStatus as CardFilterOption,
  )
    ? (params.cardStatus as CardFilterOption)
    : 'all'

  const searchPlan = buildDonorSearchPlan(params.q)

  // Never select medical_condition_details or storage_path in admin list queries.
  let query = supabase
    .from('profiles')
    .select(
      'id, full_name, email, contact_number, blood_type, availability, barangay, role, sms_opt_out, verification_status, donor_status',
    )
    .eq('role', 'donor')
    .order('created_at', { ascending: false })

  if (selectedVerification !== 'all') {
    query = query.eq('verification_status', selectedVerification)
  }
  if (selectedStatus !== 'all') {
    query = query.eq('donor_status', selectedStatus)
  }

  if (searchPlan.kind === 'blood_type') {
    query = query.eq('blood_type', searchPlan.bloodType)
  } else if (searchPlan.kind === 'text') {
    if (searchPlan.singleLetter) {
      query = query.ilike('full_name', `${searchPlan.singleLetter}%`)
    } else if (searchPlan.initials) {
      const pattern = `%${searchPlan.initials.join('%')}%`
      query = query.ilike('full_name', pattern)
    } else if (searchPlan.words.length > 0) {
      const firstSafe = escapeSqlLike(
        sanitizePostgrestFilterValue(searchPlan.words[0]),
      )
      if (firstSafe) {
        query = query.or(
          `full_name.ilike.%${firstSafe}%,barangay.ilike.%${firstSafe}%,contact_number.ilike.%${firstSafe}%`,
        )
      }
    }
  }

  const [{ data: rawDonors, error }, { data: cardRows }] = await Promise.all([
    query,
    supabase
      .from('donor_cards')
      .select('donor_id, status, expires_on')
      .is('superseded_at', null),
  ])

  const cardStatusMap = new Map<string, EffectiveDonorCardStatus>()
  for (const row of cardRows ?? []) {
    cardStatusMap.set(
      row.donor_id as string,
      getEffectiveDonorCardStatus({
        status: row.status as 'pending' | 'approved' | 'rejected',
        expires_on: (row.expires_on as string | null) ?? null,
      }),
    )
  }

  const donors = (rawDonors ?? [])
    .filter((donor) => matchesDonorSearch(donor, searchPlan))
    .filter((donor) => {
      if (selectedCardStatus === 'all') return true
      const effective = cardStatusMap.get(donor.id) ?? 'none'
      if (selectedCardStatus === 'rejected') {
        return effective === 'rejected' || effective === 'expired'
      }
      return effective === selectedCardStatus
    })

  const hasActiveFilters =
    searchPlan.kind !== 'empty' ||
    selectedVerification !== 'all' ||
    selectedStatus !== 'all' ||
    selectedCardStatus !== 'all'

  const reviewCardUuid =
    params.reviewCard &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      params.reviewCard,
    )
      ? params.reviewCard
      : null

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Directory"
        title="Signed-up donors"
        description="Verify donor eligibility, review donor cards, manage availability status, and send direct SMS notifications."
        actions={
          <Badge variant="neutral">
            {donors.length} {hasActiveFilters ? 'matching' : 'total'} donor
            {donors.length === 1 ? '' : 's'}
          </Badge>
        }
      />

      {reviewCardUuid && (
        <InitialReviewDrawerTrigger initialDonorId={reviewCardUuid} />
      )}

      {params.error && <AlertBanner variant="error">{params.error}</AlertBanner>}
      {params.updated && (
        <AlertBanner variant="success">Donor status updated.</AlertBanner>
      )}
      {params.cardUpdated && (
        <AlertBanner variant="success">
          Donor card marked as {params.cardUpdated}.
        </AlertBanner>
      )}

      {/* Search & Combinable Filters */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            paramName="q"
            placeholder="Search name, initials (JD), blood type (O+, a neg), barangay, or contact..."
            ariaLabel="Search donors by name, initials, blood type, barangay, or contact"
            className="sm:max-w-xl"
          />
          {hasActiveFilters && (
            <Link
              href="/admin/donors"
              className={buttonStyles({ variant: 'outline', size: 'sm' })}
            >
              Clear filters
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted">
              Verification:
            </span>
            {(['all', ...VERIFICATION_STATUSES] as const).map((ver) => {
              const active = selectedVerification === ver
              return (
                <NavLink
                  key={ver}
                  href={buildFilterHref({
                    q: searchPlan.normalizedQuery,
                    verification: ver,
                    status: selectedStatus,
                    cardStatus: selectedCardStatus,
                  })}
                  label={`${ver} verification`}
                  showLoaderInSlot={false}
                  className={cn(
                    'inline-flex min-h-[36px] items-center rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-surface text-foreground hover:bg-surface-muted',
                  )}
                >
                  {ver}
                </NavLink>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted">
              Donor status:
            </span>
            {(['all', ...DONOR_STATUSES] as const).map((st) => {
              const active = selectedStatus === st
              return (
                <NavLink
                  key={st}
                  href={buildFilterHref({
                    q: searchPlan.normalizedQuery,
                    verification: selectedVerification,
                    status: st,
                    cardStatus: selectedCardStatus,
                  })}
                  label={`${st} donor status`}
                  showLoaderInSlot={false}
                  className={cn(
                    'inline-flex min-h-[36px] items-center rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                    active
                      ? 'border-secondary bg-secondary text-white'
                      : 'border-border bg-surface text-foreground hover:bg-surface-muted',
                  )}
                >
                  {st}
                </NavLink>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted">
              Donor card:
            </span>
            {CARD_FILTER_OPTIONS.map((cs) => {
              const active = selectedCardStatus === cs
              return (
                <NavLink
                  key={cs}
                  href={buildFilterHref({
                    q: searchPlan.normalizedQuery,
                    verification: selectedVerification,
                    status: selectedStatus,
                    cardStatus: cs,
                  })}
                  label={`${cs} donor card`}
                  showLoaderInSlot={false}
                  className={cn(
                    'inline-flex min-h-[36px] items-center rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                    active
                      ? 'border-foreground bg-foreground text-white'
                      : 'border-border bg-surface text-foreground hover:bg-surface-muted',
                  )}
                >
                  {cs === 'none' ? 'No card' : cs}
                </NavLink>
              )
            })}
          </div>
        </div>
      </Card>

      {error ? (
        <AlertBanner variant="error">
          Could not load donors: {error.message}
        </AlertBanner>
      ) : donors.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title={
            searchPlan.kind !== 'empty'
              ? `No donors match '${searchPlan.normalizedQuery}'`
              : hasActiveFilters
                ? 'No donors match the selected filters'
                : 'No signed-up donors yet'
          }
          description={
            hasActiveFilters
              ? 'Try another name, initials (such as JD), blood type (such as O+ or a neg), barangay, or clear your filters.'
              : 'Registered donors who complete onboarding will appear in this directory.'
          }
          action={
            hasActiveFilters ? (
              <Link
                href="/admin/donors"
                className={buttonStyles({ variant: 'primary', size: 'sm' })}
              >
                Clear search &amp; filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Mobile & Tablet stacked cards (< lg) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
            {donors.map((donor) => {
              const verificationStatus = donor.verification_status ?? 'pending'
              const donorStatus = donor.donor_status ?? 'active'
              const cardStatus = cardStatusMap.get(donor.id) ?? 'none'
              const donorName = donor.full_name ?? 'Unknown donor'

              return (
                <Card key={donor.id} padding="sm" className="flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {donorName}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {donor.email ?? ''}
                        </p>
                      </div>
                      <Badge variant="rejected" className="shrink-0">
                        {donor.blood_type ?? 'Unknown'}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-y border-border py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="text-muted">Contact</p>
                        <p className="truncate font-mono font-medium tabular-nums text-foreground">
                          {donor.contact_number ?? '—'}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-muted">Barangay</p>
                        <p className="truncate font-medium text-foreground">
                          {donor.barangay ?? '—'}
                        </p>
                      </div>
                      <div className="col-span-2 min-w-0">
                        <p className="text-muted">Availability</p>
                        <p className="truncate font-medium text-foreground">
                          {donor.availability ?? 'Not set'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={verificationStatus} />
                      <StatusBadge status={donorStatus} />
                      <StatusBadge status={cardStatus} />
                    </div>
                  </div>

                  <div className="border-t border-border pt-3">
                    <DonorActionsCell
                      donorId={donor.id}
                      donorName={donorName}
                      verificationStatus={verificationStatus}
                      donorStatus={donorStatus}
                      cardStatus={cardStatus}
                      hasContact={Boolean(donor.contact_number?.trim())}
                      smsOptOut={Boolean(donor.sms_opt_out)}
                      variant="card"
                    />
                  </div>
                </Card>
              )
            })}
          </div>

          {/* Desktop 6-column table (lg+) */}
          <DataTable
            caption="Signed-up donors directory"
            className="hidden overflow-visible lg:block"
          >
            <DataTableHead className="sticky top-0 z-10">
              <tr>
                <th className="sticky left-0 z-20 bg-background px-4 py-3.5 text-left">
                  Donor
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Blood type
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Verification
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Donor status
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Donor card
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-right">
                  Actions
                </th>
              </tr>
            </DataTableHead>
            <DataTableBody>
              {donors.map((donor) => {
                const verificationStatus = donor.verification_status ?? 'pending'
                const donorStatus = donor.donor_status ?? 'active'
                const cardStatus = cardStatusMap.get(donor.id) ?? 'none'
                const donorName = donor.full_name ?? 'Unknown donor'

                return (
                  <tr
                    key={donor.id}
                    className="group transition-colors hover:bg-background/60"
                  >
                    <td className="sticky left-0 z-10 min-w-[220px] bg-surface px-4 py-3.5 align-middle group-hover:bg-background/60">
                      <p className="truncate font-semibold text-foreground">
                        {donorName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                        <span className="font-mono tabular-nums">
                          {donor.contact_number ?? 'No number'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{donor.barangay ?? 'Unspecified'}</span>
                      </p>
                      <p className="truncate text-[11px] text-muted-subtle">
                        {donor.availability ?? 'Availability not set'}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      <Badge variant="rejected">
                        {donor.blood_type ?? 'Unknown'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      <StatusBadge status={verificationStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      <StatusBadge status={donorStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      <StatusBadge status={cardStatus} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      <div className="flex justify-end">
                        <DonorActionsCell
                          donorId={donor.id}
                          donorName={donorName}
                          verificationStatus={verificationStatus}
                          donorStatus={donorStatus}
                          cardStatus={cardStatus}
                          hasContact={Boolean(donor.contact_number?.trim())}
                          smsOptOut={Boolean(donor.sms_opt_out)}
                          variant="table"
                        />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </DataTableBody>
          </DataTable>
        </>
      )}
    </section>
  )
}
