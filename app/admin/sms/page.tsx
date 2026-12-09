import { AlertCircle, CheckCircle2, MessageSquare } from 'lucide-react'
import SmsComposer from '@/app/admin/sms/SmsComposer'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { requireAdmin } from '@/lib/auth'
import { SMS_ADMIN_RATE_LIMIT_PER_HOUR, SMS_MAX_RECIPIENTS_PER_SEND } from '@/lib/constants'

export default async function AdminSmsPage({
  searchParams,
}: {
  searchParams: Promise<{ donor?: string; error?: string; sent?: string }>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams

  const [{ data: donors, error }, { data: recentLogs }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, contact_number, barangay, blood_type, sms_opt_out')
      .eq('role', 'donor')
      .eq('consent', true)
      .not('contact_number', 'is', null)
      .order('full_name'),
    supabase
      .from('sms_logs')
      .select('id, sms_type, status, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
  ])

  const allWithNumbers = (donors ?? []).filter((donor) => donor.contact_number?.trim())
  const smsDonors = allWithNumbers.filter((donor) => !donor.sms_opt_out)
  const optedOutCount = allWithNumbers.length - smsDonors.length

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SectionLabel>Communication</SectionLabel>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
            Send SMS to donors
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Select up to {SMS_MAX_RECIPIENTS_PER_SEND} consented donors who have not opted out. Opt-out instructions are appended automatically, and admins are limited to {SMS_ADMIN_RATE_LIMIT_PER_HOUR} SMS per hour.
          </p>
        </div>
        {optedOutCount > 0 && (
          <Badge variant="neutral">{optedOutCount} opted out (excluded)</Badge>
        )}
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
      {params.sent && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#00B4B7] bg-success/20 px-4 py-3 text-sm font-medium text-[#062E2F]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{params.sent}</span>
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Could not load donors: {error.message}</span>
        </div>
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
                          {new Date(log.created_at).toLocaleTimeString()}
                        </span>
                        <Badge
                          variant={
                            log.status === 'sent'
                              ? 'available'
                              : log.status === 'failed'
                                ? 'rejected'
                                : 'neutral'
                          }
                        >
                          {log.status}
                        </Badge>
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
          title="No consented donors available for SMS"
          description="No consented donors with a saved phone number (and active SMS opt-in) are available yet."
        />
      )}
    </section>
  )
}
