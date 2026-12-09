import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'

export default function TermsPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" className="inline-flex items-center">
            <Logo variant="full" size="sm" priority />
          </Link>
          <Link href="/" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10">
        <Card padding="lg" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <SectionLabel>Legal &amp; Compliance</SectionLabel>
              <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
                Terms of Use
              </h1>
            </div>
            <Badge variant="pending">PLACEHOLDER — For Legal Review</Badge>
          </div>

          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>Notice:</strong> This page contains placeholder terms for review and completion by your organization&apos;s legal counsel before production launch.
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              1. Coordination Platform Only (Not an Emergency Service)
            </h2>
            <p>
              This platform coordinates donors and requests. It is not an emergency service. In an emergency, go to the nearest hospital or call 911.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              2. Medical Screening &amp; Eligibility (Placeholder)
            </h2>
            <p>
              [Blood bank / legal counsel to finalize] Self-reported blood types and health notes are used for preliminary coordination only. Final donor eligibility and blood typing must be confirmed by qualified medical staff at the blood bank or hospital.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              3. Acceptable Use (Placeholder)
            </h2>
            <p>
              [Legal counsel to finalize] Users must provide accurate information and refrain from submitting false, duplicate, or abusive blood requests. Accounts violating these terms may be deferred or restricted.
            </p>
          </section>
        </Card>
      </main>
    </div>
  )
}
