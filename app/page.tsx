import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  MapPin,
  ShieldCheck,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { barangays } from '@/app/barangays'
import { DONATION_SITES } from '@/app/donation-sites'
import { hospitals } from '@/app/hospitals'
import { BarangayTicker } from '@/components/landing/BarangayTicker'
import { BloodTypeGuideCard } from '@/components/landing/BloodTypeGuideCard'
import { HeroBento } from '@/components/landing/HeroBento'
import { HowItWorksSequence } from '@/components/landing/HowItWorksSection'
import {
  CONTACT_PLACEHOLDER,
  ELIGIBILITY_ITEMS,
  ELIGIBILITY_NOTICE,
  EMERGENCY_NOTICE_TEXT,
  FAQ_ITEMS,
} from '@/components/landing/landing-content'
import { LandingHeader } from '@/components/landing/LandingHeader'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { CONSENT_POLICY_VERSION } from '@/lib/constants'
import { getDonorVerification } from '@/lib/donor-cards'
import { resolvePostLoginDestination, resolveProfileRole } from '@/lib/roles'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = {
  title: 'BloodLink — Community Blood Donor Coordination | Manolo Fortich',
  description:
    'Register as a blood donor, keep your availability current, and coordinate hospital blood requests across Manolo Fortich, Bukidnon.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'BloodLink — Community Blood Donor Coordination',
    description:
      'Connect willing blood donors and coordinate hospital blood requests across Manolo Fortich, Bukidnon.',
    type: 'website',
    images: [{ url: '/opengraph-image.png', alt: 'BloodLink Manolo Fortich' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BloodLink — Community Blood Donor Coordination',
    description:
      'Connect willing blood donors and coordinate hospital blood requests across Manolo Fortich, Bukidnon.',
    images: ['/opengraph-image.png'],
  },
}

const SITE_TONE_BORDER: Record<'primary' | 'secondary' | 'accent', string> = {
  primary: 'border-t-primary',
  secondary: 'border-t-secondary',
  accent: 'border-t-accent',
}

const SITE_TONE_TEXT: Record<'primary' | 'secondary' | 'accent', string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  accent: 'text-accent-border',
}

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

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:outline-2 focus:outline-white"
      >
        Skip to main content
      </a>

      <LandingHeader />

      <main id="main-content" className="flex-1">
        {/* Emergency-Use Notice */}
        <div className="border-y border-primary/25 bg-surface">
          <div className="mx-auto flex max-w-6xl items-start gap-2.5 px-4 py-2.5 text-xs font-medium text-foreground sm:items-center sm:px-8">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0"
              aria-hidden="true"
            />
            <p className="text-pretty">{EMERGENCY_NOTICE_TEXT}</p>
          </div>
        </div>

        {/* Hero (Off-white canvas #FAFAF8) */}
        <section className="bg-background py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-8 lg:grid-cols-12 lg:gap-12">
            <div className="animate-fade-up lg:col-span-7">
              <SectionLabel>Manolo Fortich, Bukidnon</SectionLabel>
              <h1 className="mt-4 text-[clamp(2rem,4.5vw,3.35rem)] font-bold leading-[1.06] tracking-tight text-foreground [text-wrap:balance]">
                Connect willing donors with people who need blood.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted text-pretty sm:text-lg">
                Keep your availability current across Manolo Fortich&apos;s {barangays.length} barangays so hospital blood requests reach nearby donors cleanly.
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

            <HeroBento />
          </div>
        </section>

        {/* 22-Barangay Strip (White surface) */}
        <BarangayTicker />

        {/* How It Works (Off-white canvas) */}
        <section
          id="how-it-works"
          className="scroll-mt-20 bg-background py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="max-w-2xl">
              <SectionLabel>How it works</SectionLabel>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl [text-wrap:balance]">
                Three connected steps from signup to coordination
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-muted text-pretty sm:text-base">
                Every donor profile starts with RA 10173 privacy consent and one-time donor card upload before blood requests are enabled.
              </p>
            </div>

            <HowItWorksSequence />
          </div>
        </section>

        {/* Who Can Donate & Blood Type Guide (White surface) */}
        <section
          id="who-can-donate"
          className="scroll-mt-20 border-t border-border bg-surface py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="max-w-2xl">
              <SectionLabel>Who can donate</SectionLabel>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl [text-wrap:balance]">
                General donor guidance and blood group reference
              </h2>
            </div>

            <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
              <Card className="bg-background lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold tracking-tight text-foreground">
                    Donor eligibility checklist
                  </h3>
                  <Badge variant="pending">Blood bank confirmation required</Badge>
                </div>

                <div className="mt-4 rounded-lg border border-pending-border bg-pending-bg px-4 py-3 text-sm font-medium text-pending-ink">
                  {ELIGIBILITY_NOTICE}
                </div>

                <ul className="mt-5 space-y-3.5 text-sm leading-relaxed text-foreground">
                  {ELIGIBILITY_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-secondary"
                        aria-hidden="true"
                      />
                      <span className="text-pretty">{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <div className="lg:col-span-6">
                <BloodTypeGuideCard />
              </div>
            </div>
          </div>
        </section>

        {/* Where to Donate (Off-white canvas) */}
        <section
          id="where-to-donate"
          className="scroll-mt-20 border-t border-border bg-background py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <SectionLabel tone="secondary">Where to donate</SectionLabel>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl [text-wrap:balance]">
                  {DONATION_SITES.length} community venues &amp; {hospitals.length} partner hospitals
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted text-pretty sm:text-base">
                  Local donation sites and partner hospital facilities coordinated across Manolo Fortich.
                </p>
              </div>
            </div>

            {/* 3 Venue Bento Cards */}
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {DONATION_SITES.map((site) => (
                <Card
                  key={site.id}
                  interactive
                  className={`flex flex-col justify-between border-t-4 bg-surface ${SITE_TONE_BORDER[site.tone]}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold uppercase tracking-[0.14em] ${SITE_TONE_TEXT[site.tone]}`}>
                        0{site.order} · Venue
                      </span>
                      <MapPin className={`h-4 w-4 shrink-0 ${SITE_TONE_TEXT[site.tone]}`} aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 text-base font-bold tracking-tight text-foreground">
                      {site.shortName}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted text-pretty">
                      {site.name} — {site.address}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-border pt-3">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${site.lat},${site.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                    >
                      <span>Get directions</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </Card>
              ))}
            </div>

            {/* Supported Hospitals + Static Coverage Diagram */}
            <div className="mt-6 grid gap-6 lg:grid-cols-12">
              <Card className="bg-surface lg:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <SectionLabel tone="secondary">Supported hospitals</SectionLabel>
                  <Building2 className="h-4 w-4 text-secondary" aria-hidden="true" />
                </div>
                <h3 className="mt-2 text-lg font-bold tracking-tight text-foreground">
                  Partner health facilities
                </h3>
                <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-background px-4">
                  {hospitals.map((hospital, index) => (
                    <li
                      key={hospital}
                      className="flex items-center justify-between gap-3 py-3 text-sm font-medium text-foreground"
                    >
                      <span>{hospital}</span>
                      <span className="text-xs font-semibold tabular-nums text-muted">
                        0{index + 1}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              {/* Lightweight decorative Swiss network diagram (no Leaflet) */}
              <Card className="flex flex-col justify-between bg-surface lg:col-span-5" aria-hidden="true">
                <div>
                  <SectionLabel>Local network</SectionLabel>
                  <p className="mt-2 text-base font-bold tracking-tight text-foreground">
                    Tankulan &amp; highway corridor
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Connecting {barangays.length} barangays to {DONATION_SITES.length} venues and {hospitals.length} local facilities.
                  </p>
                </div>
                <div className="mt-4 rounded-lg border border-border bg-background p-4">
                  <svg viewBox="0 0 320 112" fill="none" className="h-24 w-full">
                    <line x1="36" y1="56" x2="160" y2="26" stroke="var(--border-strong)" strokeWidth="2" strokeDasharray="4 4" />
                    <line x1="36" y1="56" x2="160" y2="86" stroke="var(--border-strong)" strokeWidth="2" strokeDasharray="4 4" />
                    <line x1="160" y1="26" x2="284" y2="56" stroke="var(--secondary)" strokeWidth="2" />
                    <line x1="160" y1="86" x2="284" y2="56" stroke="var(--primary)" strokeWidth="2" />
                    <circle cx="36" cy="56" r="10" fill="var(--primary)" />
                    <circle cx="160" cy="26" r="9" fill="var(--secondary)" />
                    <circle cx="160" cy="86" r="9" fill="var(--accent)" />
                    <circle cx="284" cy="56" r="10" fill="var(--success)" />
                    <circle cx="284" cy="56" r="4" fill="var(--success-ink)" />
                  </svg>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Privacy & FAQ Accordion (White surface) */}
        <section
          id="faq"
          className="scroll-mt-20 border-t border-border bg-surface py-16 sm:py-20"
        >
          <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-8 lg:grid-cols-12">
            <Card className="bg-background lg:col-span-5">
              <div className="flex items-center gap-2 text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <SectionLabel>Privacy &amp; data protection</SectionLabel>
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground">
                Protected under RA 10173
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted text-pretty">
                Donor contact details and optional health disclosures are protected by row-level access controls, explicit versioned consent, SMS opt-out controls, and self-service data export or deletion requests.
              </p>
              <div className="mt-5 flex flex-wrap gap-4 border-t border-border pt-4">
                <Link
                  href="/privacy"
                  className="inline-flex min-h-[44px] items-center text-xs font-semibold text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  Read Privacy Notice
                </Link>
                <Link
                  href="/terms"
                  className="inline-flex min-h-[44px] items-center text-xs font-semibold text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  Read Terms of Use
                </Link>
              </div>
            </Card>

            <div className="lg:col-span-7">
              <SectionLabel tone="secondary">Frequently asked questions</SectionLabel>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                Common questions
              </h2>

              <div className="mt-5 divide-y divide-border rounded-lg border border-border bg-background">
                {FAQ_ITEMS.map((faq) => (
                  <details key={faq.id} className="group px-5 py-1">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-left text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary [&::-webkit-details-marker]:hidden">
                      <span>{faq.q}</span>
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="pb-4 pr-8 text-sm leading-relaxed text-muted text-pretty">
                      {faq.a}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA Band (#B22222) */}
        <section className="border-t border-primary bg-primary py-14 text-white sm:py-16">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:px-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <SectionLabel tone="white">Join the Manolo Fortich network</SectionLabel>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                Ready to register or update your donor schedule?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white text-pretty sm:text-base">
                Create your donor account in minutes and complete RA 10173 privacy onboarding.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/signup"
                className={buttonStyles({
                  variant: 'outline',
                  size: 'lg',
                  className: 'border-surface bg-surface text-primary hover:bg-surface-muted hover:text-primary',
                })}
              >
                Sign up as donor
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className={buttonStyles({
                  variant: 'ghost',
                  size: 'lg',
                  className: 'border border-white/75 text-white hover:bg-white/15 focus-visible:outline-white',
                })}
              >
                Log in
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer (#111111 near-black, no /admin/login link) */}
      <footer className="bg-foreground text-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-8 border-b border-white/15 pb-8 md:flex-row md:items-center">
            <div className="max-w-md space-y-2.5">
              <Logo variant="white" size="sm" />
              <p className="text-sm leading-relaxed text-white/90 text-pretty">
                Community blood donor registration, card verification, and hospital request coordination across Manolo Fortich&apos;s {barangays.length} barangays.
              </p>
              <p className="text-xs text-white/85">
                Contact: {CONTACT_PLACEHOLDER}
              </p>
            </div>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium text-white">
              <Link
                href="/privacy"
                className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Privacy
              </Link>
              <Link
                href="/terms"
                className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Terms
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Sign up
              </Link>
            </nav>
          </div>

          <p className="pt-6 text-xs leading-relaxed text-white/85">
            {EMERGENCY_NOTICE_TEXT}
          </p>
        </div>
      </footer>
    </div>
  )
}
