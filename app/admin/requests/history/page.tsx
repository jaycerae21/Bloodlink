import { AlertCircle, ArrowLeft, CheckCircle2, History } from 'lucide-react'
import Link from 'next/link'
import { getRequestUrgencyLabel } from '@/app/request-urgency'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { createClient } from '@/utils/supabase/server'

const statusLabels = {
  approved: 'Approved',
  rejected: 'Rejected',
  fulfilled: 'Fulfilled',
} as const

function statusBadgeVariant(status: string): BadgeVariant {
  if (status === 'approved') return 'approved'
  if (status === 'rejected') return 'rejected'
  if (status === 'fulfilled') return 'fulfilled'
  return 'pending'
}

export default async function RequestHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string }>
}) {
  const params = await searchParams
  const supabase = await createClient()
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
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SectionLabel>Decision history</SectionLabel>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
            Approved, rejected, and fulfilled requests
          </h1>
        </div>
        <Link
          href="/admin/requests"
          className={buttonStyles({ variant: 'outline', size: 'sm' })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to queue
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

      {/* Bento summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        {summary.map((item, idx) => (
          <Card
            key={item.status}
            interactive
            className="animate-fade-up"
            style={{ animationDelay: `${idx * 45}ms` }}
          >
            <div className="flex items-center justify-between gap-2">
              <SectionLabel tone="muted">{item.label}</SectionLabel>
              <Badge variant={statusBadgeVariant(item.status)}>{item.label}</Badge>
            </div>
            <p className="mt-3 font-mono text-4xl font-bold tabular-nums text-foreground">
              {item.count}
            </p>
          </Card>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Could not load request history: {error.message}</span>
        </div>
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
                  <div>
                    <p className="font-semibold text-foreground">{request.patient_name}</p>
                    <p className="text-xs text-muted">{request.barangay}</p>
                  </div>
                  <Badge variant={statusBadgeVariant(request.status)}>
                    {statusLabels[request.status as keyof typeof statusLabels]}
                  </Badge>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                  <span className="font-mono font-bold text-primary">
                    {request.blood_type} × {request.units_needed}
                  </span>
                  <Badge variant={request.urgency !== 'normal' ? 'urgent' : 'neutral'}>
                    {getRequestUrgencyLabel(request.urgency)}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>{request.requester_name}</span>
                  <span>
                    {request.updated_at ? new Date(request.updated_at).toLocaleString() : '—'}
                  </span>
                </div>
              </Card>
            ))}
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
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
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
                        <Badge variant={request.urgency !== 'normal' ? 'urgent' : 'neutral'}>
                          {getRequestUrgencyLabel(request.urgency)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={statusBadgeVariant(request.status)}>
                          {statusLabels[request.status as keyof typeof statusLabels]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-muted">
                        {request.updated_at
                          ? new Date(request.updated_at).toLocaleString()
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </section>
  )
}
