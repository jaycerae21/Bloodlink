'use client'

import { AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { login, signup } from '@/app/auth/actions'
import { barangays } from '@/app/barangays'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { cn } from '@/lib/cn'

export type AuthMode = 'login' | 'signup'

type AuthShellProps = {
  initialMode: AuthMode
  error?: string
}

export function AuthShell({ initialMode, error }: AuthShellProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return
    setMode(nextMode)
    if (typeof window !== 'undefined') {
      const targetPath = nextMode === 'login' ? '/login' : '/signup'
      window.history.replaceState(null, '', targetPath)
    }
  }

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0]
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - touchStartRef.current.x
    const dy = touch.clientY - touchStartRef.current.y
    touchStartRef.current = null

    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0 && mode === 'login') switchMode('signup')
    if (dx > 0 && mode === 'signup') switchMode('login')
  }

  const isSignup = mode === 'signup'

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="relative grid min-h-screen w-full overflow-x-hidden lg:grid-cols-2">
        {/* Brand Panel — slides between left (login) and right (signup) on desktop */}
        <aside
          className={cn(
            'relative z-20 hidden flex-col justify-between bg-primary p-10 text-white lg:flex lg:transition-transform lg:duration-500 lg:ease-in-out xl:p-14',
            isSignup ? 'lg:translate-x-full' : 'lg:translate-x-0',
          )}
        >
          <div className="flex items-center justify-between gap-4">
            <Link href="/" className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-white">
              <Logo variant="white" size="md" priority />
            </Link>
            <span className="rounded-md border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
              Manolo Fortich
            </span>
          </div>

          <div className="my-auto max-w-lg space-y-8 py-12">
            <div className="space-y-4">
              <SectionLabel tone="white">
                {isSignup ? 'Donor registration' : 'Donor coordination network'}
              </SectionLabel>
              <h1 className="text-4xl font-bold tracking-tight text-white xl:text-5xl xl:leading-[1.08]">
                {isSignup
                  ? 'Join Manolo Fortich’s verified donor registry.'
                  : 'Fast, structured blood coordination when every minute counts.'}
              </h1>
              <p className="max-w-md text-base leading-relaxed text-white/85">
                {isSignup
                  ? 'Register once with your barangay and contact details, complete RA 10173 privacy setup, and keep your availability current.'
                  : 'Sign in to update your donation availability, coordinate blood requests for local hospitals, and view community venues.'}
              </p>
            </div>

            {/* Bento decorative tiles in palette */}
            <div className="grid grid-cols-6 gap-3">
              <div className="col-span-3 rounded-lg border border-white/20 bg-white/10 p-4 backdrop-blur-xs">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/75">
                  Coverage
                </p>
                <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-white">
                  22
                </p>
                <p className="mt-1 text-xs text-white/80">
                  Barangays mapped
                </p>
              </div>
              <div className="col-span-3 rounded-lg border border-[#00B4B7] bg-success p-4 text-[#062E2F]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#062E2F]/80">
                  Status
                </p>
                <p className="mt-2 text-lg font-bold tracking-tight">
                  Active Ready
                </p>
                <p className="mt-1 text-xs text-[#062E2F]/80">
                  SMS-linked response
                </p>
              </div>
              <div className="col-span-4 rounded-lg border border-white/20 bg-secondary p-4 text-white">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/80">
                  Partner hospitals
                </p>
                <p className="mt-1.5 text-sm font-semibold">
                  Bukidnon Provincial · Phillips Memorial · Mission Buenaventure
                </p>
              </div>
              <div className="col-span-2 flex flex-col justify-between rounded-lg border border-[#D93B00] bg-accent p-4 text-white">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/85">
                  Privacy
                </p>
                <p className="mt-2 text-xs font-semibold">RA 10173</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/20 pt-5 text-xs text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Protected under RA 10173 Data Privacy Act
            </span>
            <button
              type="button"
              onClick={() => switchMode(isSignup ? 'login' : 'signup')}
              className="inline-flex items-center gap-1 font-semibold text-white underline-offset-4 hover:underline"
            >
              {isSignup ? 'Already registered? Log in' : 'New here? Sign up'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* Form Panel — slides opposite the brand panel on desktop */}
        <section
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={cn(
            'relative z-10 flex flex-col justify-between bg-background px-5 py-8 sm:px-10 lg:px-14 lg:py-10 lg:transition-transform lg:duration-500 lg:ease-in-out',
            isSignup ? 'lg:-translate-x-full' : 'lg:translate-x-0',
          )}
        >
          {/* Top header with Logo above the form */}
          <div className="mx-auto flex w-full max-w-md items-center justify-between gap-4">
            <Link href="/" className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-secondary">
              <Logo variant="full" size="sm" priority />
            </Link>
            <Badge variant="neutral">Manolo Fortich</Badge>
          </div>

          <div className="mx-auto my-auto w-full max-w-md py-8">
            {/* Segmented Login / Sign up toggle with sliding indicator */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="relative mb-6 grid grid-cols-2 rounded-lg border border-border bg-surface-muted p-1"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-surface shadow-xs transition-transform duration-300 ease-in-out',
                  isSignup ? 'translate-x-full' : 'translate-x-0',
                )}
              />
              <button
                type="button"
                role="tab"
                aria-selected={!isSignup}
                onClick={() => switchMode('login')}
                className={cn(
                  'relative z-10 rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer',
                  !isSignup ? 'text-primary' : 'text-muted hover:text-foreground',
                )}
              >
                Log in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isSignup}
                onClick={() => switchMode('signup')}
                className={cn(
                  'relative z-10 rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer',
                  isSignup ? 'text-primary' : 'text-muted hover:text-foreground',
                )}
              >
                Sign up as a donor
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-3.5 py-3 text-sm text-critical"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Sliding / crossfading forms container */}
            <div className="overflow-hidden rounded-lg border border-border bg-surface p-6 shadow-xs sm:p-7">
              <div
                className="flex w-[200%] transition-transform duration-500 ease-in-out"
                style={{
                  transform: isSignup ? 'translateX(-50%)' : 'translateX(0%)',
                }}
              >
                {/* Login Form Pane */}
                <div
                  aria-hidden={isSignup}
                  className={cn(
                    'w-1/2 shrink-0 pr-0.5 transition-opacity duration-300',
                    isSignup ? 'pointer-events-none opacity-0' : 'opacity-100',
                  )}
                >
                  <SectionLabel>Donor portal</SectionLabel>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                    Welcome back
                  </h2>
                  <p className="mt-1.5 text-sm text-muted">
                    Enter your registered email and password to open your dashboard.
                  </p>

                  <form action={login} className="mt-6 space-y-4">
                    <Input
                      name="email"
                      type="email"
                      label="Email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      tabIndex={isSignup ? -1 : 0}
                    />
                    <Input
                      name="password"
                      type="password"
                      label="Password"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                      tabIndex={isSignup ? -1 : 0}
                    />
                    <SubmitButton
                      className="w-full"
                      size="lg"
                      pendingText="Signing in..."
                      tabIndex={isSignup ? -1 : 0}
                    >
                      Log in
                    </SubmitButton>
                  </form>
                </div>

                {/* Signup Form Pane */}
                <div
                  aria-hidden={!isSignup}
                  className={cn(
                    'w-1/2 shrink-0 pl-0.5 transition-opacity duration-300',
                    !isSignup ? 'pointer-events-none opacity-0' : 'opacity-100',
                  )}
                >
                  <SectionLabel>New donor</SectionLabel>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                    Donor registration
                  </h2>
                  <p className="mt-1.5 text-sm text-muted">
                    Create your account to help coordinate blood donations in Manolo Fortich.
                  </p>

                  <form action={signup} className="mt-5 space-y-3.5">
                    <Input
                      name="full_name"
                      type="text"
                      label="Full name"
                      placeholder="Juan Dela Cruz"
                      autoComplete="name"
                      required
                      tabIndex={!isSignup ? -1 : 0}
                    />
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Input
                        name="contact_number"
                        type="tel"
                        label="Contact number"
                        placeholder="09XXXXXXXXX"
                        autoComplete="tel"
                        required
                        tabIndex={!isSignup ? -1 : 0}
                      />
                      <Select
                        name="barangay"
                        label="Barangay"
                        defaultValue=""
                        required
                        tabIndex={!isSignup ? -1 : 0}
                      >
                        <option value="" disabled>
                          Select barangay
                        </option>
                        {barangays.map((barangay) => (
                          <option key={barangay} value={barangay}>
                            {barangay}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <Input
                      name="email"
                      type="email"
                      label="Email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      tabIndex={!isSignup ? -1 : 0}
                    />
                    <Input
                      name="password"
                      type="password"
                      label="Password"
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      minLength={6}
                      required
                      tabIndex={!isSignup ? -1 : 0}
                    />
                    <SubmitButton
                      className="w-full"
                      size="lg"
                      pendingText="Creating account..."
                      tabIndex={!isSignup ? -1 : 0}
                    >
                      Sign up as a donor
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-muted lg:hidden">
              Swipe left or right to switch between Log in and Sign up.
            </p>
          </div>

          <div className="mx-auto flex w-full max-w-md items-center justify-between border-t border-border pt-4 text-xs text-muted">
            <Link href="/" className="font-medium text-secondary hover:underline">
              Back to home
            </Link>
            <Link href="/admin/login" className="font-medium text-secondary hover:underline">
              Administrator login
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
