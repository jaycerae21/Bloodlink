import { ArrowLeft, History } from 'lucide-react'
import Link from 'next/link'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { DataTable, DataTableBody, DataTableHead } from '@/components/ui/DataTable'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { requireAdmin } from '@/lib/auth'

const statusLabels = {
  approved: 'Approved',
  rejected: 'Rejected',
  fulfilled: 'Fulfilled',
} as const

export default async function RequestHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string }>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const { data: requests, error } = await supabase
    .from('blood_requests')
    .select('*')
    .in('status', ['approved', 'rejected', 'fulfilled'])
    .order('updated_at', { ascending: false })

  const summary = Object.entries(statusLabels).map(([status, label]) => ({
    status,
    label,
    count: requests?.filter((request) => request.status === status).length ?? 0,
  }))

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Decision history"
        title="Approved, rejected, and fulfilled requests"
        actions={
          <Link
            href="/admin/requests"
            className={buttonStyles({ variant: 'outline', size: 'sm' })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to queue
          </Link>
        }
      />

      {params.error && <AlertBanner variant="error">{params.error}</AlertBanner>}
      {params.updated && (
        <AlertBanner variant="success">Request status updated.</AlertBanner>
      )}

      {/* Bento summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        {summary.map((item, idx) => (
          <StatCard
            key={item.status}
            label={item.label}
            value={item.count}
            badge={<StatusBadge status={item.status} />}
            style={{ animationDelay: `${idx * 45}ms` }}
          />
        ))}
      </div>

      {error ? (
        <AlertBanner variant="error">
          Could not load request history: {error.message}
        </AlertBanner>
      ) : !requests?.length ? (
        <EmptyState
          icon={<History className="h-5 w-5" aria-hidden="true" />}
          title="No reviewed requests yet"
          description="Approved, rejected, and fulfilled blood requests will appear in this audit log."
        />
      ) : (
        <>
          {/* Mobile stacked cards */}
          <div className="space-y-3 md:hidden">
            {requests.map((request) => (
              <Card key={request.id} padding="sm" className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {request.patient_name}
                    </p>
                    <p className="truncate text-xs text-muted">{request.barangay}</p>
                  </div>
                  <StatusBadge status={request.status} />
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                  <span className="font-mono font-bold text-primary">
                    {request.blood_type} × {request.units_needed}
                  </span>
                  <StatusBadge status={request.urgency} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span className="truncate">{request.requester_name}</span>
                  <span className="font-mono">
                    {request.updated_at ? new Date(request.updated_at).toLocaleString() : '—'}
                  </span>
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop table */}
          <DataTable caption="Reviewed blood requests history" className="hidden md:block">
            <DataTableHead>
              <tr>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Requester</th>
                <th className="px-4 py-3.5">Blood</th>
                <th className="px-4 py-3.5">Urgency</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Updated</th>
              </tr>
            </DataTableHead>
            <DataTableBody>
              {requests.map((request) => (
                <tr key={request.id} className="transition-colors hover:bg-background/60">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-foreground">{request.patient_name}</p>
                    <p className="text-xs text-muted">{request.barangay}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-foreground">{request.requester_name}</p>
                    <p className="text-xs text-muted">{request.requester_email}</p>
                  </td>
                  <td className="px-4 py-3.5 font-mono font-semibold text-primary tabular-nums">
                    {request.blood_type} × {request.units_needed}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={request.urgency} />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={request.status} />
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-muted">
                    {request.updated_at
                      ? new Date(request.updated_at).toLocaleString()
                      : '—'}
                  </td>
                </tr>
              ))}
            </DataTableBody>
          </DataTable>
        </>
      )}
    </section>
  )
}
