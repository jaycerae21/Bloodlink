import { CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { completeOnboarding } from '@/app/auth/actions'
import { barangays } from '@/app/barangays'
import { DonorCardSection } from '@/app/dashboard/DonorCardSection'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { FormPendingBanner } from '@/components/ui/FormPendingBanner'
import { Input } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { SubmitButton } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Textarea'
import { requireUser } from '@/lib/auth'
import { CONSENT_POLICY_VERSION } from '@/lib/constants'
import { getDonorVerification } from '@/lib/donor-cards'
import { isAdminProfile } from '@/lib/roles'

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; step?: string; card?: string }>
}) {
  const { supabase, user, profile } = await requireUser()

  if (isAdminProfile(profile)) {
    redirect('/admin')
  }

  const [{ data: consentRecord }, { data: activeCard }] = await Promise.all([
    supabase
      .from('consent_records')
      .select('id, policy_version')
      .eq('user_id', user.id)
      .eq('policy_version', CONSENT_POLICY_VERSION)
      .maybeSingle(),
    supabase
      .from('donor_cards')
      .select(
        'id, status, card_number, issued_date, expires_on, verified_until, rejection_reason, reviewed_at, created_at, updated_at',
      )
      .eq('donor_id', user.id)
      .is('superseded_at', null)
      .maybeSingle(),
  ])

  const hasConsent = Boolean(consentRecord && profile)
  const verification = getDonorVerification(profile, activeCard ?? null)

  if (hasConsent && (verification.hasActiveCard || verification.isGraceActive)) {
    redirect('/dashboard')
  }

  // Never skip step 1 when consent hasn't been recorded yet; never redo step 1 once consented.
  const activeStep: 1 | 2 = hasConsent ? 2 : 1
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
            <Badge variant={activeStep === 2 ? 'pending' : 'neutral'}>
              Step {activeStep} of 2
            </Badge>
          </div>

          {/* 2-Step Onboarding Progress Indicator */}
          <nav aria-label="Onboarding steps" className="mt-5 grid grid-cols-2 gap-3">
            <div
              className={`rounded-lg border p-3 ${
                activeStep === 1
                  ? 'border-primary bg-primary/[0.04]'
                  : 'border-success-border bg-success/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.12em]">
                <span className={activeStep === 1 ? 'text-primary' : 'text-success-ink'}>
                  1 of 2 · Profile &amp; consent
                </span>
                {activeStep === 2 && (
                  <CheckCircle2 className="h-4 w-4 text-success-ink" aria-hidden="true" />
                )}
              </div>
              <p className="mt-1 text-xs text-muted">RA 10173 privacy notice</p>
            </div>

            <div
              className={`rounded-lg border p-3 ${
                activeStep === 2
                  ? 'border-primary bg-primary/[0.04]'
                  : 'border-border bg-background'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.12em]">
                <span className={activeStep === 2 ? 'text-primary' : 'text-muted'}>
                  2 of 2 · Verify donor card
                </span>
                <CreditCard
                  className={`h-4 w-4 ${activeStep === 2 ? 'text-primary' : 'text-muted-subtle'}`}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-xs text-muted">One-time verification photo</p>
            </div>
          </nav>

          {activeStep === 1 ? (
            <>
              <div className="mt-6 space-y-1.5 text-left">
                <SectionLabel>Step 1 of 2 · Privacy and donor setup</SectionLabel>
                <h1 className="text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-tight tracking-tight text-foreground">
                  Before you enter the dashboard
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-muted">
                  Please review how your information will be used under RA 10173, complete your donor details, and proceed to donor card verification.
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
                    pendingText="Saving profile..."
                  >
                    Continue to donor card verification
                  </SubmitButton>
                  <FormPendingBanner message="Saving your donor profile..." />
                </div>
              </form>
            </>
          ) : (
            <div className="mt-6 space-y-6">
              <div className="space-y-1.5 text-left">
                <SectionLabel>Step 2 of 2 · Registration verification</SectionLabel>
                <h1 className="text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-tight tracking-tight text-foreground">
                  Verify you&apos;re a donor
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-muted">
                  Upload a clear photo of your blood donor card once for administrator verification. Once submitted, you can access your dashboard immediately while our team reviews your card.
                </p>
              </div>

              {params.card === 'removed' && (
                <AlertBanner variant="info">
                  Your previous donor card was removed. Upload a new donor card photo below to continue using your dashboard.
                </AlertBanner>
              )}

              {params.error && (
                <AlertBanner variant="error">{params.error}</AlertBanner>
              )}

              <DonorCardSection
                card={null}
                signedUrl={null}
                profileVerificationStatus={profile?.verification_status}
                profileGraceUntil={profile?.verification_grace_until}
                mode="onboarding"
              />
            </div>
          )}
        </Card>
      </div>
    </main>
  )
}
