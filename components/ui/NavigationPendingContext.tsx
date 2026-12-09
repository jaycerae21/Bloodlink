'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react'
import { useDelayedPending } from '@/hooks/useDelayedPending'
import { warmLottieAssets } from '@/lib/preload-loader'

type NavigationPendingContextValue = {
  isAnyPending: boolean
  showHeaderIndicator: boolean
  setSourcePending: (sourceId: string, pending: boolean) => void
}

const NavigationPendingContext =
  createContext<NavigationPendingContextValue | null>(null)

export function NavigationPendingProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    warmLottieAssets()
  }, [])

  const setSourcePending = useCallback((sourceId: string, pending: boolean) => {
    setPendingIds((prev) => {
      const has = prev.has(sourceId)
      if (has === pending) return prev
      const next = new Set(prev)
      if (pending) {
        next.add(sourceId)
      } else {
        next.delete(sourceId)
      }
      return next
    })
  }, [])

  const isAnyPending = pendingIds.size > 0
  const showHeaderIndicator = useDelayedPending(isAnyPending)

  const value = useMemo(
    () => ({
      isAnyPending,
      showHeaderIndicator,
      setSourcePending,
    }),
    [isAnyPending, showHeaderIndicator, setSourcePending],
  )

  return (
    <NavigationPendingContext.Provider value={value}>
      {children}
    </NavigationPendingContext.Provider>
  )
}

export function useNavigationPending() {
  return useContext(NavigationPendingContext)
}

export function useReportPending(pending: boolean) {
  const ctx = useNavigationPending()
  const sourceId = useId()

  useEffect(() => {
    if (!ctx) return
    ctx.setSourcePending(sourceId, pending)
    return () => ctx.setSourcePending(sourceId, false)
  }, [ctx, sourceId, pending])
}
