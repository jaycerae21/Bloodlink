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
            <Badge variant="neutral">Manolo Fortich BloodLink</Badge>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              1. Coordination Platform Only (Not an Emergency Service)
            </h2>
            <p>
              This platform coordinates donors and blood requests. It is not an emergency dispatch service. In an emergency, go directly to the nearest hospital or call 911.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              2. Medical Screening &amp; Eligibility
            </h2>
            <p>
              Self-reported blood types, availability schedules, and optional health notes are used for preliminary coordination only. Final donor eligibility, physical examination, hemoglobin testing, and blood typing are always performed by qualified medical staff at the blood bank or partner hospital.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              3. Verification &amp; Acceptable Use
            </h2>
            <p>
              Users must provide accurate registration details and upload genuine verification documents (a blood donor card for donors, or a valid ID for non-donor requesters). Submitting false, duplicate, or abusive blood requests is prohibited and may result in account deferral or restriction.
            </p>
          </section>
        </Card>
      </main>
    </div>
  )
}
