'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useFormStatus } from 'react-dom'
import { login, signup } from '@/app/auth/actions'
import { barangays } from '@/app/barangays'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { AuthBrandPanel } from '@/components/ui/AuthBrandPanel'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FormPendingBanner } from '@/components/ui/FormPendingBanner'
import { Input } from '@/components/ui/Input'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { RouteToast, type RouteToastItem } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { warmLottieAssets } from '@/lib/preload-loader'

export type AuthMode = 'login' | 'signup' | 'non_donor'
type RegistrationMode = 'signup' | 'non_donor'

/**
 * Tunable Two-Half Interchange Transition Constants
 * - Desktop & tablet (>= 768px):
 *   - Login <-> Signup/Non-Donor: opening half slides UP (0% -> -100%) to reveal the target form,
 *     while closing half slides DOWN (-100% -> 0%) staggered by staggerMs to cover the previous form.
 *   - Signup <-> Non-Donor (same half): synchronized shutter closes DOWN (-100% -> 0%), swaps form
 *     and brand panel copy, and opens UP (0% -> -100%).
 * - Mobile (< 768px): single-column card shutter comes DOWN (-100% -> 0%), swaps form, and opens UP (0% -> -100%).
 */
export const AUTH_INTERCHANGE_CONFIG = {
  panelDurationMs: 700,
  staggerMs: 70,
  easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
  hiddenOffsetPct: -100,
  mobileCloseDurationMs: 330,
  mobileOpenDurationMs: 370,
  mobileEasing: 'cubic-bezier(0.65, 0, 0.35, 1)',
  reducedMotionCrossfadeMs: 150,
  containerBgClass: 'bg-brand-art',
} as const

type SwapPhase = 'idle' | 'swapping' | 'reduced-fading'

type AuthShellProps = {
  initialMode: AuthMode
  error?: string
  success?: string
}

const MODE_ORDER: readonly AuthMode[] = ['login', 'signup', 'non_donor']

function modeToUrl(mode: AuthMode): string {
  if (mode === 'login') return '/login'
  if (mode === 'non_donor') return '/signup?type=non-donor'
  return '/signup'
}

function urlToMode(loc: Location): AuthMode {
  if (loc.pathname === '/login') return 'login'
  if (loc.pathname === '/signup/non-donor') return 'non_donor'
  const typeParam = new URLSearchParams(loc.search).get('type')
  if (typeParam === 'non-donor' || typeParam === 'non_donor') return 'non_donor'
  return 'signup'
}

function modeAnnouncement(mode: AuthMode): string {
  if (mode === 'login') return 'Log in form'
  if (mode === 'non_donor') return 'Non-donor sign up form'
  return 'Donor sign up form'
}

