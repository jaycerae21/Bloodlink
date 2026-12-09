'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/cn'
import { warmLottieAssets } from '@/lib/preload-loader'

export type LoaderSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const sizeMap: Record<LoaderSize, number> = {
  xs: 16,
  sm: 24,
  md: 40,
  lg: 64,
  xl: 96,
}

const sizeStyleMap: Record<LoaderSize, { width: number | string; height: number | string }> = {
  xs: { width: 16, height: 16 },
  sm: { width: 24, height: 24 },
  md: { width: 40, height: 40 },
  lg: { width: 64, height: 64 },
  xl: { width: 'clamp(72px, 10vw, 96px)', height: 'clamp(72px, 10vw, 96px)' },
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

function CssSpinnerFallback() {
  return (
    <span className="block h-full w-full rounded-full border-2 border-current/25 border-t-current animate-spin" />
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
  const dimensionStyle = sizeStyleMap[size]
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
      style={dimensionStyle}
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
        <span className="inline-flex h-full w-full items-center justify-center">
          {reducedMotion ? (
            <span className="block h-full w-full rounded-full border-2 border-current/60" />
          ) : (
            <CssSpinnerFallback />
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

export function CenteredScreenLoader({
  visible,
  active = visible,
  message = 'Loading',
  withSidebarOffset = false,
}: {
  visible: boolean
  active?: boolean
  message?: string
  withSidebarOffset?: boolean
}) {
  const [mounted, setMounted] = useState(visible)
  const [opacityVisible, setOpacityVisible] = useState(visible)

  useEffect(() => {
    if (visible) {
      let raf2 = 0
      const raf1 = window.requestAnimationFrame(() => {
        setMounted(true)
        raf2 = window.requestAnimationFrame(() => {
          setOpacityVisible(true)
        })
      })
      return () => {
        window.cancelAnimationFrame(raf1)
        if (raf2) window.cancelAnimationFrame(raf2)
      }
    }

    const hideRaf = window.requestAnimationFrame(() => {
      setOpacityVisible(false)
    })
    const unmountTimer = window.setTimeout(() => {
      setMounted(false)
    }, 160)
    return () => {
      window.cancelAnimationFrame(hideRaf)
      window.clearTimeout(unmountTimer)
    }
  }, [visible])

  const overlay = mounted ? (
    <div
      aria-hidden="true"
      data-global-loader="true"
      data-visible={opacityVisible ? 'true' : 'false'}
      className={cn(
        'no-print pointer-events-none fixed inset-y-0 right-0 z-[25] flex h-[100dvh] items-center justify-center bg-transparent text-primary transition-opacity duration-150 motion-reduce:transition-none',
        withSidebarOffset
          ? 'left-0 md:left-[var(--rail-collapsed)] print:left-0'
          : 'left-0',
        opacityVisible ? 'opacity-100' : 'opacity-0',
      )}
    >
      <Loader size="xl" />
    </div>
  ) : null

  return (
    <>
      <LoadingStatus active={active} message={message} />
      {overlay && typeof document !== 'undefined'
        ? createPortal(overlay, document.body)
        : null}
    </>
  )
}
