'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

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

export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  )
}

export function useRevealOnce<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const reducedMotion = usePrefersReducedMotion()
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    if (reducedMotion) {
      const id = window.requestAnimationFrame(() => setRevealed(true))
      return () => window.cancelAnimationFrame(id)
    }

    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = window.requestAnimationFrame(() => setRevealed(true))
      return () => window.cancelAnimationFrame(id)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true)
            observer.disconnect()
            break
          }
        }
      },
      { threshold: 0.18 },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [reducedMotion])

  return { ref, revealed: revealed || reducedMotion, reducedMotion }
}
