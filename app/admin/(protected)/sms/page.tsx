import { MessageSquare } from 'lucide-react'
import SmsComposer from '@/app/admin/(protected)/sms/SmsComposer'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { requireAdmin } from '@/lib/auth'
import { SMS_ADMIN_RATE_LIMIT_PER_HOUR, SMS_MAX_RECIPIENTS_PER_SEND } from '@/lib/constants'
import { formatManilaTime } from '@/lib/date'
import { getDonorVerification, type DonorCardDbStatus } from '@/lib/donor-cards'

export default async function AdminSmsPage({
  searchParams,
}: {
  searchParams: Promise<{ donor?: string; error?: string; sent?: string }>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams

  const [{ data: donors, error }, { data: cardRows }, { data: recentLogs }] =
    await Promise.all([
      supabase
        .from('profiles')
        .select(
          'id, full_name, contact_number, barangay, blood_type, sms_opt_out, verification_status, verification_grace_until',
        )
        .eq('role', 'donor')
        .eq('consent', true)
        .not('contact_number', 'is', null)
        .order('full_name'),
      supabase
        .from('donor_card_status_summary')
        .select('donor_id, status, expires_on, verified_until'),
      supabase
        .from('sms_logs')
        .select('id, sms_type, status, created_at')
        .order('created_at', { ascending: false })
        .limit(8),
    ])

  const cardByDonor = new Map(
    (cardRows ?? []).map((row) => [row.donor_id as string, row]),
  )

  const allWithNumbers = (donors ?? []).filter((donor) => donor.contact_number?.trim())
  const activeSmsCandidates = allWithNumbers.filter((donor) => !donor.sms_opt_out)
  const optedOutCount = allWithNumbers.length - activeSmsCandidates.length

  const smsDonors = activeSmsCandidates.filter((donor) => {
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
    return verification.isVerified
  })
  const unverifiedExcludedCount = activeSmsCandidates.length - smsDonors.length

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Communication"
        title="Send SMS to verified donors"
        description={`Select up to ${SMS_MAX_RECIPIENTS_PER_SEND} consented, verified, non-expired donors who have not opted out. Opt-out wording is appended automatically, and admins are limited to ${SMS_ADMIN_RATE_LIMIT_PER_HOUR} SMS per hour.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="available">{smsDonors.length} verified eligible</Badge>
            {unverifiedExcludedCount > 0 && (
              <Badge variant="neutral">
                {unverifiedExcludedCount} unverified/expired excluded
              </Badge>
            )}
            {optedOutCount > 0 && (
              <Badge variant="neutral">{optedOutCount} opted out</Badge>
            )}
          </div>
        }
      />

      {params.error && <AlertBanner variant="error">{params.error}</AlertBanner>}
      {params.sent && <AlertBanner variant="success">{params.sent}</AlertBanner>}

      {error ? (
        <AlertBanner variant="error">
          Could not load donors: {error.message}
        </AlertBanner>
      ) : smsDonors.length ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <SmsComposer donors={smsDonors} selectedDonorId={params.donor} />
          </div>
          <div className="lg:col-span-4">
            <Card padding="lg">
              <SectionLabel tone="secondary">Recent SMS audit log</SectionLabel>
              <p className="mt-1 text-xs text-muted">
                Logs record metadata only (message bodies and full numbers are never stored).
              </p>
              {recentLogs && recentLogs.length > 0 ? (
                <ul className="mt-4 divide-y divide-border text-xs">
                  {recentLogs.map((log) => (
                    <li key={log.id} className="flex items-center justify-between gap-2 py-2.5">
                      <span className="font-medium text-foreground">{log.sms_type}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-muted">
                          {formatManilaTime(log.created_at)}
                        </span>
                        <StatusBadge status={log.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-xs text-muted">No SMS logs yet.</p>
              )}
            </Card>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />}
          title="No verified consented donors available for SMS"
          description="Only consented donors with an approved, non-expired donor card and a saved mobile number can receive SMS outreach."
        />
      )}
    </section>
  )
}
