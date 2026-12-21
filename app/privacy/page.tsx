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
            <Badge variant="available">RA 10173 · Policy v2026-01</Badge>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              1. Information We Collect
            </h2>
            <p>
              BloodLink collects your name, email address, Philippine mobile number, and Manolo Fortich barangay. For registered donors, we also collect self-reported blood type, availability schedule, prior donation count, optional health disclosure notes, and a blood donor card photo. For non-donor requesters, we collect a valid ID photo alongside submitted blood request details for coordination in Manolo Fortich, Bukidnon.
            </p>
            <p>
              Donor cards and valid IDs are treated as sensitive personal information. They are stripped of EXIF/GPS metadata on upload, stored in private access-controlled storage with short-lived signed URLs, and are never run through OCR, copied, or exposed via public URLs.
            </p>
            <p>
              Optional device location on the donor and request-location maps remains strictly in your browser memory to calculate approximate straight-line distances to local venues and partner facilities. Coordinates are never sent to, stored on, or logged by BloodLink servers.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              2. Purpose &amp; Lawful Basis
            </h2>
            <p>
              Personal and sensitive personal information is processed only with your explicit consent under Republic Act No. 10173 (Data Privacy Act of 2012) for community blood donor coordination, identity and donor verification, and hospital blood request communication.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-muted">
            <h2 className="text-base font-semibold text-foreground">
              3. Retention, SMS Opt-Out &amp; Data Subject Rights
            </h2>
            <p>
              Signed-in users may opt out of SMS communications or submit a data export or account deletion request directly from their Dashboard Profile tab. For privacy inquiries or coordination assistance, contact the Manolo Fortich Municipal Health Office (MHO) at{' '}
              <span className="font-medium text-foreground">mho@manolofortich.gov.ph</span> or{' '}
              <span className="font-mono text-foreground">+63 917 802 4190</span> (New Government Center, Tankulan, Manolo Fortich, Bukidnon).
            </p>
          </section>
        </Card>
      </main>
    </div>
  )
}
