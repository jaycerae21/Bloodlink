import {
  Activity,
  ArrowUpRight,
  ClipboardList,
  MapPin,
  MessageSquare,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { createClient } from '@/utils/supabase/server'

export default async function AdminPage() {
  const supabase = await createClient()
  const [{ data: requests }, { data: donors }] = await Promise.all([
    supabase.from('blood_requests').select('status, urgency, blood_type, units_needed'),
    supabase.from('profiles').select('id, verification_status, donor_status').eq('role', 'donor'),
  ])

  const totalRequests = requests?.length ?? 0
  const pendingRequests = requests?.filter((request) => request.status === 'pending') ?? []
  const urgentPendingCount = pendingRequests.filter((request) => request.urgency !== 'normal').length
  const approvedRequestsCount = requests?.filter((request) => request.status === 'approved').length ?? 0
  const fulfilledRequestsCount = requests?.filter((request) => request.status === 'fulfilled').length ?? 0
  const approvedDonors =
    donors?.filter((donor) => (donor.verification_status ?? 'pending') === 'approved').length ?? 0
  const activeDonors =
    donors?.filter((donor) => (donor.donor_status ?? 'active') === 'active').length ?? 0
  const totalDonors = donors?.length ?? 0

  const metrics = [
    {
      label: 'Total requests',
      value: totalRequests,
      sub: `${fulfilledRequestsCount} fulfilled · ${approvedRequestsCount} approved`,
      accent: 'text-foreground',
    },
    {
      label: 'Pending review',
      value: pendingRequests.length,
      sub: 'Awaiting admin decision',
      accent: 'text-primary',
    },
    {
      label: 'Urgent pending',
      value: urgentPendingCount,
      sub: urgentPendingCount > 0 ? 'Requires immediate attention' : 'No urgent backlog',
      accent: urgentPendingCount > 0 ? 'text-critical' : 'text-foreground',
      urgent: urgentPendingCount > 0,
    },
    {
      label: 'Approved donors',
      value: approvedDonors,
      sub: `of ${totalDonors} registered`,
      accent: 'text-secondary',
    },
    {
      label: 'Active donors',
      value: activeDonors,
      sub: 'Available for coordination',
      accent: 'text-foreground',
    },
  ]

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SectionLabel>Admin overview</SectionLabel>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
            Operations dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">
            Monitor incoming blood requests, donor readiness, and community coverage across Manolo Fortich.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/requests" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
            Review queue
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Bento Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        {metrics.map((metric, idx) => (
          <Card
            key={metric.label}
            interactive
            className={`animate-fade-up ${
              idx < 2 ? 'lg:col-span-3' : 'lg:col-span-2'
            } ${metric.urgent ? 'border-critical/40 bg-critical/[0.03]' : ''}`}
            style={{ animationDelay: `${idx * 45}ms` }}
          >
            <div className="flex items-center justify-between gap-2">
              <SectionLabel tone={metric.urgent ? 'critical' : 'muted'}>
                {metric.label}
              </SectionLabel>
              {metric.urgent && <Badge variant="urgent">Priority</Badge>}
            </div>
            <p
              className={`mt-3 font-mono text-4xl font-bold tracking-tight tabular-nums ${metric.accent}`}
            >
              {metric.value}
            </p>
            <p className="mt-2 text-xs text-muted">{metric.sub}</p>
          </Card>
        ))}

        {/* Recent Requests Summary Card (2x1 Bento) */}
        <Card
          className="animate-fade-up sm:col-span-2 lg:col-span-6"
          style={{ animationDelay: '230ms' }}
        >
          <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <SectionLabel>Recent requests</SectionLabel>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
                Queue snapshot by blood type
              </h2>
            </div>
            <ClipboardList className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>

          {requests && requests.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              {requests.slice(0, 4).map((req, index) => (
                <div
                  key={`${req.blood_type}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-bold text-primary">
                      {req.blood_type}
                    </span>
                    <span className="text-xs text-muted">
                      {req.units_needed} unit{req.units_needed === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {req.urgency !== 'normal' && <Badge variant="urgent">Urgent</Badge>}
                    <Badge
                      variant={
                        req.status === 'approved'
                          ? 'approved'
                          : req.status === 'rejected'
                            ? 'rejected'
                            : req.status === 'fulfilled'
                              ? 'fulfilled'
                              : 'pending'
                      }
                    >
                      {req.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">No blood requests recorded yet.</p>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
            <Link
              href="/admin/requests"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Open blood requests queue
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/admin/requests/history"
              className="text-xs font-medium text-secondary hover:underline"
            >
              Decision history
            </Link>
          </div>
        </Card>

        {/* Donor Coverage Preview Card */}
        <Card
          interactive
          className="animate-fade-up lg:col-span-3"
          style={{ animationDelay: '275ms' }}
        >
          <div className="flex items-center justify-between gap-2">
            <SectionLabel tone="secondary">Coverage map</SectionLabel>
            <MapPin className="h-4 w-4 text-secondary" aria-hidden="true" />
          </div>
          <h2 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
            22 Barangays
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Inspect active donor distribution across Manolo Fortich barangays and locate low-coverage areas.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <Badge variant="available">{activeDonors} active</Badge>
            <Badge variant="neutral">{approvedDonors} verified</Badge>
          </div>
          <div className="mt-5 border-t border-border pt-4">
            <Link
              href="/admin/map"
              className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'w-full' })}
            >
              Open coverage map
            </Link>
          </div>
        </Card>

        {/* SMS Shortcut Card */}
        <Card
          interactive
          className="animate-fade-up border-primary/20 bg-primary/[0.03] lg:col-span-3"
          style={{ animationDelay: '320ms' }}
        >
          <div className="flex items-center justify-between gap-2">
            <SectionLabel>Quick action</SectionLabel>
            <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <h2 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
            Contact donors via SMS
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Reach consented donors directly via Twilio for urgent donation drives or specific blood type matching.
          </p>
          <div className="mt-5 flex flex-col gap-2 border-t border-border pt-4">
            <Link
              href="/admin/sms"
              className={buttonStyles({ variant: 'primary', size: 'sm', className: 'w-full' })}
            >
              Compose SMS
            </Link>
            <Link
              href="/admin/donors"
              className={buttonStyles({ variant: 'outline', size: 'sm', className: 'w-full' })}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Donor directory
            </Link>
          </div>
        </Card>
      </div>

      {/* System Activity Footer Strip */}
      <Card className="animate-fade-up" style={{ animationDelay: '360ms' }} padding="sm">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-2 font-medium text-foreground">
            <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
            Admin quick links
          </span>
          <div className="flex flex-wrap gap-4 font-medium text-secondary">
            <Link href="/admin/requests" className="hover:underline">
              Review blood requests
            </Link>
            <Link href="/admin/donors" className="hover:underline">
              View signed-up donors
            </Link>
            <Link href="/admin/sms" className="hover:underline">
              Send SMS
            </Link>
            <Link href="/admin/map" className="hover:underline">
              Barangay map
            </Link>
          </div>
        </div>
      </Card>
    </section>
  )
}
