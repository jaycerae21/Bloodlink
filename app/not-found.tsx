import Link from 'next/link'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-6">
        <Logo variant="full" size="md" priority />
      </div>
      <Card className="w-full max-w-md" padding="lg">
        <SectionLabel>Error 404</SectionLabel>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The page you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-4">
          <Link href="/" className={buttonStyles({ variant: 'primary', size: 'md' })}>
            Back to home
          </Link>
          <Link href="/login" className={buttonStyles({ variant: 'outline', size: 'md' })}>
            Donor login
          </Link>
        </div>
      </Card>
    </main>
  )
}
