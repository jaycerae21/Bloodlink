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
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { StatCard } from '@/components/ui/StatCard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { requireAdmin } from '@/lib/auth'
import { getDonorVerification, type DonorCardDbStatus } from '@/lib/donor-cards'

export default async function AdminPage() {
  const { supabase } = await requireAdmin()
  const [{ data: requests }, { data: donors }, { data: cardRows }] =
    await Promise.all([
      supabase.from('blood_requests').select('status, urgency, blood_type, units_needed'),
      supabase
        .from('profiles')
        .select('id, verification_status, verification_grace_until, donor_status')
        .eq('role', 'donor'),
      supabase
        .from('donor_card_status_summary')
        .select('donor_id, status, expires_on, verified_until'),
    ])

  const cardByDonor = new Map(
    (cardRows ?? []).map((row) => [row.donor_id as string, row]),
  )

  const verifiedList = (donors ?? []).map((donor) => {
    const cardRow = cardByDonor.get(donor.id)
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
    return { donor, verification }
  })

  const totalRequests = requests?.length ?? 0
  const pendingRequests = requests?.filter((request) => request.status === 'pending') ?? []
  const urgentPendingCount = pendingRequests.filter((request) => request.urgency !== 'normal').length
  const approvedRequestsCount = requests?.filter((request) => request.status === 'approved').length ?? 0
  const fulfilledRequestsCount = requests?.filter((request) => request.status === 'fulfilled').length ?? 0
  const approvedDonors = verifiedList.filter((item) => item.verification.isVerified).length
  const pendingVerifications = verifiedList.filter(
    (item) => item.verification.status === 'pending',
  ).length
  const activeDonors = verifiedList.filter(
    (item) =>
      (item.donor.donor_status ?? 'active') === 'active' &&
      item.verification.isVerified,
  ).length
  const totalDonors = donors?.length ?? 0

  const metrics = [
    {
      label: 'Total requests',
      value: totalRequests,
      sub: `${fulfilledRequestsCount} fulfilled · ${approvedRequestsCount} approved`,
      tone: 'default' as const,
      span: 'lg:col-span-3',
    },
    {
      label: 'Pending review',
      value: pendingRequests.length,
      sub: 'Awaiting admin decision',
      tone: 'primary' as const,
      span: 'lg:col-span-3',
    },
    {
      label: 'Urgent pending',
      value: urgentPendingCount,
      sub: urgentPendingCount > 0 ? 'Requires immediate attention' : 'No urgent backlog',
      tone: urgentPendingCount > 0 ? ('critical' as const) : ('default' as const),
      urgent: urgentPendingCount > 0,
      span: 'lg:col-span-2',
    },
    {
      label: 'Verified donors',
      value: approvedDonors,
      sub:
        pendingVerifications > 0
          ? `${pendingVerifications} awaiting card review`
          : `of ${totalDonors} registered`,
      tone: 'secondary' as const,
      span: 'lg:col-span-2',
    },
    {
      label: 'Active verified',
      value: activeDonors,
      sub: 'Verified & available',
      tone: 'default' as const,
      span: 'sm:col-span-2 lg:col-span-2',
    },
  ]

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Admin overview"
        title="Operations dashboard"
        description="Monitor incoming blood requests, donor readiness, and community coverage across Manolo Fortich."
        actions={
          <Link href="/admin/requests" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
            Review queue
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      {/* Bento Metrics Grid: 1 col phone -> 2 col small tablet -> 12 col desktop */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        {metrics.map((metric, idx) => (
          <StatCard
            key={metric.label}
            label={metric.label}
            value={metric.value}
            subtext={metric.sub}
            tone={metric.tone}
            badge={metric.urgent ? <StatusBadge status="urgent" /> : undefined}
            className={metric.span}
            style={{ animationDelay: `${idx * 45}ms` }}
          />
        ))}

        {/* Recent Requests Summary Card */}
        <Card
          className="animate-fade-up sm:col-span-2 lg:col-span-6"
          style={{ animationDelay: '230ms' }}
        >
          <CardHeader>
            <div>
              <SectionLabel>Recent requests</SectionLabel>
              <CardTitle className="mt-1">Queue snapshot by blood type</CardTitle>
            </div>
            <ClipboardList className="h-5 w-5 text-primary" aria-hidden="true" />
          </CardHeader>

          {requests && requests.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              {requests.slice(0, 4).map((req, index) => (
                <div
                  key={`${req.blood_type}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <Badge variant="rejected">{req.blood_type}</Badge>
                    <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                      {req.units_needed} unit{req.units_needed === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {req.urgency !== 'normal' && <StatusBadge status={req.urgency} />}
                    <StatusBadge status={req.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">No blood requests recorded yet.</p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <Link
              href="/admin/requests"
              className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-primary hover:underline sm:min-h-0"
            >
              Open blood requests queue
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/admin/reports"
              className="inline-flex min-h-[44px] items-center text-xs font-medium text-secondary hover:underline sm:min-h-0"
            >
              View reports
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
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StatusBadge status="active" label={`${activeDonors} active`} />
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
            Reach consented, verified donors directly via SMS for urgent donation drives or specific blood type matching.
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
