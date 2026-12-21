import { ArrowRight, Users } from 'lucide-react'
import Link from 'next/link'
import { DonorActionsCell } from '@/app/admin/(protected)/donors/DonorActionsCell'
import { InitialReviewDrawerTrigger } from '@/app/admin/(protected)/donors/InitialReviewDrawerTrigger'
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
import { RouteToast, type RouteToastItem } from '@/components/ui/Toast'
import { requireAdmin } from '@/lib/auth'
import { cn } from '@/lib/cn'
import { DONOR_STATUSES, formatBloodTypeLabel } from '@/lib/constants'
import {
  getDonorVerification,
  type DonorCardDbStatus,
} from '@/lib/donor-cards'
import {
  buildDonorSearchPlan,
  escapeSqlLike,
  matchesDonorSearch,
  sanitizePostgrestFilterValue,
} from '@/lib/donor-search'

const VERIFICATION_FILTER_OPTIONS = [
  'all',
  'pending',
  'approved',
  'expiring_soon',
  'expired',
  'rejected',
  'unverified',
] as const
type VerificationFilterOption = (typeof VERIFICATION_FILTER_OPTIONS)[number]

const VERIFICATION_FILTER_LABELS: Record<VerificationFilterOption, string> = {
  all: 'All',
  pending: 'Pending queue',
  approved: 'Approved',
  expiring_soon: 'Expiring in 30d',
  expired: 'Expired',
  rejected: 'Rejected',
  unverified: 'Unverified / No card',
}

const ROLE_FILTER_OPTIONS = ['all', 'donor', 'non_donor'] as const
type RoleFilterOption = (typeof ROLE_FILTER_OPTIONS)[number]

const ROLE_FILTER_LABELS: Record<RoleFilterOption, string> = {
  all: 'All types',
  donor: 'Donors',
  non_donor: 'Non-donors',
}

function normalizeVerificationFilter(
  verificationParam?: string,
  cardStatusParam?: string,
): VerificationFilterOption {
  const candidate = verificationParam ?? (cardStatusParam === 'none' ? 'unverified' : cardStatusParam)
  if (candidate && VERIFICATION_FILTER_OPTIONS.includes(candidate as VerificationFilterOption)) {
    return candidate as VerificationFilterOption
  }
  return 'all'
}

function normalizeRoleFilter(typeParam?: string): RoleFilterOption {
  if (typeParam && ROLE_FILTER_OPTIONS.includes(typeParam as RoleFilterOption)) {
    return typeParam as RoleFilterOption
  }
  return 'all'
}

