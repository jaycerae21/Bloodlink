import { Shield } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { adminLogin } from '@/app/auth/actions'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FormPendingBanner } from '@/components/ui/FormPendingBanner'
import { Input } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { RouteToast, type RouteToastItem } from '@/components/ui/Toast'
import { getOptionalSessionContext } from '@/lib/auth'
import { UNDETERMINED_ROLE_ERROR } from '@/lib/roles'

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const ctx = await getOptionalSessionContext({ checkMfa: true })
  if (ctx?.destination) {
    redirect(ctx.destination)
  }

  const params = await searchParams
  const resolvedError =
    params.error ?? (ctx && ctx.role === null ? UNDETERMINED_ROLE_ERROR : undefined)

  return (
    <main className="min-h-[100dvh] bg-background text-foreground">
      <div className="grid min-h-[100dvh] w-full lg:grid-cols-2">
        {/* Left brand panel matching donor AuthShell proportions */}
        <aside className="relative hidden min-h-[100dvh] flex-col justify-between overflow-hidden bg-primary p-10 text-white lg:flex lg:border-r lg:border-border/20 xl:p-14">
          <Image
            src="/auth-grid-bg.png"
            alt=""
            fill
            priority
            sizes="50vw"
            aria-hidden="true"
            className="pointer-events-none select-none object-cover object-right-bottom"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/95 via-primary/70 via-55% to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#6E1212]/95 via-[#8B1A1A]/75 to-transparent"
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-white"
            >
              <Logo variant="white" size="md" priority />
            </Link>
            <span className="rounded-md border border-white/30 bg-primary/80 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-xs">
              Operations
            </span>
          </div>

          <div className="relative z-10 my-auto max-w-[280px] space-y-4 py-8 text-left xl:max-w-[320px]">
            <SectionLabel tone="white">Operations console</SectionLabel>
            <h1 className="text-[clamp(1.65rem,2.4vw,2.25rem)] font-bold leading-[1.1] tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]">
              BloodLink Admin Desk
            </h1>
            <p className="text-sm leading-relaxed text-white/95 xl:text-base">
              Review incoming patient blood requests, verify registered donors, inspect barangay coverage, and dispatch SMS notifications.
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-2 border-t border-white/25 pt-5 text-xs text-white/95">
            <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
            Restricted to authorized administrator accounts
          </div>
        </aside>

        {/* Form half */}
        <section className="flex min-h-[100dvh] flex-col items-center bg-background px-2 py-4 sm:px-8 sm:py-10 lg:p-10 xl:p-14">
          <div className="my-auto w-full max-w-[432px]">
            <Card className="animate-fade-up p-5 text-left sm:p-8 lg:p-9" padding="none">
              <div className="flex items-center justify-between gap-3">
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  <Logo variant="full" size="md" priority />
                </Link>
                <Badge variant="secondary">Admin access</Badge>
              </div>

              <div className="mt-6 space-y-1.5 text-left">
                <SectionLabel>Administrator authentication</SectionLabel>
                <h2 className="text-2xl font-bold leading-tight tracking-tight text-foreground">
                  Admin login
                </h2>
                <p className="text-sm leading-relaxed text-muted">
                  Sign in with an account whose role is set to admin.
                </p>
              </div>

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

                <div className="pt-1">
                  <RouteToast
                    items={
                      resolvedError
                        ? ([
                            {
                              id: `admin-login-err:${resolvedError}`,
                              variant: 'error',
                              title: 'Sign-in failed',
                              message: resolvedError,
                            },
                          ] satisfies RouteToastItem[])
                        : []
                    }
                  />
                  <SubmitButton
                    className="w-full"
                    size="lg"
                    pendingText="Verifying admin..."
                  >
                    Admin login
                  </SubmitButton>
                  <FormPendingBanner message="Signing you in..." />
                </div>
              </form>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted">
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center rounded-xs font-medium text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-secondary sm:min-h-0"
                >
                  Back to home
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded-xs font-semibold text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-secondary sm:min-h-0"
                >
                  Donor login
                </Link>
              </div>
            </Card>
          </div>
        </section>
      </div>
    </main>
  )
}
