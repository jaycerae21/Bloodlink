import { CheckCircle2, CreditCard, LogOut } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { logout } from '@/app/auth/actions'
import { DonorCardSection } from '@/app/dashboard/DonorCardSection'
import { OnboardingStep1Form } from '@/app/onboarding/OnboardingStep1Form'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { RouteToast, type RouteToastItem } from '@/components/ui/Toast'
import { getSessionContext } from '@/lib/auth'
import { isUnknownBloodType } from '@/lib/constants'
import { isRequesterMemberRole, UNDETERMINED_ROLE_ERROR } from '@/lib/roles'

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; step?: string; card?: string }>
}) {
  const ctx = await getSessionContext({ checkMfa: true })

  if (ctx.role === 'admin') {
    redirect(ctx.destination ?? '/admin')
  }

  if (!isRequesterMemberRole(ctx.role) || !ctx.profile || !ctx.verification) {
    redirect(`/login?error=${encodeURIComponent(UNDETERMINED_ROLE_ERROR)}`)
  }

  const { user, profile, role, hasConsent, verification } = ctx
  const isNonDonor = role === 'non_donor'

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
  const defaultBloodType = isUnknownBloodType(profile?.blood_type)
    ? 'Unknown'
    : profile.blood_type!.trim()
  const defaultAvailability =
    profile?.availability && profile.availability !== 'Not set'
      ? profile.availability
      : 'Weekends'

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
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={activeStep === 2 ? 'pending' : 'neutral'}>
                Step {activeStep} of 2
              </Badge>
              <form action={logout}>
                <SubmitButton
                  variant="ghost"
                  size="sm"
                  pendingText="Logging out..."
                  className="min-h-[44px] text-muted hover:text-primary"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Log out</span>
                </SubmitButton>
              </form>
            </div>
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
                  {isNonDonor ? '2 of 2 · Verify valid ID' : '2 of 2 · Verify donor card'}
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
                <SectionLabel>
                  {isNonDonor
                    ? 'Step 1 of 2 · Privacy and requester setup'
                    : 'Step 1 of 2 · Privacy and donor setup'}
                </SectionLabel>
                <h1 className="text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-tight tracking-tight text-foreground">
                  Before you enter the dashboard
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-muted">
                  {isNonDonor
                    ? 'Please review how your information will be used under RA 10173, confirm your contact details, and proceed to valid ID verification.'
                    : 'Please review how your information will be used under RA 10173, complete your donor details, and proceed to donor card verification.'}
                </p>
              </div>

              <OnboardingStep1Form
                accountRole={role}
                defaultFullName={defaultFullName}
                defaultContact={defaultContact}
                defaultBarangay={defaultBarangay}
                defaultBloodType={defaultBloodType}
                defaultAvailability={defaultAvailability}
                defaultPreviousDonationCount={profile?.previous_donation_count ?? 0}
                initialError={params.error}
              />
            </>
          ) : (
            <div className="mt-6 space-y-6">
              <div className="space-y-1.5 text-left">
                <SectionLabel>Step 2 of 2 · Registration verification</SectionLabel>
                <h1 className="text-[clamp(1.5rem,2.5vw,2rem)] font-bold leading-tight tracking-tight text-foreground">
                  {isNonDonor ? 'Upload any valid ID' : "Verify you're a donor"}
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-muted">
                  {isNonDonor
                    ? 'Accepted: any government-issued or valid ID with your name and photo. Not limited to a National ID. Once submitted, you can access your dashboard while an administrator verifies your ID.'
                    : 'Upload a clear photo of your blood donor card once for administrator verification. Once submitted, you can access your dashboard immediately while our team reviews your card.'}
                </p>
              </div>

              <RouteToast
                items={[
                  ...(params.card === 'removed'
                    ? [
                        {
                          id: 'onboarding-card-removed',
                          variant: 'info' as const,
                          title: isNonDonor ? 'Valid ID removed' : 'Donor card removed',
                          message: isNonDonor
                            ? 'Your previous valid ID was removed. Upload a valid ID photo below to continue using your dashboard.'
                            : 'Your previous donor card was removed. Upload a new donor card photo below to continue using your dashboard.',
                        },
                      ]
                    : []),
                  ...(params.error
                    ? [
                        {
                          id: `onboarding-step2-err:${params.error}`,
                          variant: 'error' as const,
                          title: 'Could not continue',
                          message: params.error,
                        },
                      ]
                    : []),
                ] satisfies RouteToastItem[]}
              />

              <DonorCardSection
                card={null}
                signedUrl={null}
                documentType={isNonDonor ? 'valid_id' : 'donor_card'}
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