function buildFilterHref({
  q,
  type,
  verification,
  status,
}: {
  q?: string
  type?: string
  verification?: string
  status?: string
}) {
  const next = new URLSearchParams()
  if (q) next.set('q', q)
  if (type && type !== 'all') next.set('type', type)
  if (verification && verification !== 'all') next.set('verification', verification)
  if (status && status !== 'all') next.set('status', status)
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
    type?: string
    verification?: string
    status?: string
    cardStatus?: string
  }>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams

  const selectedType = normalizeRoleFilter(params.type)
  const selectedVerification = normalizeVerificationFilter(
    params.verification,
    params.cardStatus,
  )
  const selectedStatus = DONOR_STATUSES.includes(
    params.status as (typeof DONOR_STATUSES)[number],
  )
    ? params.status!
    : 'all'

  const searchPlan = buildDonorSearchPlan(params.q)

  // Never select medical_condition_details or storage_path in admin list queries.
  let query = supabase
    .from('profiles')
    .select(
      'id, full_name, email, contact_number, blood_type, availability, barangay, role, sms_opt_out, verification_status, verification_grace_until, donor_status, created_at',
    )
    .in('role', selectedType === 'all' ? ['donor', 'non_donor'] : [selectedType])
    .order('created_at', { ascending: false })

  if (selectedStatus !== 'all') {
    query = query.eq('donor_status', selectedStatus)
  }

  if (searchPlan.kind === 'blood_type') {
    query = query.eq('role', 'donor')
    if (searchPlan.bloodType === 'Unknown') {
      query = query.or(
        'blood_type.eq.Unknown,blood_type.eq.N/A,blood_type.eq.Not set,blood_type.is.null',
      )
    } else {
      query = query.eq('blood_type', searchPlan.bloodType)
    }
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
      .select('donor_id, document_type, status, expires_on, verified_until, rejection_reason, created_at')
      .is('superseded_at', null),
  ])

  type CardRow = {
    donor_id: string
    document_type?: string | null
    status: DonorCardDbStatus
    expires_on: string | null
    verified_until: string | null
    rejection_reason: string | null
    created_at: string
  }

  const cardByDonor = new Map<string, CardRow>()
  for (const row of (cardRows ?? []) as CardRow[]) {
    cardByDonor.set(row.donor_id, row)
  }

  const enrichedDonors = (rawDonors ?? [])
    .filter((donor) => {
      if (searchPlan.kind === 'blood_type' && donor.role !== 'donor') {
        return false
      }
      return matchesDonorSearch(donor, searchPlan)
    })
    .map((donor) => {
      const activeCard = cardByDonor.get(donor.id) ?? null
      const verification = getDonorVerification(donor, activeCard)
      return {
        donor,
        activeCard,
        verification,
      }
    })

  // Oldest pending upload first for review queue efficiency
  const pendingQueue = enrichedDonors
    .filter((item) => item.verification.status === 'pending')
    .sort((a, b) => {
      const aTime = Date.parse(a.activeCard?.created_at ?? a.donor.created_at ?? '') || 0
      const bTime = Date.parse(b.activeCard?.created_at ?? b.donor.created_at ?? '') || 0
      return aTime - bTime
    })

  const donors = enrichedDonors
    .filter((item) => {
      if (selectedVerification === 'all') return true
      return item.verification.status === selectedVerification
    })
    .sort((a, b) => {
      if (selectedVerification === 'pending') {
        const aTime = Date.parse(a.activeCard?.created_at ?? a.donor.created_at ?? '') || 0
        const bTime = Date.parse(b.activeCard?.created_at ?? b.donor.created_at ?? '') || 0
        return aTime - bTime
      }
      return 0
    })

  const hasActiveFilters =
    searchPlan.kind !== 'empty' ||
    selectedType !== 'all' ||
    selectedVerification !== 'all' ||
    selectedStatus !== 'all'

  const donorCountOnly = donors.filter((item) => item.donor.role === 'donor').length
  const nonDonorCountOnly = donors.filter((item) => item.donor.role === 'non_donor').length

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
        eyebrow="Directory & verification"
        title="Signed-up donors"
        description="Review donor cards and non-donor valid IDs, monitor expiry deadlines, manage donor status, and send SMS to verified donors."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {pendingQueue.length > 0 && (
              <Link
                href={buildFilterHref({
                  q: searchPlan.normalizedQuery,
                  type: selectedType,
                  verification: 'pending',
                  status: selectedStatus,
                }) + `&reviewCard=${encodeURIComponent(pendingQueue[0].donor.id)}`}
                className={buttonStyles({ variant: 'primary', size: 'sm' })}
              >
                <span>Review pending ({pendingQueue.length})</span>
                <ArrowRight aria-hidden="true" />
              </Link>
            )}
            <Badge variant="neutral">
              {donorCountOnly} donor{donorCountOnly === 1 ? '' : 's'}
            </Badge>
            {nonDonorCountOnly > 0 && (
              <Badge variant="secondary">
                {nonDonorCountOnly} non-donor{nonDonorCountOnly === 1 ? '' : 's'}
              </Badge>
            )}
          </div>
        }
      />

      {reviewCardUuid && (
        <InitialReviewDrawerTrigger
          key={reviewCardUuid}
          initialDonorId={reviewCardUuid}
        />
      )}

      <RouteToast
        items={[
          ...(params.error
            ? [
                {
                  id: `donors-err:${params.error}`,
                  variant: 'error' as const,
                  title: 'Update failed',
                  message: params.error,
                },
              ]
            : []),
          ...(params.updated
            ? [
                {
                  id: 'donors-updated',
                  variant: 'success' as const,
                  title: 'Donor updated',
                  message: 'Donor status updated.',
                },
              ]
            : []),
          ...(params.cardUpdated
            ? [
                {
                  id: `donors-card:${params.cardUpdated}`,
                  variant: 'success' as const,
                  title: 'Verification updated',
                  message: `Donor verification marked as ${params.cardUpdated}.`,
                },
              ]
            : []),
        ] satisfies RouteToastItem[]}
      />

      {/* Search & Combinable Filters */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            paramName="q"
            placeholder="Search name, initials (JD), blood type (O+, a neg, N/A), barangay, or contact..."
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

        <div className="flex flex-col gap-3 border-t border-border pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted">
              Account type:
            </span>
            {ROLE_FILTER_OPTIONS.map((roleOpt) => {
              const active = selectedType === roleOpt
              return (
                <NavLink
                  key={roleOpt}
                  href={buildFilterHref({
                    q: searchPlan.normalizedQuery,
                    type: roleOpt,
                    verification: selectedVerification,
                    status: selectedStatus,
                  })}
                  label={ROLE_FILTER_LABELS[roleOpt]}
                  showLoaderInSlot={false}
                  className={cn(
                    'inline-flex min-h-[36px] items-center rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'border-foreground bg-foreground text-white'
                      : 'border-border bg-surface text-foreground hover:bg-surface-muted',
                  )}
                >
                  {ROLE_FILTER_LABELS[roleOpt]}
                </NavLink>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted">
              Verification:
            </span>
            {VERIFICATION_FILTER_OPTIONS.map((ver) => {
              const active = selectedVerification === ver
              const countHint =
                ver === 'pending' && pendingQueue.length > 0
                  ? ` (${pendingQueue.length})`
                  : ''
              return (
                <NavLink
                  key={ver}
                  href={buildFilterHref({
                    q: searchPlan.normalizedQuery,
                    type: selectedType,
                    verification: ver,
                    status: selectedStatus,
                  })}
                  label={VERIFICATION_FILTER_LABELS[ver]}
                  showLoaderInSlot={false}
                  className={cn(
                    'inline-flex min-h-[36px] items-center rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-surface text-foreground hover:bg-surface-muted',
                  )}
                >
                  {VERIFICATION_FILTER_LABELS[ver]}
                  {countHint}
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
                    type: selectedType,
                    verification: selectedVerification,
                    status: st,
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
            {donors.map(({ donor, activeCard, verification }) => {
              const isNonDonor = donor.role === 'non_donor'
              const donorStatus = donor.donor_status ?? 'active'
              const donorName = donor.full_name ?? 'Unknown member'
              const expiryLabel = verification.effectiveExpiryYmd
                ? `${verification.isGraceActive ? 'Grace ' : ''}${verification.effectiveExpiryYmd}`
                : '—'

              return (
                <Card key={donor.id} padding="sm" className="flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate font-semibold text-foreground">
                            {donorName}
                          </p>
                          <Badge variant={isNonDonor ? 'secondary' : 'neutral'}>
                            {isNonDonor ? 'Non-donor' : 'Donor'}
                          </Badge>
                        </div>
                        <p className="truncate text-xs text-muted">
                          {donor.email ?? ''}
                        </p>
                      </div>
                      {!isNonDonor && (
                        <Badge variant="rejected" className="shrink-0">
                          {formatBloodTypeLabel(donor.blood_type)}
                        </Badge>
                      )}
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
                      <div className="min-w-0">
                        <p className="text-muted">Availability</p>
                        <p className="truncate font-medium text-foreground">
                          {isNonDonor ? 'N/A (Non-donor)' : donor.availability ?? 'Not set'}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-muted">Valid until</p>
                        <p className="truncate font-mono font-medium tabular-nums text-foreground">
                          {expiryLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={verification.status} />
                      {!isNonDonor && <StatusBadge status={donorStatus} />}
                    </div>
                  </div>

                  <div className="border-t border-border pt-3">
                    <DonorActionsCell
                      donorId={donor.id}
                      donorName={donorName}
                      accountRole={isNonDonor ? 'non_donor' : 'donor'}
                      verificationStatus={verification.status}
                      donorStatus={donorStatus}
                      hasActiveCard={Boolean(activeCard)}
                      hasContact={Boolean(donor.contact_number?.trim())}
                      smsOptOut={Boolean(donor.sms_opt_out)}
                      variant="card"
                    />
                  </div>
                </Card>
              )
            })}
          </div>

          {/* Desktop 7-column table (lg+) */}
          <DataTable
            caption="Signed-up members directory"
            className="hidden overflow-visible lg:block"
          >
            <DataTableHead className="sticky top-0 z-10">
              <tr>
                <th className="sticky left-0 z-20 bg-background px-4 py-3.5 text-left">
                  Member
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Type
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Blood type
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Verification
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Valid until
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-left">
                  Donor status
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 text-right">
                  Actions
                </th>
              </tr>
            </DataTableHead>
            <DataTableBody>
              {donors.map(({ donor, activeCard, verification }) => {
                const isNonDonor = donor.role === 'non_donor'
                const donorStatus = donor.donor_status ?? 'active'
                const donorName = donor.full_name ?? 'Unknown member'
                const expiryLabel = verification.effectiveExpiryYmd
                  ? verification.effectiveExpiryYmd
                  : '—'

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
                      {!isNonDonor && (
                        <p className="truncate text-[11px] text-muted-subtle">
                          {donor.availability ?? 'Availability not set'}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      <Badge variant={isNonDonor ? 'secondary' : 'neutral'}>
                        {isNonDonor ? 'Non-donor' : 'Donor'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      {isNonDonor ? (
                        <span className="text-xs text-muted">—</span>
                      ) : (
                        <Badge variant="rejected">
                          {formatBloodTypeLabel(donor.blood_type)}
                        </Badge>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      <StatusBadge status={verification.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle font-mono text-xs tabular-nums text-foreground">
                      <span>{expiryLabel}</span>
                      {verification.isGraceActive && (
                        <span className="ml-1.5 text-[11px] font-sans text-muted">
                          (Grace)
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      {isNonDonor ? (
                        <span className="text-xs text-muted">—</span>
                      ) : (
                        <StatusBadge status={donorStatus} />
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                      <div className="flex justify-end">
                        <DonorActionsCell
                          donorId={donor.id}
                          donorName={donorName}
                          accountRole={isNonDonor ? 'non_donor' : 'donor'}
                          verificationStatus={verification.status}
                          donorStatus={donorStatus}
                          hasActiveCard={Boolean(activeCard)}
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
