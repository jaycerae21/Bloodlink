import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Download,
  FileSpreadsheet,
} from 'lucide-react'
import Link from 'next/link'
import { barangays } from '@/app/barangays'
import { hospitals } from '@/app/hospitals'
import { PrintReportButton } from '@/app/admin/(protected)/reports/PrintReportButton'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { DataTable, DataTableBody, DataTableHead } from '@/components/ui/DataTable'
import { DateRangeFilter } from '@/components/ui/DateRangeFilter'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { StatCard } from '@/components/ui/StatCard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { RouteToast, type RouteToastItem } from '@/components/ui/Toast'
import { requireAdmin } from '@/lib/auth'
import { cn } from '@/lib/cn'
import { formatManilaDate, formatManilaDateTime } from '@/lib/date'
import {
  getDonorVerification,
  type DonorCardDbStatus,
} from '@/lib/donor-cards'
import {
  buildReportAnalytics,
  formatTurnaroundDuration,
  resolveReportFilters,
  sortDecisionRows,
  type ReportDonorRow,
  type ReportRequestRow,
  type ReportSortField,
} from '@/lib/reports'

const PAGE_SIZE = 15

function buildReportsHref(
  currentParams: Record<string, string | undefined>,
  overrides: Record<string, string | null>,
): string {
  const next = new URLSearchParams()
  for (const [key, value] of Object.entries(currentParams)) {
    if (value) next.set(key, value)
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === null || value === '') {
      next.delete(key)
    } else {
      next.set(key, value)
    }
  }
  const qs = next.toString()
  return qs ? `/admin/reports?${qs}` : '/admin/reports'
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const filters = resolveReportFilters(params)

  let requestQuery = supabase
    .from('blood_requests')
    .select(
      'id, requester_id, requester_name, requester_email, patient_name, barangay, blood_type, units_needed, urgency, hospital, status, created_at, updated_at',
    )
    .gte('created_at', filters.fromIso)
    .lte('created_at', filters.toIso)
    .order('created_at', { ascending: false })

  if (filters.bloodType) requestQuery = requestQuery.eq('blood_type', filters.bloodType)
  if (filters.barangay) requestQuery = requestQuery.eq('barangay', filters.barangay)
  if (filters.hospital) requestQuery = requestQuery.eq('hospital', filters.hospital)
  if (filters.urgency) requestQuery = requestQuery.eq('urgency', filters.urgency)
  if (filters.status) requestQuery = requestQuery.eq('status', filters.status)

  // Fetch filtered requests, donor profiles (strictly role = 'donor'), requester roles (counts only), and card status summaries in parallel;
  // never select medical details, storage_path, images, or card numbers.
  const [
    { data: requestsData, error: requestsError },
    { data: donorsData },
    { data: requesterRoleRows },
    { data: cardStatusRows },
  ] = await Promise.all([
    requestQuery,
    supabase
      .from('profiles')
      .select('id, blood_type, verification_status, verification_grace_until')
      .eq('role', 'donor'),
    supabase
      .from('profiles')
      .select('id, role')
      .in('role', ['donor', 'non_donor']),
    supabase
      .from('donor_card_status_summary')
      .select('donor_id, status, expires_on, verified_until'),
  ])

  const roleByProfileId = new Map(
    (requesterRoleRows ?? []).map((r) => [r.id as string, r.role as string]),
  )
  const cardByDonor = new Map(
    (cardStatusRows ?? []).map((row) => [row.donor_id as string, row]),
  )

  const requests = ((requestsData ?? []) as ReportRequestRow[]).map((req) => ({
    ...req,
    requester_role: req.requester_id
      ? roleByProfileId.get(req.requester_id) ?? 'donor'
      : 'donor',
  }))
  const donors: ReportDonorRow[] = (donorsData ?? []).map((donor) => {
    const cardRow = cardByDonor.get(donor.id as string)
    const verification = getDonorVerification(
      donor,
      cardRow
        ? {
            status: cardRow.status as DonorCardDbStatus,
            expires_on: (cardRow.expires_on as string | null) ?? null,
            verified_until: (cardRow.verified_until as string | null) ?? null,
          }
        : null,
    )
    return {
      blood_type: (donor.blood_type as string | null) ?? null,
      verification_status: verification.status,
    }
  })
  const analytics = buildReportAnalytics(requests, donors, filters)

  // Decision log rows (reviewed decisions by default, or all matching when pending explicitly selected)
  const decisionBaseRows =
    filters.status === 'pending'
      ? requests
      : requests.filter((r) =>
          ['approved', 'rejected', 'fulfilled'].includes(r.status),
        )
  const sortedDecisions = sortDecisionRows(
    decisionBaseRows,
    filters.sort,
    filters.dir,
  )
  const totalPages = Math.max(1, Math.ceil(sortedDecisions.length / PAGE_SIZE))
  const currentPage = Math.min(filters.page, totalPages)
  const paginatedDecisions = sortedDecisions.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const exportParams = new URLSearchParams()
  for (const key of [
    'preset',
    'from',
    'to',
    'bloodType',
    'barangay',
    'hospital',
    'urgency',
    'status',
  ] as const) {
    if (params[key]) exportParams.set(key, params[key]!)
  }
  const exportHref = exportParams.toString()
    ? `/admin/reports/export?${exportParams.toString()}`
    : '/admin/reports/export'

  const kpiCards = [
    {
      label: 'Total requests',
      value: analytics.totalRequests,
      sub: `${filters.fromDate} – ${filters.toDate}`,
      tone: 'default' as const,
    },
    {
      label: 'Pending',
      value: analytics.pendingCount,
      sub: 'Awaiting review',
      tone: 'primary' as const,
      badge: <StatusBadge status="pending" />,
    },
    {
      label: 'Approved',
      value: analytics.approvedCount,
      sub: 'Cleared for coordination',
      tone: 'secondary' as const,
      badge: <StatusBadge status="approved" />,
    },
    {
      label: 'Rejected',
      value: analytics.rejectedCount,
      sub: 'Declined / closed',
      tone: 'default' as const,
      badge: <StatusBadge status="rejected" />,
    },
    {
      label: 'Fulfilled',
      value: analytics.fulfilledCount,
      sub: 'Completed donations',
      tone: 'secondary' as const,
      badge: <StatusBadge status="fulfilled" />,
    },
    {
      label: 'Fulfillment rate',
      value: `${analytics.fulfillmentRate}%`,
      sub: `${analytics.fulfilledCount} of ${analytics.totalRequests} requests`,
      tone: 'default' as const,
    },
    {
      label: 'Total units requested',
      value: analytics.totalUnitsRequested,
      sub: 'Sum of requested blood units',
      tone: 'primary' as const,
    },
    {
      label: 'Avg decision time',
      value: formatTurnaroundDuration(analytics.avgDecisionHours),
      sub: 'Submission to status update',
      tone: 'default' as const,
    },
  ]

  const maxBloodUnits = Math.max(
    1,
    ...analytics.byBloodType.map((item) => item.units),
  )
  const maxTimeRequests = Math.max(
    1,
    ...analytics.overTime.map((point) => point.requests),
  )

  const renderSortLink = (field: ReportSortField, label: string, alignRight = false) => {
    const isActive = filters.sort === field
    const nextDir = isActive && filters.dir === 'desc' ? 'asc' : 'desc'
    const href = buildReportsHref(params, {
      sort: field,
      dir: nextDir,
      page: '1',
    })

    return (
      <Link
        href={href}
        className={cn(
          'inline-flex items-center gap-1 hover:text-primary focus-visible:outline-2 focus-visible:outline-secondary',
          alignRight && 'justify-end',
          isActive && 'text-primary',
        )}
      >
        <span>{label}</span>
        {isActive &&
          (filters.dir === 'asc' ? (
            <ArrowUp className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
          ))}
      </Link>
    )
  }

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Analytics & audit"
        title="Reports"
        description="Operational volume, fulfillment metrics, donor readiness snapshot, and decision audit log."
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <a
              href={exportHref}
              className={buttonStyles({ variant: 'primary', size: 'sm' })}
              aria-label="Export filtered report as CSV"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Export CSV</span>
            </a>
            <PrintReportButton />
            <Link
              href="/admin/requests"
              className={buttonStyles({ variant: 'outline', size: 'sm' })}
              aria-label="Back to blood requests review queue"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="max-sm:hidden">Review queue</span>
            </Link>
          </div>
        }
      />

      <RouteToast
        items={[
          ...(params.error
            ? [
                {
                  id: `reports-err:${params.error}`,
                  variant: 'error' as const,
                  title: 'Update failed',
                  message: params.error,
                },
              ]
            : []),
          ...(params.updated
            ? [
                {
                  id: 'reports-updated',
                  variant: 'success' as const,
                  title: 'Request updated',
                  message: 'Request status updated.',
                },
              ]
            : []),
        ] satisfies RouteToastItem[]}
      />

      <DateRangeFilter
        preset={filters.preset}
        fromDate={filters.fromDate}
        toDate={filters.toDate}
        bloodType={filters.bloodType}
        barangay={filters.barangay}
        hospital={filters.hospital}
        urgency={filters.urgency}
        status={filters.status}
        barangays={barangays}
        hospitals={hospitals}
      />

      {requestsError && (
        <AlertBanner variant="error">
          Could not load report data: {requestsError.message}
        </AlertBanner>
      )}

      {/* Bento Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card, idx) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={card.value}
            subtext={card.sub}
            tone={card.tone}
            badge={card.badge}
            style={{ animationDelay: `${idx * 35}ms` }}
          />
        ))}
      </div>

      {requests.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="No blood requests in this range"
          description={`No requests matched ${filters.fromDate} to ${filters.toDate} with the active filters.`}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href="/admin/reports?preset=year"
                className={buttonStyles({ variant: 'primary', size: 'sm' })}
              >
                View this year
              </Link>
              <Link
                href="/admin/reports"
                className={buttonStyles({ variant: 'outline', size: 'sm' })}
              >
                Reset filters
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {/* Charts & Breakdowns Bento Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Requests over time (SVG bar chart) */}
            <Card className="lg:col-span-7" padding="md">
              <CardHeader>
                <div>
                  <SectionLabel>Timeline</SectionLabel>
                  <CardTitle className="mt-1">Requests over time</CardTitle>
                </div>
                <span className="font-mono text-xs text-muted">
                  {analytics.overTime.length} period
                  {analytics.overTime.length === 1 ? '' : 's'}
                </span>
              </CardHeader>

              <div className="mt-4">
                <div
                  className="flex h-44 items-end gap-1.5 overflow-x-auto pb-1"
                  role="img"
                  aria-label="Bar chart of blood requests over selected date range"
                >
                  {analytics.overTime.map((point) => {
                    const heightPct = Math.max(
                      8,
                      Math.round((point.requests / maxTimeRequests) * 100),
                    )
                    return (
                      <div
                        key={point.bucket}
                        className="flex min-w-[28px] flex-1 flex-col items-center justify-end gap-1.5 h-full"
                        title={`${point.bucket}: ${point.requests} request(s), ${point.units} unit(s)`}
                      >
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-foreground">
                          {point.requests}
                        </span>
                        <div className="flex w-full max-w-[36px] flex-1 items-end rounded-t bg-surface-muted p-0.5">
                          <div
                            className="w-full rounded-t bg-primary transition-all"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="truncate font-mono text-[10px] text-muted">
                          {point.label}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </Card>

            {/* Units by blood type */}
            <Card className="lg:col-span-5" padding="md">
              <CardHeader>
                <div>
                  <SectionLabel tone="secondary">Demand by blood group</SectionLabel>
                  <CardTitle className="mt-1">Units &amp; requests by type</CardTitle>
                </div>
              </CardHeader>
              <div className="mt-4 space-y-2.5">
                {analytics.byBloodType.map((row) => {
                  const widthPct =
                    row.units > 0
                      ? Math.max(6, Math.round((row.units / maxBloodUnits) * 100))
                      : 0
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <Badge variant="rejected">{row.label}</Badge>
                          <span className="text-muted tabular-nums">
                            {row.requests} req
                          </span>
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-foreground">
                          {row.units} unit{row.units === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-secondary"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>

            {/* By Urgency & Requester Type */}
            <Card className="lg:col-span-4" padding="md">
              <CardHeader>
                <div>
                  <SectionLabel>Priority &amp; requester type</SectionLabel>
                  <CardTitle className="mt-1">By urgency &amp; requester</CardTitle>
                </div>
              </CardHeader>
              <div className="mt-4 divide-y divide-border text-sm">
                {analytics.byUrgency.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <StatusBadge status={item.label} />
                    <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                      <span className="text-muted">{item.requests} req</span>
                      <span className="font-semibold text-foreground">
                        {item.units} units
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 border-t border-border pt-3">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  By requester type (counts only)
                </p>
                <div className="mt-2 divide-y divide-border text-xs">
                  {analytics.byRequesterType.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <Badge variant={item.label === 'Non-donor' ? 'secondary' : 'neutral'}>
                        {item.label}
                      </Badge>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span className="text-muted">{item.requests} req</span>
                        <span className="font-semibold text-foreground">
                          {item.units} u
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* By Hospital */}
            <Card className="lg:col-span-4" padding="md">
              <CardHeader>
                <div>
                  <SectionLabel tone="secondary">Facilities</SectionLabel>
                  <CardTitle className="mt-1">By hospital</CardTitle>
                </div>
              </CardHeader>
              <div className="mt-4 max-h-60 divide-y divide-border overflow-y-auto text-xs">
                {analytics.byHospital.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <span className="min-w-0 break-words font-medium text-foreground">
                      {item.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                      <span className="text-muted">{item.requests} req</span>
                      <span className="font-semibold text-foreground">
                        {item.units} u
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* By Barangay */}
            <Card className="lg:col-span-4" padding="md">
              <CardHeader>
                <div>
                  <SectionLabel>Coverage</SectionLabel>
                  <CardTitle className="mt-1">By barangay</CardTitle>
                </div>
              </CardHeader>
              <div className="mt-4 max-h-60 divide-y divide-border overflow-y-auto text-xs">
                {analytics.byBarangay.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <span className="min-w-0 break-words font-medium text-foreground">
                      {item.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                      <span className="text-muted">{item.requests} req</span>
                      <span className="font-semibold text-foreground">
                        {item.units} u
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      {/* Donor Registry Snapshot (Counts Only, No Sensitive Medical Details) */}
      <Card padding="md">
        <CardHeader>
          <div>
            <SectionLabel tone="secondary">Donor snapshot</SectionLabel>
            <CardTitle className="mt-1">Registered donors by verification &amp; blood type</CardTitle>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
            {donors.length} total donors
          </span>
        </CardHeader>

        <div className="mt-4 grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              Verification status (counts only)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {analytics.donorsByVerification.map((item) => (
                <div
                  key={item.status}
                  className="rounded-lg border border-border bg-background p-3"
                >
                  <StatusBadge status={item.status} />
                  <p className="mt-2 font-display text-xl font-extrabold tracking-[-0.02em] tabular-nums text-foreground">
                    {item.count}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              Donors by blood type
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
              {analytics.donorsByBloodType.map((item) => (
                <div
                  key={item.bloodType}
                  className="rounded-lg border border-border bg-background p-2.5 text-center"
                >
                  <p className="font-sans text-xs font-bold tabular-nums text-primary">
                    {item.bloodType}
                  </p>
                  <p className="mt-1 font-display text-lg font-extrabold tracking-[-0.02em] tabular-nums text-foreground">
                    {item.count}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Decision Log Table */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <SectionLabel>Audit table</SectionLabel>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-foreground">
              Decision log
            </h2>
            <p className="text-xs text-muted">
              {filters.status === 'pending'
                ? 'Showing pending requests matching current filters.'
                : 'Showing reviewed decisions (approved, rejected, fulfilled) matching filters.'}
            </p>
          </div>
          <Badge variant="neutral">{sortedDecisions.length} records</Badge>
        </div>

        {sortedDecisions.length === 0 ? (
          <EmptyState
            icon={<FileSpreadsheet className="h-5 w-5" aria-hidden="true" />}
            title="No decision records match these filters"
            description="Reviewed requests (approved, rejected, fulfilled) will appear here once decided."
          />
        ) : (
          <>
            {/* Mobile stacked cards */}
            <div className="space-y-3 md:hidden">
              {paginatedDecisions.map((req) => (
                <Card key={req.id} padding="sm" className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {req.patient_name}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {req.barangay} · {req.requester_name}
                      </p>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-border pt-2.5 text-xs">
                    <div>
                      <p className="text-muted">Blood type</p>
                      <div className="mt-0.5">
                        <Badge variant="rejected">{req.blood_type}</Badge>
                      </div>
                    </div>
                    <div>
                      <p className="text-muted">Units</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                        {req.units_needed}
                      </p>
                    </div>
                    <div className="col-span-2 min-w-0">
                      <p className="text-muted">Hospital</p>
                      <p className="truncate font-medium text-foreground">
                        {req.hospital}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">Urgency</p>
                      <div className="mt-0.5">
                        <StatusBadge status={req.urgency} />
                      </div>
                    </div>
                    <div>
                      <p className="text-muted">Decided</p>
                      <p className="mt-0.5 font-mono text-foreground">
                        {formatManilaDate(req.updated_at)}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Desktop table */}
            <DataTable caption="Blood request decision log" className="hidden md:block">
              <DataTableHead>
                <tr>
                  <th className="px-4 py-3.5">{renderSortLink('patient_name', 'Patient & Request')}</th>
                  <th className="px-4 py-3.5">{renderSortLink('blood_type', 'Blood type')}</th>
                  <th className="px-4 py-3.5 text-right">
                    {renderSortLink('units_needed', 'Units', true)}
                  </th>
                  <th className="px-4 py-3.5">{renderSortLink('hospital', 'Hospital')}</th>
                  <th className="px-4 py-3.5">{renderSortLink('status', 'Status')}</th>
                  <th className="px-4 py-3.5">{renderSortLink('decided_at', 'Decided')}</th>
                </tr>
              </DataTableHead>
              <DataTableBody>
                {paginatedDecisions.map((req) => (
                  <tr
                    key={req.id}
                    className="transition-colors hover:bg-background/60"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-foreground">{req.patient_name}</p>
                        <StatusBadge status={req.urgency} />
                      </div>
                      <p className="text-xs text-muted">
                        {req.barangay} · {req.requester_name}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="rejected">{req.blood_type}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-foreground">
                      {req.units_needed}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-foreground">
                      {req.hospital}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={req.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted">
                      {formatManilaDateTime(req.updated_at)}
                    </td>
                  </tr>
                ))}
              </DataTableBody>
            </DataTable>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
                <span>
                  Page {currentPage} of {totalPages} ({sortedDecisions.length} total)
                </span>
                <div className="flex items-center gap-2">
                  {currentPage > 1 ? (
                    <Link
                      href={buildReportsHref(params, {
                        page: String(currentPage - 1),
                      })}
                      className={buttonStyles({ variant: 'outline', size: 'sm' })}
                    >
                      Previous
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      className={buttonStyles({
                        variant: 'outline',
                        size: 'sm',
                        className: 'pointer-events-none opacity-45',
                      })}
                    >
                      Previous
                    </span>
                  )}
                  {currentPage < totalPages ? (
                    <Link
                      href={buildReportsHref(params, {
                        page: String(currentPage + 1),
                      })}
                      className={buttonStyles({ variant: 'outline', size: 'sm' })}
                    >
                      Next
                    </Link>
                  ) : (
                    <span
                      aria-disabled="true"
                      className={buttonStyles({
                        variant: 'outline',
                        size: 'sm',
                        className: 'pointer-events-none opacity-45',
                      })}
                    >
                      Next
                    </span>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