function PendingSubmitWatcher({
  onChange,
}: {
  onChange: (pending: boolean) => void
}) {
  const { pending } = useFormStatus()

  useEffect(() => {
    const id = window.requestAnimationFrame(() => onChange(pending))
    return () => window.cancelAnimationFrame(id)
  }, [pending, onChange])

  return null
}

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function getReducedMotionSnapshot() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function subscribeSplitLayout(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia('(min-width: 768px) and (min-height: 520px)')
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function getSplitLayoutSnapshot() {
  if (typeof window === 'undefined' || !window.matchMedia) return true
  return window.matchMedia('(min-width: 768px) and (min-height: 520px)').matches
}

type SegmentedToggleProps = {
  cardPrefix: 'login' | 'signup'
  selectedMode: AuthMode
  isActive: boolean
  isSubmitting: boolean
  transitionDurationMs: number
  loginTabRef: React.RefObject<HTMLButtonElement | null>
  signupTabRef: React.RefObject<HTMLButtonElement | null>
  nonDonorTabRef: React.RefObject<HTMLButtonElement | null>
  onSelect: (mode: AuthMode) => void
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void
}

function SegmentedToggle({
  cardPrefix,
  selectedMode,
  isActive,
  isSubmitting,
  transitionDurationMs,
  loginTabRef,
  signupTabRef,
  nonDonorTabRef,
  onSelect,
  onKeyDown,
}: SegmentedToggleProps) {
  const pillTranslateClass =
    selectedMode === 'login'
      ? 'translate-x-0'
      : selectedMode === 'signup'
        ? 'translate-x-full'
        : 'translate-x-[200%]'

  return (
    <div
      role="tablist"
      aria-label="Authentication mode"
      onKeyDown={onKeyDown}
      className="relative grid grid-cols-3 rounded-lg border border-border bg-surface-muted p-1"
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-md border border-border/60 bg-surface shadow-xs transition-transform ease-in-out',
          pillTranslateClass,
        )}
        style={{ transitionDuration: `${transitionDurationMs}ms` }}
      />
      <button
        ref={loginTabRef}
        id={`auth-${cardPrefix}-tab-login`}
        type="button"
        role="tab"
        aria-selected={selectedMode === 'login'}
        aria-controls="auth-panel-login"
        tabIndex={isActive && selectedMode === 'login' ? 0 : -1}
        disabled={isSubmitting}
        onClick={() => onSelect('login')}
        className={cn(
          'relative z-10 min-h-[44px] rounded-md px-1 py-1.5 text-center text-[11px] font-semibold uppercase leading-tight tracking-[0.04em] transition-colors focus-visible:outline-2 focus-visible:outline-secondary disabled:opacity-50 cursor-pointer sm:px-2 sm:text-xs sm:tracking-[0.07em]',
          selectedMode === 'login' ? 'text-primary' : 'text-muted hover:text-foreground',
        )}
      >
        Log in
      </button>
      <button
        ref={signupTabRef}
        id={`auth-${cardPrefix}-tab-signup`}
        type="button"
        role="tab"
        aria-selected={selectedMode === 'signup'}
        aria-controls="auth-panel-signup"
        tabIndex={isActive && selectedMode === 'signup' ? 0 : -1}
        disabled={isSubmitting}
        onClick={() => onSelect('signup')}
        className={cn(
          'relative z-10 min-h-[44px] rounded-md px-1 py-1.5 text-center text-[11px] font-semibold uppercase leading-tight tracking-[0.04em] transition-colors focus-visible:outline-2 focus-visible:outline-secondary disabled:opacity-50 cursor-pointer sm:px-2 sm:text-xs sm:tracking-[0.07em]',
          selectedMode === 'signup' ? 'text-primary' : 'text-muted hover:text-foreground',
        )}
      >
        Sign up as donor
      </button>
      <button
        ref={nonDonorTabRef}
        id={`auth-${cardPrefix}-tab-nondonor`}
        type="button"
        role="tab"
        aria-selected={selectedMode === 'non_donor'}
        aria-controls="auth-panel-nondonor"
        tabIndex={isActive && selectedMode === 'non_donor' ? 0 : -1}
        disabled={isSubmitting}
        onClick={() => onSelect('non_donor')}
        className={cn(
          'relative z-10 min-h-[44px] rounded-md px-1 py-1.5 text-center text-[11px] font-semibold uppercase leading-tight tracking-[0.04em] transition-colors focus-visible:outline-2 focus-visible:outline-secondary disabled:opacity-50 cursor-pointer sm:px-2 sm:text-xs sm:tracking-[0.07em]',
          selectedMode === 'non_donor' ? 'text-primary' : 'text-muted hover:text-foreground',
        )}
      >
        Non-Donor
      </button>
    </div>
  )
}

