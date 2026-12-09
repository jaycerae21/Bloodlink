'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { cn } from '@/lib/cn'
import { warmLottieAssets } from '@/lib/preload-loader'

export type LoaderSize = 'xs' | 'sm' | 'md' | 'lg'

const sizeMap: Record<LoaderSize, number> = {
  xs: 16,
  sm: 24,
  md: 40,
  lg: 64,
}

const DotLottieCanvas = dynamic(
  () => import('@/components/ui/DotLottieCanvas'),
  {
    ssr: false,
    loading: () => null,
  },
)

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

function CssSpinnerFallback({ sizePx }: { sizePx: number }) {
  return (
    <span
      className="block rounded-full border-2 border-current/25 border-t-current animate-spin"
      style={{ width: sizePx, height: sizePx }}
    />
  )
}

export function Loader({
  size = 'sm',
  className,
}: {
  size?: LoaderSize
  className?: string
}) {
  const sizePx = sizeMap[size]
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  )
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    warmLottieAssets()
  }, [])

  const handleReady = useCallback(() => setReady(true), [])
  const handleError = useCallback(() => setFailed(true), [])

  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none relative inline-flex shrink-0 items-center justify-center bg-transparent',
        className,
      )}
      style={{ width: sizePx, height: sizePx }}
    >
      {!reducedMotion && !failed && (
        <span
          className={cn(
            'absolute inset-0 transition-opacity duration-150',
            ready ? 'opacity-100' : 'opacity-0',
          )}
        >
          <DotLottieCanvas
            sizePx={sizePx}
            reducedMotion={reducedMotion}
            onReady={handleReady}
            onError={handleError}
          />
        </span>
      )}

      {(!ready || failed || reducedMotion) && (
        <span className="inline-flex items-center justify-center">
          {reducedMotion ? (
            <span
              className="block rounded-full border-2 border-current/60"
              style={{ width: sizePx, height: sizePx }}
            />
          ) : (
            <CssSpinnerFallback sizePx={sizePx} />
          )}
        </span>
      )}
    </span>
  )
}

export function LoadingStatus({
  active = true,
  message = 'Loading',
}: {
  active?: boolean
  message?: string
}) {
  return (
    <span role="status" aria-live="polite" className="sr-only">
      {active ? message : ''}
    </span>
  )
}
