import { MessageSquare } from 'lucide-react'
import SmsComposer, { type SmsRecipientDonor } from '@/app/admin/(protected)/sms/SmsComposer'
import SmsHealthCheckCard from '@/app/admin/(protected)/sms/SmsHealthCheckCard'
import { refreshSmsDeliveryStatus } from '@/app/auth/actions'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { RouteToast, type RouteToastItem } from '@/components/ui/Toast'
import { requireAdmin } from '@/lib/auth'
import {
  CONSENT_POLICY_VERSION,
  SMS_ADMIN_RATE_LIMIT_PER_HOUR,
  SMS_MAX_RECIPIENTS_PER_SEND,
} from '@/lib/constants'
import { formatManilaTime } from '@/lib/date'
import { getDonorVerification, type DonorCardDbStatus } from '@/lib/donor-cards'
import { normalizeSmsPhoneNumber } from '@/lib/phone'
import {
  fetchRecentSmsLogs,
  getSmsProviderMetadata,
  validateSmsProviderEnv,
} from '@/lib/sms'

export default async function AdminSmsPage({
  searchParams,
}: {
  searchParams: Promise<{ donor?: string; error?: string; sent?: string }>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams
  const envStatus = validateSmsProviderEnv()
  const providerMeta = getSmsProviderMetadata(envStatus.providerId)

  const [{ data: donors, error }, { data: cardRows }, { data: consentRows }, recentLogs] =
    await Promise.all([
      supabase
        .from('profiles')
        .select(
          'id, full_name, contact_number, barangay, blood_type, consent, sms_opt_out, verification_status, verification_grace_until',
        )
        .eq('role', 'donor')
        .order('full_name'),
      supabase
        .from('donor_card_status_summary')
        .select('donor_id, status, expires_on, verified_until'),
      supabase
        .from('consent_records')
        .select('user_id')
        .eq('policy_version', CONSENT_POLICY_VERSION),
      fetchRecentSmsLogs(supabase, { limit: 10 }),
    ])

  const cardByDonor = new Map(
    (cardRows ?? []).map((row) => [row.donor_id as string, row]),
  )
  const consentedSet = new Set((consentRows ?? []).map((row) => row.user_id as string))

  const allDonors: SmsRecipientDonor[] = (donors ?? []).map((donor) => {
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

    const hasValidNumber = Boolean(
      donor.contact_number?.trim() && normalizeSmsPhoneNumber(donor.contact_number),
    )
    const hasConsent = Boolean(donor.consent && consentedSet.has(donor.id))

    let ineligibleReason: SmsRecipientDonor['ineligibleReason'] = null
    if (!hasConsent) {
      ineligibleReason = 'no_consent'
    } else if (donor.sms_opt_out) {
      ineligibleReason = 'opted_out'
    } else if (!hasValidNumber) {
      ineligibleReason = 'no_number'
    } else if (verification.status === 'expired') {
      ineligibleReason = 'expired'
    } else if (!verification.isVerified) {
      ineligibleReason = 'not_verified'
    }

    return {
      id: donor.id,
      full_name: donor.full_name ?? null,
      contact_number: donor.contact_number ?? null,
      barangay: donor.barangay ?? null,
      blood_type: donor.blood_type ?? null,
      eligible: ineligibleReason === null,
      ineligibleReason,
    }
  })

  const eligibleCount = allDonors.filter((d) => d.eligible).length
  const optedOutCount = allDonors.filter((d) => d.ineligibleReason === 'opted_out').length
  const excludedCount = allDonors.length - eligibleCount

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Communication"
        title="Send SMS to verified donors"
        description={`Select up to ${SMS_MAX_RECIPIENTS_PER_SEND} consented, verified, non-expired donors who have not opted out. Opt-out wording is appended automatically, and admins are limited to ${SMS_ADMIN_RATE_LIMIT_PER_HOUR} SMS per hour.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">{providerMeta.label}</Badge>
            <Badge variant="available">{eligibleCount} verified eligible</Badge>
            {excludedCount > 0 && (
              <Badge variant="neutral">{excludedCount} excluded (ineligible)</Badge>
            )}
            {optedOutCount > 0 && (
              <Badge variant="neutral">{optedOutCount} opted out</Badge>
            )}
          </div>
        }
      />

      <RouteToast
        items={[
          ...(params.error
            ? [
                {
                  id: `sms-err:${params.error}`,
                  variant: 'error' as const,
                  title: 'SMS dispatch failed',
                  message: params.error,
                },
              ]
            : []),
          ...(params.sent
            ? [
                {
                  id: `sms-sent:${params.sent}`,
                  variant: 'success' as const,
                  title: 'SMS dispatched',
                  message: params.sent,
                },
              ]
            : []),
        ] satisfies RouteToastItem[]}
      />

      <SmsHealthCheckCard
        providerId={providerMeta.id}
        providerLabel={providerMeta.label}
        modeLabel={providerMeta.modeLabel}
        envConfigured={envStatus.ok}
        envMessage={envStatus.message}
        supportsDeviceStatus={providerMeta.supportsDeviceStatus}
        supportsDeliveryWebhook={providerMeta.supportsDeliveryWebhook}
        webhookConfigured={Boolean(process.env.UNISMS_WEBHOOK_SECRET?.trim())}
      />

      {error ? (
        <AlertBanner variant="error">
          Could not load donors: {error.message}
        </AlertBanner>
      ) : allDonors.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <SmsComposer
              donors={allDonors}
              selectedDonorId={params.donor}
              providerLabel={providerMeta.label}
            />
          </div>
          <div className="space-y-6 lg:col-span-4">
            <Card padding="lg">
              <SectionLabel tone="secondary">Recent SMS audit log</SectionLabel>
              <p className="mt-1 text-xs text-muted">
                Logs record metadata only (message bodies and full numbers are never stored).
              </p>
              {recentLogs.length > 0 ? (
                <ul className="mt-4 divide-y divide-border text-xs">
                  {recentLogs.map((log) => (
                    <li key={log.id} className="space-y-1 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">
                          {log.sms_type}
                          {log.provider ? (
                            <span className="ml-1.5 font-mono text-[10px] uppercase text-muted">
                              ({log.provider})
                            </span>
                          ) : null}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-muted">
                            {formatManilaTime(log.created_at)}
                          </span>
                          <StatusBadge status={log.delivery_status ?? log.status} />
                        </div>
                      </div>
                      {log.error_category && (
                        <p className="font-mono text-[11px] text-primary">
                          Reason: {log.error_category.replaceAll('_', ' ')}
                        </p>
                      )}
                      {log.provider === 'unisms' &&
                        log.provider_message_id &&
                        (log.delivery_status === 'queued' || log.delivery_status === 'unconfirmed') && (
                          <form action={refreshSmsDeliveryStatus} className="pt-1">
                            <input type="hidden" name="log_id" value={log.id} />
                            <SubmitButton
                              variant="ghost"
                              size="sm"
                              pendingText="Checking..."
                              className="h-7 px-2 text-[11px]"
                            >
                              Refresh status
                            </SubmitButton>
                          </form>
                        )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-xs text-muted">No SMS logs yet.</p>
              )}
            </Card>

            <Card padding="lg" className="space-y-3">
              <SectionLabel>SMS gateway setup steps</SectionLabel>
              <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-muted">
                <li>
                  <strong className="text-foreground">UniSMS (Primary — Philippine REST API):</strong>{' '}
                  Create an account at <span className="font-mono text-foreground">unismsapi.com</span> for{' '}
                  <span className="font-medium text-foreground">Manolo Fortich BloodLink / MHO</span>, generate a Secret Key (<code className="font-mono text-foreground">sk_...</code>) under API Keys, top up credits, and set <code className="font-mono text-foreground">SMS_PROVIDER=unisms</code> and <code className="font-mono text-foreground">UNISMS_API_KEY</code>.
                </li>
                <li>
                  <strong className="text-foreground">Sender ID (Optional):</strong>{' '}
                  Set <code className="font-mono text-foreground">UNISMS_SENDER_NAME</code> to your registered Sender ID (required for Smart, TNT, and Sun). If omitted, UniSMS uses its default testing Sender ID (<code className="font-mono text-foreground">Unisoft</code>, Globe &amp; DITO only).
                </li>
                <li>
                  <strong className="text-foreground">Delivery receipts webhook (Optional):</strong>{' '}
                  Point UniSMS webhooks to <code className="font-mono text-foreground">/api/webhooks/sms/unisms</code> with <code className="font-mono text-foreground">UNISMS_WEBHOOK_SECRET</code>, or use <em>Refresh status</em> on recent UniSMS logs.
                </li>
                <li>
                  <strong className="text-foreground">Semaphore Fallback (Optional):</strong>{' '}
                  Set <code className="font-mono text-foreground">SMS_PROVIDER=semaphore</code> and <code className="font-mono text-foreground">SEMAPHORE_API_KEY</code> if switching gateways.
                </li>
              </ol>
            </Card>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />}
          title="No donors registered yet"
          description="Registered donors will appear here once they complete onboarding."
        />
      )}
    </section>
  )
}
