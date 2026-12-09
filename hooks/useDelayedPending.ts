'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Delays showing a pending indicator until `delayMs` (~135ms) elapses so instant
 * transitions do not flicker, and once shown holds visibility for at least
 * `minDurationMs` (~400ms).
 */
export function useDelayedPending(
  pending: boolean,
  delayMs = 135,
  minDurationMs = 400,
): boolean {
  const [visible, setVisible] = useState(false)
  const shownAtRef = useRef<number | null>(null)

  useEffect(() => {
    if (pending) {
      if (shownAtRef.current !== null) return
      const showTimer = window.setTimeout(() => {
        shownAtRef.current = Date.now()
        setVisible(true)
      }, delayMs)
      return () => window.clearTimeout(showTimer)
    }

    if (shownAtRef.current === null) {
      return
    }

    const elapsed = Date.now() - shownAtRef.current
    const remaining = Math.max(0, minDurationMs - elapsed)
    const hideTimer = window.setTimeout(() => {
      shownAtRef.current = null
      setVisible(false)
    }, remaining)

    return () => window.clearTimeout(hideTimer)
  }, [pending, delayMs, minDurationMs])

  return visible
}
