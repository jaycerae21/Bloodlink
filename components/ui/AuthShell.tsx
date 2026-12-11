'use client'

import { ArrowRight, ShieldCheck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { login, signup } from '@/app/auth/actions'
import { barangays } from '@/app/barangays'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FormPendingBanner } from '@/components/ui/FormPendingBanner'
import { Input } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { cn } from '@/lib/cn'
import { warmLottieAssets } from '@/lib/preload-loader'

export type AuthMode = 'login' | 'signup'

type AuthShellProps = {
  initialMode: AuthMode
  error?: string
  success?: string
}

export function AuthShell({ initialMode, error, success }: AuthShellProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [showForgotHelp, setShowForgotHelp] = useState(false)
  const [formHeight, setFormHeight] = useState<number | undefined>(undefined)

  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const loginTabRef = useRef<HTMLButtonElement | null>(null)
  const signupTabRef = useRef<HTMLButtonElement | null>(null)
  const loginPaneRef = useRef<HTMLDivElement | null>(null)
  const signupPaneRef = useRef<HTMLDivElement | null>(null)

  const isSignup = mode === 'signup'

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return

    const currentEl = mode === 'login' ? loginPaneRef.current : signupPaneRef.current
    const targetEl = nextMode === 'login' ? loginPaneRef.current : signupPaneRef.current

    if (currentEl) {
      setFormHeight(currentEl.offsetHeight)
    }

    setMode(nextMode)

    if (typeof window !== 'undefined') {
      const targetPath = nextMode === 'login' ? '/login' : '/signup'
      window.history.replaceState(null, '', targetPath)
      if (targetEl) {
        window.requestAnimationFrame(() => {
          setFormHeight(targetEl.offsetHeight)
        })
      }
    }
  }

  useEffect(() => {
    warmLottieAssets()
  }, [])

  useEffect(() => {
    const activeEl = isSignup ? signupPaneRef.current : loginPaneRef.current
    if (!activeEl) return

    const updateHeight = () => {
      setFormHeight(activeEl.offsetHeight)
    }

    updateHeight()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateHeight)
    observer.observe(activeEl)
    return () => observer.disconnect()
  }, [isSignup])

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'End') {
      event.preventDefault()
      switchMode('signup')
      signupTabRef.current?.focus()
    } else if (event.key === 'ArrowLeft' || event.key === 'Home') {
      event.preventDefault()
      switchMode('login')
      loginTabRef.current?.focus()
    }
  }

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0]
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - touchStartRef.current.x
    const dy = touch.clientY - touchStartRef.current.y
    touchStartRef.current = null

    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0 && mode === 'login') switchMode('signup')
    if (dx > 0 && mode === 'signup') switchMode('login')
  }

  return (
    <main className="min-h-[100dvh] bg-background text-foreground">
      <div className="relative grid min-h-[100dvh] w-full overflow-x-clip lg:grid-cols-2">
        {/* Brand Panel — swaps sides smoothly on desktop */}
        <aside
          className={cn(
            'relative z-20 hidden min-h-[100dvh] flex-col justify-between overflow-hidden bg-primary p-10 text-white lg:flex lg:transition-transform lg:duration-500 lg:ease-in-out xl:p-14',
            isSignup
              ? 'lg:translate-x-full lg:border-l lg:border-border/20'
              : 'lg:translate-x-0 lg:border-r lg:border-border/20',
          )}
        >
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
              Manolo Fortich
            </span>
          </div>

          <div className="relative z-10 my-auto max-w-[270px] space-y-4 py-8 text-left xl:max-w-[310px]">
            <SectionLabel tone="white">
              {isSignup ? 'Donor registration' : 'Donor coordination network'}
            </SectionLabel>
            <h1 className="text-[clamp(1.65rem,2.4vw,2.25rem)] font-bold leading-[1.1] tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]">
              {isSignup
                ? 'Join Manolo Fortich’s verified donor registry.'
                : 'Fast, structured blood coordination when every minute counts.'}
            </h1>
            <p className="text-sm leading-relaxed text-white/95 xl:text-base">
              {isSignup
                ? 'Register once with your barangay and contact details, complete RA 10173 privacy setup, and keep your availability current.'
                : 'Sign in to update your donation availability, coordinate blood requests for local hospitals, and view community venues.'}
            </p>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/25 pt-5 text-xs text-white/95">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Protected under RA 10173 Data Privacy Act
            </span>
            <button
              type="button"
              onClick={() => switchMode(isSignup ? 'login' : 'signup')}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            >
              {isSignup ? 'Already registered? Log in' : 'New here? Sign up'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* Form Panel — centered horizontally & vertically inside its half, scrolls cleanly on short viewports */}
        <section
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={cn(
            'relative z-10 flex min-h-[100dvh] flex-col items-center bg-background px-2 py-4 sm:px-8 sm:py-8 lg:px-10 lg:py-6 lg:transition-transform lg:duration-500 lg:ease-in-out xl:px-14',
            isSignup ? 'lg:-translate-x-full' : 'lg:translate-x-0',
          )}
        >
          <div className="my-auto w-full max-w-[432px]">
            <Card className="animate-fade-up p-5 text-left sm:p-8" padding="none">
              {/* Card top: Full Logo + Location badge */}
              <div className="flex items-center justify-between gap-3">
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                >
                  <Logo variant="full" size="md" priority />
                </Link>
                <Badge variant="neutral">Manolo Fortich</Badge>
              </div>

              {/* Segmented Control */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                onKeyDown={handleTabKeyDown}
                className="relative mt-4 grid grid-cols-2 rounded-lg border border-border bg-surface-muted p-1"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md border border-border/60 bg-surface shadow-xs transition-transform duration-500 ease-in-out',
                    isSignup ? 'translate-x-full' : 'translate-x-0',
                  )}
                />
                <button
                  ref={loginTabRef}
                  id="auth-tab-login"
                  type="button"
                  role="tab"
                  aria-selected={!isSignup}
                  aria-controls="auth-panel-login"
                  tabIndex={!isSignup ? 0 : -1}
                  onClick={() => switchMode('login')}
                  className={cn(
                    'relative z-10 min-h-[44px] rounded-md px-2 py-2 text-xs font-semibold uppercase tracking-[0.1em] transition-colors focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer sm:min-h-[40px] sm:px-3',
                    !isSignup ? 'text-primary' : 'text-muted hover:text-foreground',
                  )}
                >
                  Log in
                </button>
                <button
                  ref={signupTabRef}
                  id="auth-tab-signup"
                  type="button"
                  role="tab"
                  aria-selected={isSignup}
                  aria-controls="auth-panel-signup"
                  tabIndex={isSignup ? 0 : -1}
                  onClick={() => switchMode('signup')}
                  className={cn(
                    'relative z-10 min-h-[44px] rounded-md px-2 py-2 text-xs font-semibold uppercase tracking-[0.1em] transition-colors focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer sm:min-h-[40px] sm:px-3',
                    isSignup ? 'text-primary' : 'text-muted hover:text-foreground',
                  )}
                >
                  Sign up as donor
                </button>
              </div>

              {/* Consistent Swiss Heading Block (fixed vertical anchor across mode switches) */}
              <div className="mt-5 space-y-1 text-left">
                <SectionLabel>{isSignup ? 'Donor registration' : 'Donor access'}</SectionLabel>
                <h2 className="text-2xl font-bold leading-tight tracking-tight text-foreground">
                  {isSignup ? 'Create donor account' : 'Welcome back'}
                </h2>
                <p className="text-sm leading-relaxed text-muted">
                  {isSignup
                    ? 'Register with your barangay details to coordinate blood donations.'
                    : 'Enter your registered email and password to open your dashboard.'}
                </p>
              </div>

              {/* Animated height container so Login never stretches to Signup height */}
              <div
                className="relative mt-5 overflow-hidden transition-[height] duration-500 ease-in-out"
                style={formHeight !== undefined ? { height: `${formHeight}px` } : undefined}
              >
                {/* Login Pane */}
                <div
                  ref={loginPaneRef}
                  id="auth-panel-login"
                  role="tabpanel"
                  aria-labelledby="auth-tab-login"
                  aria-hidden={isSignup}
                  inert={isSignup}
                  className={cn(
                    'transition-all duration-300 ease-in-out',
                    isSignup
                      ? 'pointer-events-none absolute inset-x-0 top-0 -translate-x-2 opacity-0'
                      : 'relative translate-x-0 opacity-100',
                  )}
                >
                  <form action={login} className="space-y-4">
                    <Input
                      name="email"
                      type="email"
                      inputMode="email"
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
                      labelAction={
                        <button
                          type="button"
                          onClick={() => setShowForgotHelp((prev) => !prev)}
                          aria-expanded={showForgotHelp}
                          tabIndex={isSignup ? -1 : 0}
                          className="rounded-xs text-xs font-medium text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      }
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      required
                      tabIndex={isSignup ? -1 : 0}
                    />

                    {showForgotHelp && (
                      <AlertBanner variant="info">
                        Password resets are handled by your Manolo Fortich BloodLink coordinator desk. Reach out to an administrator to restore access.
                      </AlertBanner>
                    )}

                    {error && !isSignup && <AlertBanner variant="error">{error}</AlertBanner>}
                    {success && !isSignup && <AlertBanner variant="success">{success}</AlertBanner>}

                    <div className="pt-1">
                      <SubmitButton
                        className="w-full"
                        size="lg"
                        pendingText="Signing in..."
                        tabIndex={isSignup ? -1 : 0}
                      >
                        Log in
                      </SubmitButton>
                      <FormPendingBanner message="Signing you in..." />
                    </div>
                  </form>
                </div>

                {/* Signup Pane */}
                <div
                  ref={signupPaneRef}
                  id="auth-panel-signup"
                  role="tabpanel"
                  aria-labelledby="auth-tab-signup"
                  aria-hidden={!isSignup}
                  inert={!isSignup}
                  className={cn(
                    'transition-all duration-300 ease-in-out',
                    !isSignup
                      ? 'pointer-events-none absolute inset-x-0 top-0 translate-x-2 opacity-0'
                      : 'relative translate-x-0 opacity-100',
                  )}
                >
                  <form action={signup} className="space-y-3">
                    <Input
                      name="full_name"
                      type="text"
                      label="Full name"
                      placeholder="Juan Dela Cruz"
                      autoComplete="name"
                      required
                      tabIndex={!isSignup ? -1 : 0}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        name="contact_number"
                        type="tel"
                        inputMode="tel"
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
                      inputMode="email"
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
                      placeholder="At least 6 characters"
                      autoComplete="new-password"
                      minLength={6}
                      hint="Use at least 6 characters with letters and numbers."
                      required
                      tabIndex={!isSignup ? -1 : 0}
                    />

                    {error && isSignup && <AlertBanner variant="error">{error}</AlertBanner>}
                    {success && isSignup && <AlertBanner variant="success">{success}</AlertBanner>}

                    <div className="pt-1">
                      <SubmitButton
                        className="w-full"
                        size="lg"
                        pendingText="Creating account..."
                        tabIndex={!isSignup ? -1 : 0}
                      >
                        Sign up as a donor
                      </SubmitButton>
                      <FormPendingBanner message="Creating your account..." />
                    </div>
                  </form>
                </div>
              </div>

              {/* Card footer: Secondary navigation & mode switch */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3.5 text-xs text-muted">
                <Link
                  href="/"
                  className="inline-flex min-h-[44px] items-center rounded-xs font-medium text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-secondary sm:min-h-0"
                >
                  Back to home
                </Link>
                <button
                  type="button"
                  onClick={() => switchMode(isSignup ? 'login' : 'signup')}
                  className="inline-flex min-h-[44px] items-center rounded-xs font-semibold text-primary underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer sm:min-h-0"
                >
                  {isSignup
                    ? 'Already have an account? Log in'
                    : 'Don’t have an account? Sign up'}
                </button>
              </div>
            </Card>
          </div>
        </section>
      </div>
    </main>
  )
}
