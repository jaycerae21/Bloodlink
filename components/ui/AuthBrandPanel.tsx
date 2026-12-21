'use client'

import { ArrowRight, ShieldCheck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { Logo } from '@/components/ui/Logo'
import { cn } from '@/lib/cn'

export type AuthPanelMode = 'login' | 'signup' | 'non_donor'

type AuthBrandPanelProps = {
  mode: AuthPanelMode
  isActive: boolean
  isSubmitting: boolean
  onSwitchMode: () => void
  className?: string
}

const PANEL_COPY: Record<
  AuthPanelMode,
  {
    heading: string
    support: string
    switchLabel: string
    imagePositionClass: string
  }
> = {
  login: {
    heading: 'Coordinate local blood support faster.',
    support:
      'Update your donation schedule, check Manolo Fortich venues, and respond to hospital blood requests.',
    switchLabel: 'New here? Sign up',
    imagePositionClass: 'object-right-bottom',
  },
  signup: {
    heading: 'Every neighbor’s availability counts.',
    support:
      'Share your barangay details and complete RA 10173 privacy setup so local coordinators can reach compatible donors.',
    switchLabel: 'Already registered? Log in',
    imagePositionClass: 'object-[100%_28%]',
  },
  non_donor: {
    heading: 'Request hospital blood support when it matters.',
    support:
      'Register as a non-donor requester, verify a valid ID, submit blood requests for patients in Manolo Fortich, and locate nearby hospitals.',
    switchLabel: 'Already registered? Log in',
    imagePositionClass: 'object-[100%_28%]',
  },
}

export function AuthBrandPanel({
  mode,
  isActive,
  isSubmitting,
  onSwitchMode,
  className,
}: AuthBrandPanelProps) {
  const copy = PANEL_COPY[mode]
  const tabIndex = isActive ? 0 : -1

  return (
    <div
      data-auth-brand-panel={mode}
      aria-hidden={!isActive}
      inert={!isActive}
      className={cn(
        'auth-brand-grid grid h-full min-h-[100dvh] w-full grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-y-6 bg-brand-art px-6 py-7 text-white md:px-8 lg:px-10 xl:px-12 xl:py-8',
        className,
      )}
    >
      {/* Row 1: Header (Logo + Manolo Fortich tag on solid sampled #AA1E21) */}
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          tabIndex={tabIndex}
          className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Logo variant="white" size="md" priority className="h-8 w-auto lg:h-9" />
        </Link>
        <span className="inline-flex shrink-0 items-center rounded-md border border-white/45 bg-brand-art px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
          Manolo Fortich
        </span>
      </div>

      {/* Row 2: Clipped Artwork Row (image shown once, nothing drawn on top, shrinks first on short screens) */}
      <div className="auth-brand-artwork-row relative min-h-0 w-full overflow-hidden rounded-lg">
        <Image
          src="/auth-grid-bg.png"
          alt=""
          fill
          priority
          sizes="50vw"
          aria-hidden="true"
          className={cn('pointer-events-none select-none object-cover', copy.imagePositionClass)}
        />
      </div>

      {/* Row 3: Content Row (below artwork, directly on solid #AA1E21, no eyebrow, no box) */}
      <div key={mode} className="max-w-[36ch] animate-fade-up text-left">
        <h1 className="text-[clamp(1.5rem,2.15vw,2.125rem)] font-bold leading-[1.14] tracking-tight text-white [text-wrap:balance]">
          {copy.heading}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white [text-wrap:pretty] xl:text-base">
          {copy.support}
        </p>
      </div>

      {/* Row 4: Footer Row (pinned to bottom of panel, 1px divider, 44px switch target) */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-white/30 pt-3 text-xs text-white">
        <span className="inline-flex min-h-[44px] items-center gap-2 text-white">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Protected under RA 10173 Data Privacy Act</span>
        </span>
        <button
          type="button"
          tabIndex={tabIndex}
          disabled={isSubmitting}
          onClick={onSwitchMode}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-sm font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50 cursor-pointer"
        >
          <span>{copy.switchLabel}</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
