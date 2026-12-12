'use client'

import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '@/components/landing/useRevealOnce'

export function CountUpNumber({
  target,
  durationMs = 800,
  className,
}: {
  target: number
  durationMs?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const reducedMotion = usePrefersReducedMotion()
  const [value, setValue] = useState(target)
  const hasAnimatedRef = useRef(false)

  useEffect(() => {
    if (reducedMotion || hasAnimatedRef.current) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return

    let rafId = 0

    const startAnimation = () => {
      if (hasAnimatedRef.current) return
      hasAnimatedRef.current = true
      const start = performance.now()

      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / durationMs)
        // Cubic ease-out ending cleanly on exact target
        const eased = 1 - (1 - progress) ** 3
        setValue(Math.round(eased * target))
        if (progress < 1) {
          rafId = window.requestAnimationFrame(step)
        } else {
          setValue(target)
        }
      }

      rafId = window.requestAnimationFrame(step)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            observer.disconnect()
            startAnimation()
            break
          }
        }
      },
      { threshold: 0.25 },
    )

    observer.observe(el)
    return () => {
      observer.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [durationMs, reducedMotion, target])

  return (
    <span ref={ref} className={className}>
      {reducedMotion ? target : value}
    </span>
  )
}
