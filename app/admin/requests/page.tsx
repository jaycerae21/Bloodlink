import { AlertCircle, CheckCircle2, ClipboardList, History } from 'lucide-react'
import Link from 'next/link'
import { updateBloodRequestStatus } from '@/app/auth/actions'
import { getRequestUrgencyLabel } from '@/app/request-urgency'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { cn } from '@/lib/cn'
import { createClient } from '@/utils/supabase/server'

const statusOptions = ['all', 'pending', 'approved', 'rejected', 'fulfilled'] as const

function statusBadgeVariant(status: string): BadgeVariant {
  if (status === 'approved') return 'approved'
  if (status === 'rejected') return 'rejected'
  if (status === 'fulfilled') return 'fulfilled'
  return 'pending'
}

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string; status?: string }>
}) {
  const params = await searchParams
  const selectedStatus = statusOptions.includes(
    (params.status ?? 'all') as (typeof statusOptions)[number],
  )
    ? (params.status ?? 'all')
    : 'all'

  const supabase = await createClient()
  const baseQuery = supabase
    .from('blood_requests')
    .select('*')
    .order('created_at', { ascending: false })
  const { data: requests, error } =
    selectedStatus === 'all'
      ? await baseQuery
      : await baseQuery.eq('status', selectedStatus)

  const tabs = [
    { value: 'all', label: 'All requests' },
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'fulfilled', label: 'Fulfilled' },
  ]

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SectionLabel>Review queue</SectionLabel>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
            Blood requests
          </h1>
          <p className="mt-1 text-sm text-muted">
            Approve, reject, or mark requests as fulfilled. Status updates automatically notify the requester via SMS.
          </p>
        </div>
        <Link
          href="/admin/requests/history"
          className={buttonStyles({ variant: 'outline', size: 'sm' })}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          View decisions
        </Link>
      </div>

      {params.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{params.error}</span>
        </div>
      )}
      {params.updated && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#00B4B7] bg-success/20 px-4 py-3 text-sm font-medium text-[#062E2F]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Request status updated.</span>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const isActive = selectedStatus === tab.value
          const href =
            tab.value === 'all'
              ? '/admin/requests'
              : `/admin/requests?status=${tab.value}`

          return (
            <Link
              key={tab.value}
              href={href}
              className={cn(
                'rounded-lg border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] transition-colors',
                isActive
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-muted',
              )}
            >
              {tab.label}
            </Link>
          )
        })}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Could not load requests: {error.message}</span>
        </div>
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
              const isUrgent = request.urgency !== 'normal'
              return (
                <Card key={request.id} padding="sm" className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground">{request.patient_name}</p>
                      <p className="text-xs text-muted">{request.barangay}</p>
                    </div>
                    <Badge variant={statusBadgeVariant(request.status)}>
                      {request.status}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-y border-border py-2.5 text-xs">
                    <div>
                      <p className="text-muted">Requester</p>
                      <p className="font-medium text-foreground">{request.requester_name}</p>
                      <p className="truncate text-muted">{request.requester_email}</p>
                    </div>
                    <div>
                      <p className="text-muted">Blood & Urgency</p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="font-mono font-bold text-primary">
                          {request.blood_type} × {request.units_needed}
                        </span>
                        <Badge variant={isUrgent ? 'urgent' : 'neutral'}>
                          {getRequestUrgencyLabel(request.urgency)}
                        </Badge>
                      </div>
                    </div>
                    <div className="col-span-2">
                      <p className="text-muted">Hospital</p>
                      <p className="font-medium text-foreground">{request.hospital}</p>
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
          <Card padding="none" className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  <tr>
                    <th className="px-4 py-3.5">Patient</th>
                    <th className="px-4 py-3.5">Requester</th>
                    <th className="px-4 py-3.5">Blood</th>
                    <th className="px-4 py-3.5">Urgency</th>
                    <th className="px-4 py-3.5">Hospital</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {requests.map((request) => {
                    const isUrgent = request.urgency !== 'normal'
                    return (
                      <tr
                        key={request.id}
                        className="transition-colors hover:bg-background/60"
                      >
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-foreground">
                            {request.patient_name}
                          </p>
                          <p className="text-xs text-muted">{request.barangay}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-foreground">
                            {request.requester_name}
                          </p>
                          <p className="text-xs text-muted">{request.requester_email}</p>
                        </td>
                        <td className="px-4 py-3.5 font-mono font-semibold text-primary tabular-nums">
                          {request.blood_type} × {request.units_needed}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={isUrgent ? 'urgent' : 'neutral'}>
                            {getRequestUrgencyLabel(request.urgency)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-foreground">
                          {request.hospital}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={statusBadgeVariant(request.status)}>
                            {request.status}
                          </Badge>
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
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </section>
  )
}
