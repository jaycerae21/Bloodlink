import { ArrowRight, Building2, MapPin, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center">
            <Logo variant="full" size="md" priority />
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/admin/login"
              className={buttonStyles({ variant: 'ghost', size: 'sm', className: 'hidden sm:inline-flex text-muted' })}
            >
              Admin
            </Link>
            <Link
              href="/login"
              className={buttonStyles({ variant: 'outline', size: 'sm' })}
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className={buttonStyles({ variant: 'primary', size: 'sm' })}
            >
              Become a donor
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero 12-column Swiss Grid */}
        <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
          <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="animate-fade-up lg:col-span-7">
              <SectionLabel>Manolo Fortich, Bukidnon</SectionLabel>
              <h1 className="mt-4 text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl lg:leading-[1.06]">
                Connect willing donors with people who need blood.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                Register as a donor, keep your availability current across all 22 barangays, and help coordinate faster emergency blood response in our community.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className={buttonStyles({ variant: 'primary', size: 'lg' })}
                >
                  Become a donor
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className={buttonStyles({ variant: 'outline', size: 'lg' })}
                >
                  Open donor login
                </Link>
              </div>
            </div>

            {/* Bento Hero Grid */}
            <div className="grid grid-cols-6 gap-4 lg:col-span-5">
              <Card
                className="animate-fade-up col-span-3 border-primary/20 bg-primary text-white"
                style={{ animationDelay: '40ms' }}
              >
                <SectionLabel tone="white">Coverage</SectionLabel>
                <p className="mt-3 font-mono text-4xl font-bold tabular-nums">
                  22
                </p>
                <p className="mt-1.5 text-xs text-white/85">
                  Manolo Fortich barangays mapped
                </p>
              </Card>

              <Card
                className="animate-fade-up col-span-3 border-[#00B4B7] bg-success text-[#062E2F]"
                style={{ animationDelay: '90ms' }}
              >
                <SectionLabel className="text-[#062E2F]/80">Availability</SectionLabel>
                <p className="mt-3 text-2xl font-bold tracking-tight">
                  Ready
                </p>
                <p className="mt-1.5 text-xs text-[#062E2F]/85">
                  Direct SMS donor alerts via Twilio
                </p>
              </Card>

              <Card
                className="animate-fade-up col-span-6"
                style={{ animationDelay: '140ms' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <SectionLabel tone="secondary">Partner facilities</SectionLabel>
                  <Badge variant="secondary">3 Hospitals</Badge>
                </div>
                <ul className="mt-4 divide-y divide-border text-sm">
                  <li className="py-2 font-medium text-foreground">
                    Bukidnon Provincial Hospital – Manolo Fortich
                  </li>
                  <li className="py-2 font-medium text-foreground">
                    Phillips Memorial Hospital
                  </li>
                  <li className="pt-2 font-medium text-foreground">
                    Mission Buenaventure Care Family Clinic OPC
                  </li>
                </ul>
              </Card>
            </div>
          </div>

          {/* 3-Column Bento Feature Strip */}
          <div className="mt-16 grid gap-4 border-t border-border pt-12 md:grid-cols-3">
            <Card
              interactive
              className="animate-fade-up"
              style={{ animationDelay: '180ms' }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <SectionLabel className="mt-4">Privacy first</SectionLabel>
              <h2 className="mt-1.5 text-lg font-semibold tracking-tight">
                RA 10173 compliant onboarding
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Explicit donor consent and optional health disclosure built directly into setup before entering the dashboard.
              </p>
            </Card>

            <Card
              interactive
              className="animate-fade-up"
              style={{ animationDelay: '230ms' }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background text-secondary">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </div>
              <SectionLabel tone="secondary" className="mt-4">
                Local mapping
              </SectionLabel>
              <h2 className="mt-1.5 text-lg font-semibold tracking-tight">
                Barangay donor coverage
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Visualize active donors per barangay and locate local donation venues such as MHO and Tankulan Covered Court.
              </p>
            </Card>

            <Card
              interactive
              className="animate-fade-up"
              style={{ animationDelay: '280ms' }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-background text-accent">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <SectionLabel className="mt-4 text-accent">
                Rapid response
              </SectionLabel>
              <h2 className="mt-1.5 text-lg font-semibold tracking-tight">
                Streamlined blood requests
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Submit routine or urgent hospital requests and receive automated SMS status updates once reviewed by administrators.
              </p>
            </Card>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-5 py-6 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-4">
            <Logo variant="full" size="sm" />
            <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />
            <p className="text-xs text-muted">
              A community blood donation platform for Manolo Fortich.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-secondary">
            <Link href="/login" className="hover:underline">
              Donor login
            </Link>
            <Link href="/signup" className="hover:underline">
              Register
            </Link>
            <Link href="/admin/login" className="hover:underline">
              Admin portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
