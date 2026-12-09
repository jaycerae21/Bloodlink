import { AlertCircle, CheckCircle2, Eye, MessageSquare, Users } from 'lucide-react'
import Link from 'next/link'
import { updateDonorStatus } from '@/app/auth/actions'
import { Badge, type BadgeVariant } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { requireAdmin } from '@/lib/auth'

function verificationVariant(status: string): BadgeVariant {
  if (status === 'approved') return 'approved'
  if (status === 'rejected') return 'rejected'
  return 'pending'
}

function donorStatusVariant(status: string): BadgeVariant {
  if (status === 'active') return 'available'
  if (status === 'deferred') return 'rejected'
  return 'neutral'
}

export default async function AdminDonorsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string }>
}) {
  const { supabase } = await requireAdmin()
  const params = await searchParams

  // Never select medical_condition_details in admin list queries; view it only on /admin/donors/[id].
  const { data: donors, error } = await supabase
    .from('profiles')
    .select(
      'id, full_name, email, contact_number, blood_type, availability, barangay, role, sms_opt_out, verification_status, donor_status',
    )
    .eq('role', 'donor')
    .order('created_at', { ascending: false })

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SectionLabel>Directory</SectionLabel>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
            Signed-up donors
          </h1>
          <p className="mt-1 text-sm text-muted">
            Verify donor eligibility, manage availability status, inspect single-donor details, and send direct SMS notifications.
          </p>
        </div>
        <Badge variant="neutral">{donors?.length ?? 0} total donors</Badge>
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
          <span>Donor status updated.</span>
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
      ) : !donors?.length ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="No signed-up donors yet"
          description="Registered donors who complete onboarding will appear in this directory."
        />
      ) : (
        <>
          {/* Mobile stacked cards */}
          <div className="space-y-3 md:hidden">
            {donors.map((donor) => {
              const verificationStatus = donor.verification_status ?? 'pending'
              const donorStatus = donor.donor_status ?? 'active'

              return (
                <Card key={donor.id} padding="sm" className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-foreground">
                        {donor.full_name ?? 'Unknown donor'}
                      </p>
                      <p className="text-xs text-muted">{donor.email ?? ''}</p>
                    </div>
                    <Badge variant="rejected">{donor.blood_type ?? 'Unknown'}</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-y border-border py-2.5 text-xs">
                    <div>
                      <p className="text-muted">Barangay</p>
                      <p className="font-medium text-foreground">{donor.barangay ?? '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted">Availability</p>
                      <p className="font-medium text-foreground">
                        {donor.availability ?? 'Not set'}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">Contact</p>
                      <p className="font-mono font-medium text-foreground">
                        {donor.contact_number ?? '—'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-end justify-end gap-1.5">
                      <Link
                        href={`/admin/donors/${encodeURIComponent(donor.id)}`}
                        className={buttonStyles({ variant: 'outline', size: 'sm' })}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Details
                      </Link>
                      {donor.contact_number?.trim() && !donor.sms_opt_out ? (
                        <Link
                          href={`/admin/sms?donor=${encodeURIComponent(donor.id)}`}
                          className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          SMS
                        </Link>
                      ) : (
                        <span className="text-xs text-muted">
                          {donor.sms_opt_out ? 'Opted out' : 'No number'}
                        </span>
                      )}
                    </div>
                  </div>

                  <form action={updateDonorStatus} className="space-y-2">
                    <input type="hidden" name="donor_id" value={donor.id} />
                    <div className="grid grid-cols-2 gap-2">
                      <Select
                        compact
                        defaultValue={verificationStatus}
                        name="verification_status"
                        aria-label={`Verification for ${donor.full_name ?? 'donor'}`}
                      >
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                      </Select>
                      <Select
                        compact
                        defaultValue={donorStatus}
                        name="donor_status"
                        aria-label={`Status for ${donor.full_name ?? 'donor'}`}
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="unavailable">Unavailable</option>
                        <option value="deferred">Deferred</option>
                      </Select>
                    </div>
                    <SubmitButton size="sm" className="w-full" pendingText="Saving...">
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
                    <th className="px-4 py-3.5">Name</th>
                    <th className="px-4 py-3.5">Blood type</th>
                    <th className="px-4 py-3.5">Availability</th>
                    <th className="px-4 py-3.5">Barangay</th>
                    <th className="px-4 py-3.5">Contact</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Actions</th>
                    <th className="px-4 py-3.5">Verification &amp; status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {donors.map((donor) => {
                    const verificationStatus = donor.verification_status ?? 'pending'
                    const donorStatus = donor.donor_status ?? 'active'

                    return (
                      <tr key={donor.id} className="transition-colors hover:bg-background/60">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-foreground">
                            {donor.full_name ?? 'Unknown donor'}
                          </p>
                          <p className="text-xs text-muted">{donor.email ?? ''}</p>
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-primary">
                          {donor.blood_type ?? 'Unknown'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-foreground">
                          {donor.availability ?? 'Not set'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-foreground">
                          {donor.barangay ?? '—'}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-foreground">
                          {donor.contact_number ?? '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <Badge variant={verificationVariant(verificationStatus)}>
                              {verificationStatus}
                            </Badge>
                            <Badge variant={donorStatusVariant(donorStatus)}>
                              {donorStatus}
                            </Badge>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1.5">
                            <Link
                              href={`/admin/donors/${encodeURIComponent(donor.id)}`}
                              className={buttonStyles({ variant: 'outline', size: 'sm' })}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              View
                            </Link>
                            {donor.contact_number?.trim() && !donor.sms_opt_out ? (
                              <Link
                                href={`/admin/sms?donor=${encodeURIComponent(donor.id)}`}
                                className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                              >
                                Send SMS
                              </Link>
                            ) : (
                              <span className="text-xs text-muted">
                                {donor.sms_opt_out ? 'SMS opted out' : 'No number'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <form action={updateDonorStatus} className="space-y-1.5">
                            <input type="hidden" name="donor_id" value={donor.id} />
                            <Select
                              compact
                              defaultValue={verificationStatus}
                              name="verification_status"
                              className="w-32"
                              aria-label={`Verification for ${donor.full_name ?? 'donor'}`}
                            >
                              <option value="pending">Pending</option>
                              <option value="approved">Approved</option>
                              <option value="rejected">Rejected</option>
                            </Select>
                            <Select
                              compact
                              defaultValue={donorStatus}
                              name="donor_status"
                              className="w-32"
                              aria-label={`Status for ${donor.full_name ?? 'donor'}`}
                            >
                              <option value="active">Active</option>
                              <option value="inactive">Inactive</option>
                              <option value="unavailable">Unavailable</option>
                              <option value="deferred">Deferred</option>
                            </Select>
                            <SubmitButton
                              size="sm"
                              className="w-32"
                              pendingText="Saving..."
                            >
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
