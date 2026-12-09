import { Shield } from 'lucide-react'
import Link from 'next/link'
import { adminLogin } from '@/app/auth/actions'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams

  return (
    <main className="min-h-[100dvh] bg-background text-foreground">
      <div className="grid min-h-[100dvh] lg:grid-cols-12">
        {/* Left brand bar */}
        <aside className="hidden flex-col justify-between bg-primary p-10 text-white lg:col-span-5 lg:flex xl:p-12">
          <Link href="/" className="inline-flex min-h-[44px] items-center">
            <Logo variant="white" size="md" priority />
          </Link>

          <div className="max-w-sm space-y-4">
            <SectionLabel tone="white">Operations console</SectionLabel>
            <h1 className="text-[clamp(2rem,3vw,2.5rem)] font-bold tracking-tight text-white">
              BloodLink Admin Desk
            </h1>
            <p className="text-sm leading-relaxed text-white/85">
              Review incoming patient blood requests, verify registered donors, inspect barangay coverage, and dispatch SMS notifications.
            </p>
          </div>

          <div className="flex items-center gap-2 border-t border-white/20 pt-5 text-xs text-white/80">
            <Shield className="h-4 w-4" aria-hidden="true" />
            Restricted to authorized administrator accounts
          </div>
        </aside>

        {/* Form column */}
        <section className="flex min-h-[100dvh] flex-col justify-between overflow-y-auto px-4 py-6 sm:px-10 sm:py-8 lg:col-span-7 lg:px-16 lg:py-10">
          <div className="mx-auto flex w-full max-w-md items-center justify-between gap-4">
            <Link href="/" className="inline-flex min-h-[44px] items-center">
              <Logo variant="full" size="sm" priority />
            </Link>
            <Badge variant="secondary">Admin access</Badge>
          </div>

          <div className="mx-auto my-auto w-full max-w-md py-8">
            <Card className="animate-fade-up" padding="lg">
              <SectionLabel>Administrator authentication</SectionLabel>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                Admin login
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                Sign in with an account whose role is set to admin.
              </p>

              {params.error && (
                <AlertBanner variant="error" className="mt-5">
                  {params.error}
                </AlertBanner>
              )}

              <form action={adminLogin} className="mt-6 space-y-4">
                <Input
                  name="email"
                  type="email"
                  inputMode="email"
                  label="Email"
                  placeholder="admin@example.com"
                  autoComplete="email"
                  required
                />
                <Input
                  name="password"
                  type="password"
                  label="Password"
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  required
                />
                <SubmitButton
                  className="w-full"
                  size="lg"
                  pendingText="Verifying admin..."
                >
                  Admin login
                </SubmitButton>
              </form>
            </Card>
          </div>

          <div className="mx-auto flex w-full max-w-md items-center justify-between border-t border-border pt-4 text-xs text-muted">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center font-medium text-secondary hover:underline sm:min-h-0"
            >
              Back to home
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center font-medium text-secondary hover:underline sm:min-h-0"
            >
              Donor login
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
