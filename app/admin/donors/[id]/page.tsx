import { ArrowLeft, MessageSquare, ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { updateDonorStatus } from '@/app/auth/actions'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { requireAdmin } from '@/lib/auth'

export default async function AdminDonorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { supabase } = await requireAdmin()
  const { id } = await params

  // Sensitive medical_condition_details is loaded ONLY on this explicit single-donor detail view.
  const [{ data: donor, error }, { data: smsHistory }] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, full_name, email, contact_number, barangay, blood_type, availability, role, consent, sms_opt_out, verification_status, donor_status, previous_donation_count, medical_condition_status, medical_condition_details, created_at',
      )
      .eq('id', id)
      .eq('role', 'donor')
      .maybeSingle(),
    supabase
      .from('sms_logs')
      .select('id, sms_type, status, created_at')
      .eq('recipient_donor_id', id)
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  if (error || !donor) {
    notFound()
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SectionLabel>Single donor record</SectionLabel>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
            {donor.full_name ?? 'Unnamed donor'}
          </h1>
          <p className="mt-1 text-xs text-muted">{donor.email ?? ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/donors" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to directory
          </Link>
          {donor.contact_number && !donor.sms_opt_out && (
            <Link
              href={`/admin/sms?donor=${encodeURIComponent(donor.id)}`}
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Send SMS
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-5 lg:col-span-7" padding="lg">
          <SectionLabel tone="secondary">Profile &amp; medical disclosure</SectionLabel>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-muted">Blood type</dt>
              <dd className="mt-1 font-mono text-lg font-bold text-primary">
                {donor.blood_type ?? 'Unknown'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Barangay</dt>
              <dd className="mt-1 font-semibold text-foreground">{donor.barangay ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Contact number</dt>
              <dd className="mt-1 font-mono text-foreground">{donor.contact_number ?? '—'}</dd>
            </div>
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
            <div>
              <dt className="text-xs text-muted">SMS preference</dt>
              <dd className="mt-1">
                <Badge variant={donor.sms_opt_out ? 'rejected' : 'available'}>
                  {donor.sms_opt_out ? 'Opted out' : 'Subscribed'}
                </Badge>
              </dd>
            </div>
          </dl>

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
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card padding="lg">
            <SectionLabel>Verification &amp; status</SectionLabel>
            <form action={updateDonorStatus} className="mt-4 space-y-4">
              <input type="hidden" name="donor_id" value={donor.id} />
              <Select
                name="verification_status"
                label="Verification status"
                defaultValue={donor.verification_status ?? 'pending'}
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </Select>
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
                Save status
              </SubmitButton>
            </form>
          </Card>

          <Card padding="lg">
            <SectionLabel tone="secondary">Recent SMS audit log</SectionLabel>
            {smsHistory && smsHistory.length > 0 ? (
              <ul className="mt-3 divide-y divide-border text-xs">
                {smsHistory.map((log) => (
                  <li key={log.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="font-medium text-foreground">{log.sms_type}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-muted">
                        {new Date(log.created_at).toLocaleDateString()}
                      </span>
                      <Badge variant={log.status === 'sent' ? 'available' : 'neutral'}>
                        {log.status}
                      </Badge>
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
