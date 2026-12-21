import { BarChart3, ClipboardList } from 'lucide-react'
import { updateBloodRequestStatus } from '@/app/auth/actions'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { DataTable, DataTableBody, DataTableHead } from '@/components/ui/DataTable'
import { EmptyState } from '@/components/ui/EmptyState'
import { NavLink } from '@/components/ui/NavLink'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { RouteToast, type RouteToastItem } from '@/components/ui/Toast'
import { requireAdmin } from '@/lib/auth'
import { cn } from '@/lib/cn'
import {
  getDonorVerification,
  type DonorCardDbStatus,
  type DonorVerificationResult,
} from '@/lib/donor-cards'

const statusOptions = ['all', 'pending', 'approved', 'rejected', 'fulfilled'] as const

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string; status?: string }>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const selectedStatus = statusOptions.includes(
    (params.status ?? 'all') as (typeof statusOptions)[number],
  )
    ? (params.status ?? 'all')
    : 'all'

  const baseQuery = supabase
    .from('blood_requests')
    .select('*')
    .order('created_at', { ascending: false })
  const { data: requests, error } =
    selectedStatus === 'all' ? await baseQuery : await baseQuery.eq('status', selectedStatus)

  const requesterIds = Array.from(
    new Set((requests ?? []).map((r) => r.requester_id).filter(Boolean)),
  )

  const [{ data: requesterProfiles }, { data: cardStatusRows }] =
    requesterIds.length > 0
      ? await Promise.all([
          supabase
            .from('profiles')
            .select('id, role, verification_status, verification_grace_until')
            .in('id', requesterIds),
          supabase
            .from('donor_card_status_summary')
            .select('donor_id, status, expires_on, verified_until')
            .in('donor_id', requesterIds),
        ])
      : [{ data: [] }, { data: [] }]

  const profileById = new Map(
    (requesterProfiles ?? []).map((p) => [p.id as string, p]),
  )
  const cardByDonor = new Map(
    (cardStatusRows ?? []).map((c) => [c.donor_id as string, c]),
  )

  const verificationByRequester = new Map<string, DonorVerificationResult>()
  for (const id of requesterIds) {
    const profileRow = profileById.get(id) ?? null
    const cardRow = cardByDonor.get(id)
    verificationByRequester.set(
      id,
      getDonorVerification(
        profileRow,
        cardRow
          ? {
              status: cardRow.status as DonorCardDbStatus,
              expires_on: (cardRow.expires_on as string | null) ?? null,
              verified_until: (cardRow.verified_until as string | null) ?? null,
            }
          : null,
      ),
    )
  }

  const tabs = [
    { value: 'all', label: 'All requests' },
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'fulfilled', label: 'Fulfilled' },
  ]

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Review queue"
        title="Blood requests"
        description="Approve, reject, or mark requests as fulfilled. Status updates automatically notify the requester via SMS."
        actions={
          <NavLink
            href="/admin/reports"
            label="Reports"
            showLoaderInSlot={false}
            className={buttonStyles({ variant: 'outline', size: 'sm' })}
          >
            <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>View reports</span>
          </NavLink>
        }
      />

      <RouteToast
        items={[
          ...(params.error
            ? [
                {
                  id: `requests-err:${params.error}`,
                  variant: 'error' as const,
                  title: 'Update failed',
                  message: params.error,
                },
              ]
            : []),
          ...(params.updated
            ? [
                {
                  id: 'requests-updated',
                  variant: 'success' as const,
                  title: 'Request updated',
                  message: 'Request status updated.',
                },
              ]
            : []),
        ] satisfies RouteToastItem[]}
      />

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const isActive = selectedStatus === tab.value
          const href =
            tab.value === 'all'
              ? '/admin/requests'
              : `/admin/requests?status=${tab.value}`

          return (
            <NavLink
              key={tab.value}
              href={href}
              label={tab.label}
              showLoaderInSlot={false}
              className={cn(
                'inline-flex min-h-[44px] items-center rounded-lg border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] transition-colors sm:min-h-[36px]',
                isActive
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-muted',
              )}
            >
              {tab.label}
            </NavLink>
          )
        })}
      </div>

      {error ? (
        <AlertBanner variant="error">
          Could not load requests: {error.message}
        </AlertBanner>
      ) : !requests?.length ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" aria-hidden="true" />}
          title={`No ${selectedStatus === 'all' ? 'blood requests' : `${selectedStatus} requests`} yet`}
          description="Submitted patient blood requests will appear here for administrator review."
        />
      ) : (
        <>
          {/* Mobile stacked cards */}
          <div className="space-y-3 md:hidden">
            {requests.map((request) => {
              const requesterRole = profileById.get(request.requester_id)?.role
              const isNonDonor = requesterRole === 'non_donor'
              const verification = verificationByRequester.get(request.requester_id)
              const verStatus = verification?.status ?? 'unverified'
              const flaggedLapsed =
                verStatus === 'expired' ||
                verStatus === 'unverified' ||
                verStatus === 'rejected'

              return (
              <Card key={request.id} padding="sm" className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {request.patient_name}
                    </p>
                    <p className="truncate text-xs text-muted">{request.barangay}</p>
                  </div>
                  <StatusBadge status={request.status} />
                </div>

                <div className="grid grid-cols-2 gap-2 border-y border-border py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="text-muted">Requester</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate font-medium text-foreground">
                        {request.requester_name}
                      </p>
                      <Badge variant={isNonDonor ? 'secondary' : 'neutral'}>
                        {isNonDonor ? 'Non-donor' : 'Donor'}
                      </Badge>
                    </div>
                    <p className="truncate text-muted">{request.requester_email}</p>
                  </div>
                  <div>
                    <p className="text-muted">Blood type</p>
                    <div className="mt-0.5">
                      <Badge variant="rejected">{request.blood_type}</Badge>
                    </div>
                  </div>
                  <div>
                    <p className="text-muted">Units needed</p>
                    <p className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                      {request.units_needed}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-muted">Urgency</p>
                    <div className="mt-0.5">
                      <StatusBadge status={request.urgency} />
                    </div>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <p className="text-muted">Requester verification</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={verStatus} />
                      {flaggedLapsed && (
                        <Badge variant="urgent">Lapsed after request</Badge>
                      )}
                      <NavLink
                        href={`/admin/donors?reviewCard=${encodeURIComponent(request.requester_id)}`}
                        label={isNonDonor ? 'Review valid ID' : 'Review donor card'}
                        showLoaderInSlot={false}
                        className="text-xs font-medium text-secondary hover:underline"
                      >
                        {isNonDonor ? 'Review ID' : 'Review card'}
                      </NavLink>
                    </div>
                  </div>
                  <div className="col-span-2 min-w-0">
                    <p className="text-muted">Hospital</p>
                    <p className="truncate font-medium text-foreground">
                      {request.hospital}
                    </p>
                  </div>
                </div>

                <form action={updateBloodRequestStatus} className="flex items-center gap-2">
                  <input type="hidden" name="request_id" value={request.id} />
                  <div className="flex-1">
                    <Select
                      name="status"
                      compact
                      defaultValue={request.status ?? 'pending'}
                      aria-label={`Status for ${request.patient_name}`}
                    >
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                      <option value="fulfilled">Fulfilled</option>
                    </Select>
                  </div>
                  <SubmitButton size="sm" pendingText="Saving...">
                    Save
                  </SubmitButton>
                </form>
              </Card>
              )
            })}
          </div>

          {/* Desktop table */}
          <DataTable caption="Blood requests review queue" className="hidden md:block">
            <DataTableHead>
              <tr>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Requester</th>
                <th className="px-4 py-3.5">Verification</th>
                <th className="px-4 py-3.5">Blood type</th>
                <th className="px-4 py-3.5 text-right">Units</th>
                <th className="px-4 py-3.5">Urgency</th>
                <th className="px-4 py-3.5">Hospital</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Review</th>
              </tr>
            </DataTableHead>
            <DataTableBody>
              {requests.map((request) => {
                const requesterRole = profileById.get(request.requester_id)?.role
                const isNonDonor = requesterRole === 'non_donor'
                const verification = verificationByRequester.get(request.requester_id)
                const verStatus = verification?.status ?? 'unverified'
                const flaggedLapsed =
                  verStatus === 'expired' ||
                  verStatus === 'unverified' ||
                  verStatus === 'rejected'

                return (
                <tr
                  key={request.id}
                  className="transition-colors hover:bg-background/60"
                >
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-foreground">{request.patient_name}</p>
                    <p className="text-xs text-muted">{request.barangay}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-medium text-foreground">{request.requester_name}</p>
                      <Badge variant={isNonDonor ? 'secondary' : 'neutral'}>
                        {isNonDonor ? 'Non-donor' : 'Donor'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted">{request.requester_email}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge status={verStatus} />
                      {flaggedLapsed && (
                        <Badge variant="urgent">Lapsed</Badge>
                      )}
                      <NavLink
                        href={`/admin/donors?reviewCard=${encodeURIComponent(request.requester_id)}`}
                        label={isNonDonor ? 'Review valid ID' : 'Review donor card'}
                        showLoaderInSlot={false}
                        className="text-[11px] font-medium text-secondary hover:underline"
                      >
                        {isNonDonor ? 'Review ID' : 'Review card'}
                      </NavLink>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant="rejected">{request.blood_type}</Badge>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold tabular-nums text-foreground">
                    {request.units_needed}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={request.urgency} />
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium text-foreground">
                    {request.hospital}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={request.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <form
                      action={updateBloodRequestStatus}
                      className="flex items-center gap-2"
                    >
                      <input type="hidden" name="request_id" value={request.id} />
                      <Select
                        name="status"
                        compact
                        defaultValue={request.status ?? 'pending'}
                        className="w-32"
                        aria-label={`Status for ${request.patient_name}`}
                      >
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                        <option value="fulfilled">Fulfilled</option>
                      </Select>
                      <SubmitButton size="sm" pendingText="Saving...">
                        Save
                      </SubmitButton>
                    </form>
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
