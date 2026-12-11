import { AlertTriangle, ArrowRight, Building2, CheckCircle2, HelpCircle, MapPin, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { DONATION_SITES } from '@/app/donation-sites'
import { hospitals } from '@/app/hospitals'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { CONSENT_POLICY_VERSION } from '@/lib/constants'
import { getDonorVerification } from '@/lib/donor-cards'
import { resolvePostLoginDestination, resolveProfileRole } from '@/lib/roles'
import { createClient } from '@/utils/supabase/server'

export default async function Home() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()

  if (data.user) {
    const [{ data: profile }, { data: consentRecord }, { data: activeCard }] =
      await Promise.all([
        supabase
          .from('profiles')
          .select('role, verification_status, verification_grace_until')
          .eq('id', data.user.id)
          .maybeSingle(),
        supabase
          .from('consent_records')
          .select('id')
          .eq('user_id', data.user.id)
          .eq('policy_version', CONSENT_POLICY_VERSION)
          .maybeSingle(),
        supabase
          .from('donor_cards')
          .select('status, expires_on, verified_until')
          .eq('donor_id', data.user.id)
          .is('superseded_at', null)
          .maybeSingle(),
      ])

    const role = resolveProfileRole(profile)
    const verification = getDonorVerification(profile, activeCard ?? null)
    redirect(
      resolvePostLoginDestination({
        role,
        hasConsent: Boolean(consentRecord),
        hasActiveCard: verification.hasActiveCard,
        isGraceActive: verification.isGraceActive,
      }),
    )
  }

  const steps = [
    {
      step: '01',
      title: 'Register & consent',
      body: 'Sign up with your Manolo Fortich barangay and contact number, then complete RA 10173 privacy onboarding.',
    },
    {
      step: '02',
      title: 'Keep availability current',
      body: 'Set your self-reported blood type, schedule, and SMS preferences so coordinators know when you can help.',
    },
    {
      step: '03',
      title: 'Coordinate requests',
      body: 'Submit hospital blood requests for review and receive verified SMS status updates from administrators.',
    },
  ]

  const faqs = [
    {
      q: 'Does registering confirm my blood type or medical eligibility?',
      a: 'No. Blood type and health disclosures are self-reported for coordination only. Final screening and typing are performed by hospital or blood bank medical staff.',
    },
    {
      q: 'Can I opt out of SMS messages or remove my data?',
      a: 'Yes. You can opt out of SMS notifications or submit a data export or deletion request anytime from your Donor Dashboard profile.',
    },
    {
      q: 'What if someone needs blood in an immediate life-threatening emergency?',
      a: 'Go directly to the nearest hospital emergency department or call 911. BloodLink is a coordination tool, not an emergency dispatch service.',
    },
  ]

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      {/* Slim Header (no public admin link) */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <Link href="/" className="inline-flex min-h-[44px] items-center">
            <Logo variant="full" size="sm" priority />
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2">
            <Link href="/login" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
              Log in
            </Link>
            <Link href="/signup" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Emergency Disclaimer Banner */}
        <div className="border-b border-border bg-surface-muted">
          <div className="mx-auto flex max-w-6xl items-start gap-2.5 px-4 py-2.5 text-xs text-foreground sm:items-center sm:px-8">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0" aria-hidden="true" />
            <p>
              This platform coordinates donors and requests. It is not an emergency service. In an emergency go to the nearest hospital or call 911.
            </p>
          </div>
        </div>

        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8 lg:py-20">
          <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="animate-fade-up lg:col-span-7">
              <SectionLabel>Manolo Fortich, Bukidnon</SectionLabel>
              <h1 className="mt-4 text-[clamp(2rem,4.5vw,3.5rem)] font-bold leading-[1.06] tracking-tight text-foreground">
                Connect willing donors with people who need blood.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                Register once across Manolo Fortich&apos;s 22 barangays, keep your availability up to date, and coordinate hospital blood requests safely.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/signup" className={buttonStyles({ variant: 'primary', size: 'lg' })}>
                  Sign up as donor
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/login" className={buttonStyles({ variant: 'outline', size: 'lg' })}>
                  Log in
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:col-span-5">
              <Card className="border-primary/20 bg-primary text-white">
                <SectionLabel tone="white">Coverage</SectionLabel>
                <p className="mt-3 font-mono text-4xl font-bold tabular-nums">22</p>
                <p className="mt-1.5 text-xs text-white/85">Barangays mapped</p>
              </Card>
              <Card className="border-success-border bg-success text-success-ink">
                <SectionLabel className="text-success-ink/80">Privacy</SectionLabel>
                <p className="mt-3 text-xl font-bold tracking-tight">RA 10173</p>
                <p className="mt-1.5 text-xs text-success-ink/85">Explicit donor consent</p>
              </Card>
              <Card className="col-span-2">
                <SectionLabel tone="secondary">Local hospitals</SectionLabel>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-foreground">
                  {hospitals.length} Partner Facilities
                </p>
                <p className="mt-1 text-xs text-muted">
                  Plus MHO &amp; Barangay Tankulan Covered Court donation venues
                </p>
              </Card>
            </div>
          </div>
        </section>

        {/* 3-Step How It Works */}
        <section className="border-t border-border bg-surface py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <SectionLabel>How it works</SectionLabel>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
              Three steps to coordinate donations
            </h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {steps.map((item) => (
                <Card key={item.step} className="bg-background">
                  <span className="font-mono text-xs font-bold text-primary">{item.step}</span>
                  <h3 className="mt-2 text-base font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.body}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Eligibility + Where to Donate */}
        <section className="border-t border-border py-12">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-8 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SectionLabel>Who can donate</SectionLabel>
                <Badge variant="pending">To be confirmed by the blood bank</Badge>
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground">
                General donor eligibility guide
              </h2>
              <p className="mt-2 text-xs text-muted">
                Placeholder guidance only — final medical screening and eligibility criteria are to be confirmed by the blood bank.
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                  <span>Generally healthy adults meeting standard blood bank age and weight criteria (to be confirmed by the blood bank).</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                  <span>Well-rested, hydrated, and free from recent fever, infection, or disqualifying medical deferral (to be confirmed by the blood bank).</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                  <span>Valid government or local ID presented on-site at the collection venue (to be confirmed by the blood bank).</span>
                </li>
              </ul>
            </Card>

            <Card className="lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <SectionLabel tone="secondary">Where to donate</SectionLabel>
                <Building2 className="h-4 w-4 text-secondary" aria-hidden="true" />
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground">
                Hospitals &amp; community venues
              </h2>
              <div className="mt-4 space-y-4 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    Supported hospitals
                  </p>
                  <ul className="mt-2 divide-y divide-border rounded-lg border border-border bg-background px-3">
                    {hospitals.map((hospital) => (
                      <li key={hospital} className="py-2 font-medium text-foreground">
                        {hospital}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    Community venues
                  </p>
                  <ul className="mt-2 space-y-1.5 text-muted">
                    {DONATION_SITES.map((site) => (
                      <li key={site.id} className="flex items-start gap-2">
                        <MapPin
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            site.tone === 'primary'
                              ? 'text-primary'
                              : site.tone === 'secondary'
                                ? 'text-secondary'
                                : 'text-accent'
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {site.name} — {site.address}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Privacy + Short FAQ */}
        <section className="border-t border-border bg-surface py-12">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-8 lg:grid-cols-12">
            <Card className="bg-background lg:col-span-5">
              <div className="flex items-center gap-2 text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <SectionLabel>Privacy &amp; data protection</SectionLabel>
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground">
                Protected under RA 10173
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Donor contact details and optional health disclosures are protected by row-level access controls, explicit versioned consent, SMS opt-out controls, and self-service data export or deletion requests.
              </p>
              <div className="mt-5 flex flex-wrap gap-4">
                <Link
                  href="/privacy"
                  className="inline-flex min-h-[44px] items-center text-xs font-semibold text-secondary hover:underline sm:min-h-0"
                >
                  Read Privacy Notice
                </Link>
                <Link
                  href="/terms"
                  className="inline-flex min-h-[44px] items-center text-xs font-semibold text-secondary hover:underline sm:min-h-0"
                >
                  Read Terms of Use
                </Link>
              </div>
            </Card>

            <div className="space-y-3 lg:col-span-7">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-secondary" aria-hidden="true" />
                <SectionLabel tone="secondary">FAQ</SectionLabel>
              </div>
              {faqs.map((faq) => (
                <Card key={faq.q} padding="sm" className="bg-background">
                  <h3 className="text-sm font-semibold text-foreground">{faq.q}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{faq.a}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer (contact placeholder, /privacy, /terms; no public admin link) */}
      <footer className="border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-8">
          <div className="space-y-1">
            <Logo variant="full" size="sm" />
            <p className="text-xs text-muted">
              Manolo Fortich, Bukidnon · Contact: [insert coordinator email / hotline]
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-secondary">
            <Link href="/privacy" className="inline-flex min-h-[44px] items-center hover:underline sm:min-h-0">
              Privacy
            </Link>
            <Link href="/terms" className="inline-flex min-h-[44px] items-center hover:underline sm:min-h-0">
              Terms
            </Link>
            <Link href="/login" className="inline-flex min-h-[44px] items-center hover:underline sm:min-h-0">
              Log in
            </Link>
            <Link href="/signup" className="inline-flex min-h-[44px] items-center hover:underline sm:min-h-0">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