export function AuthShell({ initialMode, error, success }: AuthShellProps) {
  const initialRegMode: RegistrationMode =
    initialMode === 'non_donor' ? 'non_donor' : 'signup'

  const [selectedMode, setSelectedMode] = useState<AuthMode>(initialMode)
  const [activeMode, setActiveMode] = useState<AuthMode>(initialMode)
  const [displayMode, setDisplayMode] = useState<AuthMode>(initialMode)
  const [displayRegMode, setDisplayRegMode] = useState<RegistrationMode>(initialRegMode)
  const [rightBrandMode, setRightBrandMode] = useState<RegistrationMode>(initialRegMode)
  const [mobileShutterCovered, setMobileShutterCovered] = useState(false)
  const [sameSideShuttersCovered, setSameSideShuttersCovered] = useState(false)
  const [phase, setPhase] = useState<SwapPhase>('idle')
  const [showForgotHelp, setShowForgotHelp] = useState(false)
  const [loginPending, setLoginPending] = useState(false)
  const [signupPending, setSignupPending] = useState(false)
  const isSubmitting = loginPending || signupPending
  const [announcement, setAnnouncement] = useState('')

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  )
  const hasSplitPanel = useSyncExternalStore(
    subscribeSplitLayout,
    getSplitLayoutSnapshot,
    () => true,
  )

  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const gridRef = useRef<HTMLDivElement | null>(null)

  const loginCardLoginTabRef = useRef<HTMLButtonElement | null>(null)
  const loginCardSignupTabRef = useRef<HTMLButtonElement | null>(null)
  const loginCardNonDonorTabRef = useRef<HTMLButtonElement | null>(null)
  const signupCardLoginTabRef = useRef<HTMLButtonElement | null>(null)
  const signupCardSignupTabRef = useRef<HTMLButtonElement | null>(null)
  const signupCardNonDonorTabRef = useRef<HTMLButtonElement | null>(null)

  const loginHeadingRef = useRef<HTMLHeadingElement | null>(null)
  const signupHeadingRef = useRef<HTMLHeadingElement | null>(null)

  // Red panel layers: Log in red panel lives on LEFT half; Registration red panel lives on RIGHT half
  const loginPanelLayerRef = useRef<HTMLDivElement | null>(null)
  const signupPanelLayerRef = useRef<HTMLDivElement | null>(null)

  // Shutters for mobile and same-half (donor <-> non-donor) desktop swaps
  const loginMobileShutterRef = useRef<HTMLDivElement | null>(null)
  const signupMobileShutterRef = useRef<HTMLDivElement | null>(null)
  const rightBrandShutterRef = useRef<HTMLDivElement | null>(null)

  const activeModeRef = useRef<AuthMode>(initialMode)
  const phaseRef = useRef<SwapPhase>('idle')
  const pendingHistoryRef = useRef<AuthMode | null>(null)
  const cleanupTransitionRef = useRef<(() => void) | null>(null)
  const runTransitionRef = useRef<
    ((fromMode: AuthMode, toMode: AuthMode, moveFocus: boolean) => void) | null
  >(null)

  useEffect(() => {
    warmLottieAssets()
    return () => {
      cleanupTransitionRef.current?.()
    }
  }, [])

  const runInterchangeTransition = useCallback(
    (fromMode: AuthMode, toMode: AuthMode, moveFocus: boolean) => {
      cleanupTransitionRef.current?.()
      cleanupTransitionRef.current = null

      const preferReduced = reducedMotion || getReducedMotionSnapshot()
      const timers: number[] = []
      const animations: Animation[] = []
      let rafId = 0

      const fromSide = fromMode === 'login' ? 'login' : 'reg'
      const toSide = toMode === 'login' ? 'login' : 'reg'
      const toRegMode: RegistrationMode = toMode === 'non_donor' ? 'non_donor' : 'signup'

      const openingPanel =
        fromSide === 'login' ? loginPanelLayerRef.current : signupPanelLayerRef.current
      const closingPanel =
        toSide === 'login' ? loginPanelLayerRef.current : signupPanelLayerRef.current

      const fromShutter =
        fromSide === 'login'
          ? loginMobileShutterRef.current
          : signupMobileShutterRef.current
      const toShutter =
        toSide === 'login'
          ? loginMobileShutterRef.current
          : signupMobileShutterRef.current
      const rightShutter = rightBrandShutterRef.current

      const isSplitView = getSplitLayoutSnapshot()

      const finishTransition = () => {
        if (rafId) window.cancelAnimationFrame(rafId)
        for (const anim of animations) {
          try {
            anim.cancel()
          } catch {
            // ignore
          }
        }
        if (fromSide !== toSide) {
          if (openingPanel) {
            openingPanel.style.willChange = 'auto'
            openingPanel.style.transform = `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`
          }
          if (closingPanel) {
            closingPanel.style.willChange = 'auto'
            closingPanel.style.transform = 'translateY(0%)'
          }
        }
        if (fromShutter) {
          fromShutter.style.willChange = 'auto'
          fromShutter.style.transform = `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`
        }
        if (toShutter) {
          toShutter.style.willChange = 'auto'
          toShutter.style.transform = `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`
        }
        if (rightShutter) {
          rightShutter.style.willChange = 'auto'
          rightShutter.style.transform = `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`
        }
        if (gridRef.current) {
          gridRef.current.style.opacity = '1'
        }

        activeModeRef.current = toMode
        phaseRef.current = 'idle'
        setMobileShutterCovered(false)
        setSameSideShuttersCovered(false)
        setDisplayMode(toMode)
        if (toSide === 'reg') {
          setDisplayRegMode(toRegMode)
          setRightBrandMode(toRegMode)
        }
        setActiveMode(toMode)
        setSelectedMode(toMode)
        setPhase('idle')
        setAnnouncement(modeAnnouncement(toMode))
        cleanupTransitionRef.current = null

        if (moveFocus) {
          window.requestAnimationFrame(() => {
            const targetHeading =
              toSide === 'reg' ? signupHeadingRef.current : loginHeadingRef.current
            targetHeading?.focus({ preventScroll: true })
          })
        }

        const pendingPathMode = pendingHistoryRef.current
        if (pendingPathMode && pendingPathMode !== toMode) {
          pendingHistoryRef.current = null
          setSelectedMode(pendingPathMode)
          runTransitionRef.current?.(toMode, pendingPathMode, false)
        } else {
          pendingHistoryRef.current = null
        }
      }

      cleanupTransitionRef.current = () => {
        if (rafId) window.cancelAnimationFrame(rafId)
        for (const id of timers) window.clearTimeout(id)
        for (const anim of animations) {
          try {
            anim.cancel()
          } catch {
            // ignore
          }
        }
        if (openingPanel) openingPanel.style.willChange = 'auto'
        if (closingPanel) closingPanel.style.willChange = 'auto'
        if (fromShutter) fromShutter.style.willChange = 'auto'
        if (toShutter) toShutter.style.willChange = 'auto'
        if (rightShutter) rightShutter.style.willChange = 'auto'
      }

      // Update registration form/brand copy right away when coming from Login
      if (fromSide === 'login' && toSide === 'reg') {
        setDisplayRegMode(toRegMode)
        setRightBrandMode(toRegMode)
      }

      if (preferReduced) {
        phaseRef.current = 'reduced-fading'
        setPhase('reduced-fading')
        const totalMs = AUTH_INTERCHANGE_CONFIG.reducedMotionCrossfadeMs
        const halfMs = Math.round(totalMs / 2)
        const root = gridRef.current

        if (root && typeof root.animate === 'function') {
          animations.push(
            root.animate([{ opacity: 1 }, { opacity: 0 }], {
              duration: halfMs,
              easing: 'linear',
              fill: 'forwards',
            }),
          )
        }

        timers.push(
          window.setTimeout(() => {
            setDisplayMode(toMode)
            if (toSide === 'reg') {
              setDisplayRegMode(toRegMode)
              setRightBrandMode(toRegMode)
            }
            setActiveMode(toMode)
            if (root && typeof root.animate === 'function') {
              animations.push(
                root.animate([{ opacity: 0 }, { opacity: 1 }], {
                  duration: halfMs,
                  easing: 'linear',
                  fill: 'forwards',
                }),
              )
            }
          }, halfMs),
        )

        timers.push(window.setTimeout(finishTransition, totalMs))
        return
      }

      phaseRef.current = 'swapping'
      setPhase('swapping')

      if (
        isSplitView &&
        fromSide !== toSide &&
        openingPanel &&
        closingPanel &&
        typeof openingPanel.animate === 'function'
      ) {
        const { panelDurationMs, staggerMs, easing, hiddenOffsetPct } =
          AUTH_INTERCHANGE_CONFIG
        const totalMs = panelDurationMs + staggerMs

        openingPanel.style.willChange = 'transform'
        closingPanel.style.willChange = 'transform'
        closingPanel.style.transform = `translateY(${hiddenOffsetPct}%)`

        animations.push(
          openingPanel.animate(
            [
              { transform: 'translateY(0%)' },
              { transform: `translateY(${hiddenOffsetPct}%)` },
            ],
            {
              duration: panelDurationMs,
              delay: 0,
              easing,
              fill: 'forwards',
            },
          ),
        )

        animations.push(
          closingPanel.animate(
            [
              { transform: `translateY(${hiddenOffsetPct}%)` },
              { transform: 'translateY(0%)' },
            ],
            {
              duration: panelDurationMs,
              delay: staggerMs,
              easing,
              fill: 'forwards',
            },
          ),
        )

        timers.push(window.setTimeout(finishTransition, totalMs))
        return
      }

      // Desktop same-half swap (Donor Signup <-> Non-Donor Signup) via synchronized shutters
      if (
        isSplitView &&
        fromSide === 'reg' &&
        toSide === 'reg' &&
        fromShutter &&
        rightShutter &&
        typeof fromShutter.animate === 'function'
      ) {
        const {
          mobileCloseDurationMs,
          mobileOpenDurationMs,
          mobileEasing,
          hiddenOffsetPct,
        } = AUTH_INTERCHANGE_CONFIG
        const totalMs = mobileCloseDurationMs + mobileOpenDurationMs

        fromShutter.style.willChange = 'transform'
        rightShutter.style.willChange = 'transform'

        animations.push(
          fromShutter.animate(
            [
              { transform: `translateY(${hiddenOffsetPct}%)` },
              { transform: 'translateY(0%)' },
            ],
            {
              duration: mobileCloseDurationMs,
              easing: mobileEasing,
              fill: 'forwards',
            },
          ),
        )
        animations.push(
          rightShutter.animate(
            [
              { transform: `translateY(${hiddenOffsetPct}%)` },
              { transform: 'translateY(0%)' },
            ],
            {
              duration: mobileCloseDurationMs,
              easing: mobileEasing,
              fill: 'forwards',
            },
          ),
        )

        timers.push(
          window.setTimeout(() => {
            setSameSideShuttersCovered(true)
            setDisplayRegMode(toRegMode)
            setRightBrandMode(toRegMode)
            setDisplayMode(toMode)
            rafId = window.requestAnimationFrame(() => {
              animations.push(
                fromShutter.animate(
                  [
                    { transform: 'translateY(0%)' },
                    { transform: `translateY(${hiddenOffsetPct}%)` },
                  ],
                  {
                    duration: mobileOpenDurationMs,
                    easing: mobileEasing,
                    fill: 'forwards',
                  },
                ),
              )
              animations.push(
                rightShutter.animate(
                  [
                    { transform: 'translateY(0%)' },
                    { transform: `translateY(${hiddenOffsetPct}%)` },
                  ],
                  {
                    duration: mobileOpenDurationMs,
                    easing: mobileEasing,
                    fill: 'forwards',
                  },
                ),
              )
            })
          }, mobileCloseDurationMs),
        )

        timers.push(window.setTimeout(finishTransition, totalMs))
        return
      }

      // Mobile (< 768px or short landscape): single-column red card shutter comes DOWN, swaps form, moves UP
      const {
        mobileCloseDurationMs,
        mobileOpenDurationMs,
        mobileEasing,
        hiddenOffsetPct,
      } = AUTH_INTERCHANGE_CONFIG
      const mobileTotalMs = mobileCloseDurationMs + mobileOpenDurationMs

      if (fromShutter && toShutter && typeof fromShutter.animate === 'function') {
        fromShutter.style.willChange = 'transform'
        toShutter.style.willChange = 'transform'

        animations.push(
          fromShutter.animate(
            [
              { transform: `translateY(${hiddenOffsetPct}%)` },
              { transform: 'translateY(0%)' },
            ],
            {
              duration: mobileCloseDurationMs,
              easing: mobileEasing,
              fill: 'forwards',
            },
          ),
        )

        timers.push(
          window.setTimeout(() => {
            setMobileShutterCovered(true)
            setDisplayMode(toMode)
            if (toSide === 'reg') {
              setDisplayRegMode(toRegMode)
              setRightBrandMode(toRegMode)
            }
            rafId = window.requestAnimationFrame(() => {
              animations.push(
                toShutter.animate(
                  [
                    { transform: 'translateY(0%)' },
                    { transform: `translateY(${hiddenOffsetPct}%)` },
                  ],
                  {
                    duration: mobileOpenDurationMs,
                    easing: mobileEasing,
                    fill: 'forwards',
                  },
                ),
              )
            })
          }, mobileCloseDurationMs),
        )
      } else {
        timers.push(
          window.setTimeout(() => {
            setDisplayMode(toMode)
            if (toSide === 'reg') {
              setDisplayRegMode(toRegMode)
              setRightBrandMode(toRegMode)
            }
          }, mobileCloseDurationMs),
        )
      }

      timers.push(window.setTimeout(finishTransition, mobileTotalMs))
    },
    [reducedMotion],
  )

  useEffect(() => {
    runTransitionRef.current = runInterchangeTransition
  }, [runInterchangeTransition])

  const switchMode = useCallback(
    (
      nextMode: AuthMode,
      options?: { skipHistory?: boolean; moveFocus?: boolean },
    ) => {
      if (isSubmitting) return

      if (phaseRef.current !== 'idle') {
        if (options?.skipHistory) {
          pendingHistoryRef.current = nextMode
        }
        return
      }

      if (nextMode === activeModeRef.current) return

      setSelectedMode(nextMode)

      if (typeof window !== 'undefined' && !options?.skipHistory) {
        const targetUrl = modeToUrl(nextMode)
        const currentUrl = `${window.location.pathname}${window.location.search}`
        if (currentUrl !== targetUrl) {
          window.history.replaceState(null, '', targetUrl)
        }
      }

      runInterchangeTransition(
        activeModeRef.current,
        nextMode,
        Boolean(options?.moveFocus),
      )
    },
    [isSubmitting, runInterchangeTransition],
  )

  // Keep state synced if the browser navigates back/forward mid-session
  useEffect(() => {
    const onPopState = () => {
      const pathMode = urlToMode(window.location)
      switchMode(pathMode, { skipHistory: true })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [switchMode])

  const isTransitioning = phase !== 'idle'
  const isSignupFormActive = !isTransitioning && activeMode !== 'login'
  const isLoginFormActive = !isTransitioning && activeMode === 'login'
  const isNonDonorReg = displayRegMode === 'non_donor'

  const desktopTotalMs =
    AUTH_INTERCHANGE_CONFIG.panelDurationMs + AUTH_INTERCHANGE_CONFIG.staggerMs
  const mobileTotalMs =
    AUTH_INTERCHANGE_CONFIG.mobileCloseDurationMs +
    AUTH_INTERCHANGE_CONFIG.mobileOpenDurationMs
  const totalSegmentDurationMs = reducedMotion
    ? AUTH_INTERCHANGE_CONFIG.reducedMotionCrossfadeMs
    : hasSplitPanel
      ? desktopTotalMs
      : mobileTotalMs

  const focusTabForMode = (mode: AuthMode, isOnRegCard: boolean) => {
    if (isOnRegCard) {
      if (mode === 'login') signupCardLoginTabRef.current?.focus()
      else if (mode === 'signup') signupCardSignupTabRef.current?.focus()
      else signupCardNonDonorTabRef.current?.focus()
    } else {
      if (mode === 'login') loginCardLoginTabRef.current?.focus()
      else if (mode === 'signup') loginCardSignupTabRef.current?.focus()
      else loginCardNonDonorTabRef.current?.focus()
    }
  }

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (isSubmitting || isTransitioning) return
    const currentIdx = MODE_ORDER.indexOf(activeMode)
    const isOnRegCard = activeMode !== 'login'

    let targetMode: AuthMode | null = null
    if (event.key === 'ArrowRight') {
      targetMode = MODE_ORDER[(currentIdx + 1) % MODE_ORDER.length]
    } else if (event.key === 'ArrowLeft') {
      targetMode = MODE_ORDER[(currentIdx - 1 + MODE_ORDER.length) % MODE_ORDER.length]
    } else if (event.key === 'Home') {
      targetMode = MODE_ORDER[0]
    } else if (event.key === 'End') {
      targetMode = MODE_ORDER[MODE_ORDER.length - 1]
    }

    if (!targetMode) return
    event.preventDefault()
    switchMode(targetMode, { moveFocus: true })
    focusTabForMode(targetMode, isOnRegCard)
  }

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0]
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current || isSubmitting || isTransitioning) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - touchStartRef.current.x
    const dy = touch.clientY - touchStartRef.current.y
    touchStartRef.current = null

    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    const idx = MODE_ORDER.indexOf(selectedMode)
    if (dx < 0 && idx < MODE_ORDER.length - 1) {
      switchMode(MODE_ORDER[idx + 1], { moveFocus: true })
    } else if (dx > 0 && idx > 0) {
      switchMode(MODE_ORDER[idx - 1], { moveFocus: true })
    }
  }

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (isTransitioning) {
      event.preventDefault()
    }
  }

  const showLeftShutterDesktop =
    isTransitioning && activeMode !== 'login' && selectedMode !== 'login'

  return (
    <main
      data-auth-swap-phase={phase}
      className="min-h-[100dvh] bg-background text-foreground"
    >
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <RouteToast
        items={[
          ...(error
            ? [
                {
                  id: `auth-err:${error}`,
                  variant: 'error' as const,
                  title:
                    activeMode !== 'login' ? 'Could not create account' : 'Sign-in failed',
                  message: error,
                },
              ]
            : []),
          ...(success
            ? [
                {
                  id: `auth-ok:${success}`,
                  variant: 'success' as const,
                  title: 'Account notice',
                  message: success,
                },
              ]
            : []),
        ] satisfies RouteToastItem[]}
      />

      <div ref={gridRef} className="auth-split-grid">
        {/* LEFT HALF: Registration form (Donor or Non-Donor base) + Log in red panel (overlay) */}
        <div
          data-auth-half="left"
          data-mobile-hidden={displayMode === 'login' ? 'true' : 'false'}
          className="auth-half auth-half-left relative min-h-[100dvh] overflow-hidden md:h-[100dvh] md:border-r md:border-border"
        >
          {/* Base Layer: Registration form */}
          <section
            aria-hidden={!isSignupFormActive}
            inert={!isSignupFormActive}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative z-[1] h-full min-h-[100dvh] overflow-y-auto bg-background px-4 sm:px-8 md:h-full md:min-h-0 md:px-8 lg:px-10 xl:px-12"
          >
            <div className="flex min-h-full flex-col py-6">
              <div className="my-auto mx-auto w-full max-w-[460px]">
                <Card
                  className="animate-fade-up relative overflow-hidden p-5 text-left sm:p-6"
                  padding="none"
                >
                  {/* Card shutter (mobile swaps + desktop donor<->non_donor swap) */}
                  <div
                    ref={signupMobileShutterRef}
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute inset-0 z-[15]',
                      !showLeftShutterDesktop && 'auth-mobile-shutter',
                      AUTH_INTERCHANGE_CONFIG.containerBgClass,
                      !isTransitioning && 'invisible',
                    )}
                    style={{
                      transform:
                        (mobileShutterCovered && displayMode !== 'login') ||
                        sameSideShuttersCovered
                          ? 'translateY(0%)'
                          : `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`,
                    }}
                  />

                  {/* Logo & Tag shown only on mobile where red panel is hidden */}
                  <div className="mb-4 flex items-center justify-between gap-3 md:hidden">
                    <Link
                      href="/"
                      tabIndex={isSignupFormActive ? 0 : -1}
                      className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                    >
                      <Logo variant="full" size="md" priority />
                    </Link>
                    <Badge variant="neutral">Manolo Fortich</Badge>
                  </div>

                  <SegmentedToggle
                    cardPrefix="signup"
                    selectedMode={selectedMode}
                    isActive={isSignupFormActive}
                    isSubmitting={isSubmitting}
                    transitionDurationMs={totalSegmentDurationMs}
                    loginTabRef={signupCardLoginTabRef}
                    signupTabRef={signupCardSignupTabRef}
                    nonDonorTabRef={signupCardNonDonorTabRef}
                    onSelect={(mode) => switchMode(mode)}
                    onKeyDown={handleTabKeyDown}
                  />

                  <div className="mt-4 space-y-1 text-left">
                    <SectionLabel tone={isNonDonorReg ? 'secondary' : 'primary'}>
                      {isNonDonorReg ? 'Non-donor registration' : 'Donor registration'}
                    </SectionLabel>
                    <h2
                      ref={signupHeadingRef}
                      tabIndex={-1}
                      className="text-2xl font-bold leading-tight tracking-tight text-foreground outline-none [text-wrap:balance]"
                    >
                      {isNonDonorReg ? 'Create non-donor account' : 'Create donor account'}
                    </h2>
                    <p className="text-sm leading-relaxed text-muted text-pretty">
                      {isNonDonorReg
                        ? 'Register to request blood and upload a valid ID for verification.'
                        : 'Add your barangay and contact details to get started.'}
                    </p>
                  </div>

                  <div
                    id={isNonDonorReg ? 'auth-panel-nondonor' : 'auth-panel-signup'}
                    role="tabpanel"
                    className="mt-4"
                  >
                    <form action={signup} onSubmit={handleFormSubmit} className="space-y-3">
                      <PendingSubmitWatcher onChange={setSignupPending} />
                      <input
                        type="hidden"
                        name="account_type"
                        value={isNonDonorReg ? 'non_donor' : 'donor'}
                      />
                      <Input
                        name="full_name"
                        type="text"
                        label="Full name"
                        placeholder="Juan Dela Cruz"
                        autoComplete="name"
                        required
                        tabIndex={isSignupFormActive ? 0 : -1}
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
                          tabIndex={isSignupFormActive ? 0 : -1}
                        />
                        <Select
                          name="barangay"
                          label="Barangay"
                          defaultValue=""
                          required
                          tabIndex={isSignupFormActive ? 0 : -1}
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
                        tabIndex={isSignupFormActive ? 0 : -1}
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
                        tabIndex={isSignupFormActive ? 0 : -1}
                      />

                      <div className="pt-1">
                        <SubmitButton
                          className="w-full"
                          size="lg"
                          pendingText="Creating account..."
                          tabIndex={isSignupFormActive ? 0 : -1}
                        >
                          {isNonDonorReg ? 'Sign up as non-donor' : 'Sign up as a donor'}
                        </SubmitButton>
                        <FormPendingBanner message="Creating your account..." />
                      </div>
                    </form>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-2.5 text-xs text-muted">
                    <Link
                      href="/"
                      tabIndex={isSignupFormActive ? 0 : -1}
                      className="inline-flex min-h-[44px] items-center rounded-xs font-medium text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                    >
                      Back to home
                    </Link>
                    <button
                      type="button"
                      tabIndex={isSignupFormActive ? 0 : -1}
                      disabled={isSubmitting}
                      onClick={() => switchMode('login', { moveFocus: true })}
                      className="inline-flex min-h-[44px] items-center rounded-xs font-semibold text-primary underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-50 cursor-pointer md:hidden"
                    >
                      Already have an account? Log in
                    </button>
                  </div>
                </Card>
              </div>
            </div>
          </section>

          {/* Overlay Layer: Log in red brand panel (covers Left half when activeMode === 'login') */}
          <div
            ref={loginPanelLayerRef}
            data-auth-panel-layer="login"
            data-panel-active={activeMode === 'login' ? 'true' : 'false'}
            className={cn(
              'auth-desktop-brand absolute inset-0 z-[2] overflow-hidden',
              AUTH_INTERCHANGE_CONFIG.containerBgClass,
            )}
            style={{
              transform:
                activeMode === 'login'
                  ? 'translateY(0%)'
                  : `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`,
            }}
          >
            <AuthBrandPanel
              mode="login"
              isActive={activeMode === 'login' && !isTransitioning}
              isSubmitting={isSubmitting}
              onSwitchMode={() => switchMode('signup', { moveFocus: true })}
            />
          </div>
        </div>

        {/* RIGHT HALF: Log in form (base) + Registration red panel (overlay) */}
        <div
          data-auth-half="right"
          data-mobile-hidden={displayMode !== 'login' ? 'true' : 'false'}
          className="auth-half auth-half-right relative min-h-[100dvh] overflow-hidden md:h-[100dvh]"
        >
          {/* Base Layer: Log in form */}
          <section
            aria-hidden={!isLoginFormActive}
            inert={!isLoginFormActive}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative z-[1] h-full min-h-[100dvh] overflow-y-auto bg-background px-4 sm:px-8 md:h-full md:min-h-0 md:px-8 lg:px-10 xl:px-12"
          >
            <div className="flex min-h-full flex-col py-6">
              <div className="my-auto mx-auto w-full max-w-[460px]">
                <Card
                  className="animate-fade-up relative overflow-hidden p-5 text-left sm:p-6"
                  padding="none"
                >
                  {/* Mobile card shutter (hidden on tablet/desktop) */}
                  <div
                    ref={loginMobileShutterRef}
                    aria-hidden="true"
                    className={cn(
                      'auth-mobile-shutter pointer-events-none absolute inset-0 z-[15]',
                      AUTH_INTERCHANGE_CONFIG.containerBgClass,
                      !isTransitioning && 'invisible',
                    )}
                    style={{
                      transform:
                        mobileShutterCovered && displayMode === 'login'
                          ? 'translateY(0%)'
                          : `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`,
                    }}
                  />

                  {/* Logo & Tag shown only on mobile where red panel is hidden */}
                  <div className="mb-4 flex items-center justify-between gap-3 md:hidden">
                    <Link
                      href="/"
                      tabIndex={isLoginFormActive ? 0 : -1}
                      className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                    >
                      <Logo variant="full" size="md" priority />
                    </Link>
                    <Badge variant="neutral">Manolo Fortich</Badge>
                  </div>

                  <SegmentedToggle
                    cardPrefix="login"
                    selectedMode={selectedMode}
                    isActive={isLoginFormActive}
                    isSubmitting={isSubmitting}
                    transitionDurationMs={totalSegmentDurationMs}
                    loginTabRef={loginCardLoginTabRef}
                    signupTabRef={loginCardSignupTabRef}
                    nonDonorTabRef={loginCardNonDonorTabRef}
                    onSelect={(mode) => switchMode(mode)}
                    onKeyDown={handleTabKeyDown}
                  />

                  <div className="mt-4 space-y-1 text-left">
                    <SectionLabel>Account access</SectionLabel>
                    <h2
                      ref={loginHeadingRef}
                      tabIndex={-1}
                      className="text-2xl font-bold leading-tight tracking-tight text-foreground outline-none [text-wrap:balance]"
                    >
                      Welcome back
                    </h2>
                    <p className="text-sm leading-relaxed text-muted text-pretty">
                      Enter your email and password to open your dashboard.
                    </p>
                  </div>

                  <div id="auth-panel-login" role="tabpanel" className="mt-4">
                    <form action={login} onSubmit={handleFormSubmit} className="space-y-3.5">
                      <PendingSubmitWatcher onChange={setLoginPending} />
                      <Input
                        name="email"
                        type="email"
                        inputMode="email"
                        label="Email"
                        placeholder="you@example.com"
                        autoComplete="email"
                        required
                        tabIndex={isLoginFormActive ? 0 : -1}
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
                            tabIndex={isLoginFormActive ? 0 : -1}
                            className="rounded-xs text-xs font-medium text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        }
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        required
                        tabIndex={isLoginFormActive ? 0 : -1}
                      />

                      {showForgotHelp && (
                        <AlertBanner variant="info">
                          Password resets are handled by your Manolo Fortich BloodLink coordinator desk. Reach out to an administrator to restore access.
                        </AlertBanner>
                      )}

                      <div className="pt-1">
                        <SubmitButton
                          className="w-full"
                          size="lg"
                          pendingText="Signing in..."
                          tabIndex={isLoginFormActive ? 0 : -1}
                        >
                          Log in
                        </SubmitButton>
                        <FormPendingBanner message="Signing you in..." />
                      </div>
                    </form>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border pt-2.5 text-xs text-muted">
                    <Link
                      href="/"
                      tabIndex={isLoginFormActive ? 0 : -1}
                      className="inline-flex min-h-[44px] items-center rounded-xs font-medium text-secondary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
                    >
                      Back to home
                    </Link>
                    <button
                      type="button"
                      tabIndex={isLoginFormActive ? 0 : -1}
                      disabled={isSubmitting}
                      onClick={() => switchMode('signup', { moveFocus: true })}
                      className="inline-flex min-h-[44px] items-center rounded-xs font-semibold text-primary underline-offset-4 hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-50 cursor-pointer md:hidden"
                    >
                      Don’t have an account? Sign up
                    </button>
                  </div>
                </Card>
              </div>
            </div>
          </section>

          {/* Overlay Layer: Registration red brand panel (covers Right half when activeMode !== 'login') */}
          <div
            ref={signupPanelLayerRef}
            data-auth-panel-layer="signup"
            data-panel-active={activeMode !== 'login' ? 'true' : 'false'}
            className={cn(
              'auth-desktop-brand absolute inset-0 z-[2] overflow-hidden',
              AUTH_INTERCHANGE_CONFIG.containerBgClass,
            )}
            style={{
              transform:
                activeMode !== 'login'
                  ? 'translateY(0%)'
                  : `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`,
            }}
          >
            {/* Desktop same-half shutter for donor <-> non_donor transitions */}
            <div
              ref={rightBrandShutterRef}
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-0 z-[15]',
                AUTH_INTERCHANGE_CONFIG.containerBgClass,
                !isTransitioning && 'invisible',
              )}
              style={{
                transform: sameSideShuttersCovered
                  ? 'translateY(0%)'
                  : `translateY(${AUTH_INTERCHANGE_CONFIG.hiddenOffsetPct}%)`,
              }}
            />

            <AuthBrandPanel
              mode={rightBrandMode}
              isActive={activeMode !== 'login' && !isTransitioning}
              isSubmitting={isSubmitting}
              onSwitchMode={() => switchMode('login', { moveFocus: true })}
            />
          </div>
        </div>
      </div>
    </main>
  )
}
