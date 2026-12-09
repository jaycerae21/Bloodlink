import { MailCheck } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'

export default function CheckEmailPage() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center bg-background px-2 py-6 sm:px-6 sm:py-12">
      <div className="my-auto w-full max-w-[432px]">
        <Card className="animate-fade-up p-5 text-left sm:p-8 lg:p-9" padding="none">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
            >
              <Logo variant="full" size="md" priority />
            </Link>
          </div>
          <div className="mt-6 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-muted text-secondary">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <SectionLabel className="mt-5">Verification</SectionLabel>
          <h1 className="mt-2 text-2xl font-bold leading-tight tracking-tight text-foreground">
            Check your email
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            We sent you a confirmation link. Please verify your email before logging in.
          </p>
          <div className="mt-6 border-t border-border pt-4">
            <Link href="/login" className={buttonStyles({ variant: 'primary', size: 'lg', className: 'w-full' })}>
              Go to login
            </Link>
          </div>
        </Card>
      </div>
    </main>
  )
}
