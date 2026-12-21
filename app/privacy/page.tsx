import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'

export default function PrivacyPage() {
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
                Privacy Notice
              </h1>
            </div>
            <Badge variant="pending">PLACEHOLDER — For DPO &amp; Legal Review</Badge>
          </div>

          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <strong>Notice:</strong> This page contains placeholder text for review and completion by your appointed Data Protection Officer (DPO) and legal counsel under the Philippine Data Privacy Act of 2012 (RA 10173).
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              1. Information We Collect (Placeholder)
            </h2>
            <p>
              [DPO to finalize] BloodLink collects donor and requester contact details (name, email, phone number, barangay), donor self-reported blood type, availability, donation history count, optional medical condition disclosure, uploaded verification documents (donor card for donors, or any valid ID for non-donor requesters), and submitted blood request details for coordination in Manolo Fortich, Bukidnon.
            </p>
            <p>
              [PLACEHOLDER — DPO to finalize] Valid IDs and donor cards are sensitive personal information stored privately in access-controlled storage with short-lived signed URLs and are never copied, OCR-scanned, or exposed via public URLs.
            </p>
            <p>
              [PLACEHOLDER — DPO to finalize] Optional device location on the donor map and request-locations map stays on your device in your browser to show approximate distances to venues or partner facilities and is not sent to or stored on BloodLink servers.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              2. Purpose &amp; Lawful Basis (Placeholder)
            </h2>
            <p>
              [DPO to finalize] Personal and sensitive personal information is processed only with explicit donor consent for blood donation coordination, hospital request communication, and administrator verification.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              3. Retention, SMS Opt-Out &amp; Data Subject Rights (Placeholder)
            </h2>
            <p>
              [DPO to finalize] Signed-in donors may opt out of SMS communications or submit a data export or account deletion request directly from their Dashboard Profile tab, or contact the DPO at [insert DPO contact email/address].
            </p>
          </section>
        </Card>
      </main>
    </div>
  )
}
