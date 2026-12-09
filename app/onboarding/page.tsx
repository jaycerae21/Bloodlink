import { ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { completeOnboarding } from '@/app/auth/actions'
import { barangays } from '@/app/barangays'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FormPendingBanner } from '@/components/ui/FormPendingBanner'
import { Input } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { requireUser } from '@/lib/auth'
import { isAdminProfile } from '@/lib/roles'

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { user, profile } = await requireUser()

  if (isAdminProfile(profile)) {
    redirect('/admin')
  }

  const params = await searchParams
  const defaultFullName =
    profile?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? ''
  const defaultContact =
    profile?.contact_number ??
    (user.user_metadata?.contact_number as string | undefined) ??
    ''
  const defaultBarangay =
    profile?.barangay ?? (user.user_metadata?.barangay as string | undefined) ?? ''

  return (
    <main className="min-h-[100dvh] bg-background px-2 py-4 text-foreground sm:px-6 sm:py-10 lg:py-12">
      <div className="mx-auto max-w-3xl">
        <Card className="animate-fade-up p-5 text-left sm:p-8 lg:p-9" padding="none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
            >
              <Logo variant="full" size="md" priority />
            </Link>
            <Badge variant="neutral">Donor onboarding</Badge>
          </div>

          <div className="mt-6 space-y-1.5 text-left">
            <SectionLabel>Privacy and donor setup</SectionLabel>
            <h1 className="text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-tight tracking-tight text-foreground">
              Before you enter the dashboard
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">
              Please review how your information will be used under RA 10173, then complete your donor details.
            </p>
          </div>

          <form action={completeOnboarding} className="mt-6 space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <Input
                name="full_name"
                label="Full name"
                defaultValue={defaultFullName}
                autoComplete="name"
                placeholder="Juan Dela Cruz"
                required
              />
              <Input
                name="contact_number"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                label="Contact number"
                defaultValue={defaultContact}
                placeholder="09XXXXXXXXX"
                required
              />
              <Select
                name="barangay"
                label="Barangay"
                defaultValue={defaultBarangay}
                required
              >
                <option value="" disabled>
                  Select your barangay
                </option>
                {barangays.map((barangay) => (
                  <option key={barangay} value={barangay}>
                    {barangay}
                  </option>
                ))}
              </Select>
              <Select
                name="blood_type"
                label="Blood type (if known)"
                defaultValue={profile?.blood_type ?? 'Unknown'}
                hint="If you are unsure, choose “I don't know / not sure.” Blood type should be confirmed by medical staff."
              >
                <option value="Unknown">I don&apos;t know / not sure</option>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </Select>
            </div>

            <Select
              name="availability"
              label="Availability"
              defaultValue={
                profile?.availability && profile.availability !== 'Not set'
                  ? profile.availability
                  : 'Weekends'
              }
            >
              <option>Weekends</option>
              <option>Weekdays</option>
              <option>Any time</option>
              <option>Only emergencies</option>
            </Select>

            <section className="rounded-lg border border-border bg-background p-5">
              <SectionLabel tone="secondary">Health background</SectionLabel>
              <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-foreground">
                Donation history and health
              </h2>
              <div className="mt-4 space-y-4">
                <Input
                  name="previous_donation_count"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  defaultValue={String(profile?.previous_donation_count ?? 0)}
                  label="How many times have you donated blood?"
                  required
                />
                <Select
                  name="medical_condition_status"
                  label="Do you have a medical condition you would like to disclose for donor coordination?"
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    Select an answer
                  </option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </Select>
                <Textarea
                  name="medical_condition_details"
                  label="If yes, share a brief note (optional)"
                  maxLength={1000}
                  rows={3}
                  hint="Share only information relevant to donation coordination. This is not a medical assessment."
                />
              </div>
            </section>

            <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-5">
              <div className="flex items-center gap-2 text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <h2 className="text-base font-bold tracking-tight">
                  RA 10173 - Data Privacy Act of 2012
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-foreground/85">
                We collect your name, contact details, barangay, blood type if known, availability, donation history, and any health information you choose to disclose to coordinate blood donation and emergency response. Health information is sensitive personal information and will be used only for donor coordination. You may choose not to disclose a medical condition.
              </p>
              <label className="mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 text-sm font-medium text-foreground">
                <input
                  name="consent"
                  type="checkbox"
                  required
                  className="mt-1 h-4 w-4 shrink-0 rounded border-border-strong accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                />
                <span>
                  I have read this notice and consent to the collection and use of my information under RA 10173.
                </span>
              </label>
            </div>

            {params.error && (
              <AlertBanner variant="error">{params.error}</AlertBanner>
            )}

            <div>
              <SubmitButton
                className="w-full"
                size="lg"
                pendingText="Saving donor profile..."
              >
                Accept and continue to dashboard
              </SubmitButton>
              <FormPendingBanner message="Saving your donor profile..." />
            </div>
          </form>
        </Card>
      </div>
    </main>
  )
}
