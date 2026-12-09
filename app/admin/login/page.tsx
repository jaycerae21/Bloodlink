import { AlertCircle, Shield } from 'lucide-react'
import Link from 'next/link'
import { adminLogin } from '@/app/auth/actions'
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
    <main className="min-h-screen bg-background text-foreground">
      <div className="grid min-h-screen lg:grid-cols-12">
        {/* Left brand bar */}
        <aside className="hidden flex-col justify-between bg-primary p-10 text-white lg:col-span-5 lg:flex xl:p-12">
          <Link href="/" className="inline-flex items-center">
            <Logo variant="white" size="md" priority />
          </Link>

          <div className="max-w-sm space-y-4">
            <SectionLabel tone="white">Operations console</SectionLabel>
            <h1 className="text-4xl font-bold tracking-tight text-white">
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
        <section className="flex flex-col justify-between px-5 py-8 sm:px-10 lg:col-span-7 lg:px-16 lg:py-10">
          <div className="mx-auto flex w-full max-w-md items-center justify-between gap-4">
            <Link href="/" className="inline-flex items-center">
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
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-3.5 py-3 text-sm text-critical"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{params.error}</span>
                </div>
              )}

              <form action={adminLogin} className="mt-6 space-y-4">
                <Input
                  name="email"
                  type="email"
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
            <Link href="/" className="font-medium text-secondary hover:underline">
              Back to home
            </Link>
            <Link href="/login" className="font-medium text-secondary hover:underline">
              Donor login
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
