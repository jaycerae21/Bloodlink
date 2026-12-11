'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card } from '@/components/ui/Card'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'

export default function AppErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[AppErrorBoundary]', error.digest ?? error.message)
  }, [error])

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-6">
        <Logo variant="full" size="md" priority />
      </div>
      <Card className="w-full max-w-md" padding="lg">
        <SectionLabel>Unexpected error</SectionLabel>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          We could not complete that request right now. Please try again or return to the home page.
        </p>
        <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-4">
          <Button type="button" onClick={reset} size="md">
            Try again
          </Button>
          <Link href="/" className={buttonStyles({ variant: 'outline', size: 'md' })}>
            Back to home
          </Link>
        </div>
      </Card>
    </main>
  )
}
