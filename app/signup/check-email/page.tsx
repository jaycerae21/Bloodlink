import { MailCheck } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'

export default function CheckEmailPage() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-6">
        <Logo variant="full" size="md" priority />
      </div>
      <Card className="w-full max-w-md animate-fade-up" padding="lg">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-muted text-secondary">
          <MailCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <SectionLabel className="mt-5">Verification</SectionLabel>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          Check your email
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          We sent you a confirmation link. Please verify your email before logging in.
        </p>
        <div className="mt-6 border-t border-border pt-4">
          <Link href="/login" className={buttonStyles({ variant: 'primary', className: 'w-full' })}>
            Go to login
          </Link>
        </div>
      </Card>
    </main>
  )
}
