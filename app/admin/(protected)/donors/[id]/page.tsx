import { ArrowLeft, CreditCard, MessageSquare, ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { updateDonorStatus } from '@/app/auth/actions'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { requireAdmin } from '@/lib/auth'
import { formatBloodTypeLabel } from '@/lib/constants'
import { formatManilaDate } from '@/lib/date'
import { getDonorVerification } from '@/lib/donor-cards'
import { fetchRecentSmsLogs } from '@/lib/sms'

export default async function AdminDonorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { supabase } = await requireAdmin()
  const { id } = await params

  // Sensitive medical_condition_details is loaded ONLY on this explicit single-donor detail view.
  const [{ data: donor, error }, { data: activeCard }, smsHistory] =
    await Promise.all([
      supabase
        .from('profiles')
        .select(
          'id, full_name, email, contact_number, barangay, blood_type, availability, role, consent, sms_opt_out, verification_status, verification_grace_until, donor_status, previous_donation_count, medical_condition_status, medical_condition_details, created_at',
        )
        .eq('id', id)
        .in('role', ['donor', 'non_donor'])
        .maybeSingle(),
      supabase
        .from('donor_cards')
        .select('id, document_type, status, expires_on, verified_until, rejection_reason, card_number, issued_date, reviewed_at')
        .eq('donor_id', id)
        .is('superseded_at', null)
        .maybeSingle(),
      fetchRecentSmsLogs(supabase, { limit: 10, recipientDonorId: id }),
    ])

  if (error || !donor) {
    notFound()
  }

  const isNonDonor = donor.role === 'non_donor'
  const verification = getDonorVerification(donor, activeCard ?? null)

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow={isNonDonor ? 'Non-donor requester record' : 'Single donor record'}
        title={donor.full_name ?? (isNonDonor ? 'Unnamed requester' : 'Unnamed donor')}
        description={donor.email ?? undefined}
        actions={
          <>
            <Badge variant={isNonDonor ? 'secondary' : 'neutral'}>
              {isNonDonor ? 'Non-donor' : 'Donor'}
            </Badge>
            <Link href="/admin/donors" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to directory
            </Link>
            {!isNonDonor && donor.contact_number && !donor.sms_opt_out && verification.isVerified && (
              <Link
                href={`/admin/sms?donor=${encodeURIComponent(donor.id)}`}
                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Send SMS
              </Link>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-5 lg:col-span-7" padding="lg">
          <SectionLabel tone="secondary">
            {isNonDonor ? 'Requester profile' : 'Profile & medical disclosure'}
          </SectionLabel>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            {!isNonDonor && (
              <div>
                <dt className="text-xs text-muted">Blood type</dt>
                <dd className="mt-1 font-mono text-lg font-bold text-primary">
                  {formatBloodTypeLabel(donor.blood_type)}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-muted">Barangay</dt>
              <dd className="mt-1 font-semibold text-foreground">{donor.barangay ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Contact number</dt>
              <dd className="mt-1 font-mono text-foreground">{donor.contact_number ?? '—'}</dd>
            </div>
            {!isNonDonor && (
              <>
                <div>
                  <dt className="text-xs text-muted">Availability</dt>
                  <dd className="mt-1 font-semibold text-foreground">{donor.availability ?? 'Not set'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Previous donations</dt>
                  <dd className="mt-1 font-mono font-semibold text-foreground">
                    {donor.previous_donation_count ?? 0}
                  </dd>
                </div>
              </>
            )}
            <div>
              <dt className="text-xs text-muted">SMS preference</dt>
              <dd className="mt-1">
                <StatusBadge status={donor.sms_opt_out ? 'opted_out' : 'subscribed'} />
              </dd>
            </div>
          </dl>

          {!isNonDonor && (
            <div className="rounded-lg border border-border bg-background p-4">
              <div className="flex items-center gap-2 text-primary">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <p className="text-xs font-semibold uppercase tracking-[0.12em]">
                  Sensitive health disclosure (single-record view)
                </p>
              </div>
              <p className="mt-2 text-sm font-medium text-foreground">
                Condition disclosed: {donor.medical_condition_status ?? 'prefer_not_to_say'}
              </p>
              {donor.medical_condition_status === 'yes' && (
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted">
                  {donor.medical_condition_details || 'No additional note provided.'}
                </p>
              )}
            </div>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card className="space-y-4" padding="lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <SectionLabel>Verification workflow</SectionLabel>
                <p className="mt-1 text-xs text-muted">
                  {isNonDonor
                    ? 'Verification is managed via valid ID review so profile status and ID validity never disagree.'
                    : 'Verification is managed via donor card review so profile status and card validity never disagree.'}
                </p>
              </div>
              <StatusBadge status={verification.status} />
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-background p-3 text-xs">
              <div>
                <dt className="text-muted">{isNonDonor ? 'ID number' : 'Card number'}</dt>
                <dd className="mt-0.5 font-mono font-semibold text-foreground">
                  {activeCard?.card_number || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Valid until</dt>
                <dd className="mt-0.5 font-mono text-foreground">
                  {verification.effectiveExpiryYmd || '—'}
                </dd>
              </div>
            </dl>

            <Link
              href={`/admin/donors?reviewCard=${encodeURIComponent(donor.id)}`}
              className={buttonStyles({
                variant: verification.status === 'pending' ? 'primary' : 'outline',
                size: 'sm',
                className: 'w-full',
              })}
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>{isNonDonor ? 'Review valid ID' : 'Review donor card'}</span>
            </Link>
          </Card>

          {!isNonDonor && (
            <Card padding="lg">
              <SectionLabel>Donor availability status</SectionLabel>
              <form action={updateDonorStatus} className="mt-4 space-y-4">
                <input type="hidden" name="donor_id" value={donor.id} />
                <Select
                  name="donor_status"
                  label="Donor status"
                  defaultValue={donor.donor_status ?? 'active'}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="unavailable">Unavailable</option>
                  <option value="deferred">Deferred</option>
                </Select>
                <SubmitButton className="w-full" pendingText="Saving status...">
                  Save donor status
                </SubmitButton>
              </form>
            </Card>
          )}

          <Card padding="lg">
            <SectionLabel tone="secondary">Recent SMS audit log</SectionLabel>
            {smsHistory.length > 0 ? (
              <ul className="mt-3 divide-y divide-border text-xs">
                {smsHistory.map((log) => (
                  <li key={log.id} className="flex items-center justify-between gap-2 py-2">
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
                        {formatManilaDate(log.created_at)}
                      </span>
                      <StatusBadge status={log.delivery_status ?? log.status} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-muted">No SMS logs recorded for this donor.</p>
            )}
          </Card>
        </div>
      </div>
    </section>
  )
}
