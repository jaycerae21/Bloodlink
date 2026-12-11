'use client'

import { Hand, Lock, Minus, Plus, RotateCcw } from 'lucide-react'
import { useEffect } from 'react'
import { useMap } from 'react-leaflet'

export const MAP_PALETTE = {
  primary: { color: '#961B1B', fillColor: '#B22222', textColor: '#FFFFFF' },
  secondary: { color: '#3A6D99', fillColor: '#4682B4', textColor: '#FFFFFF' },
  accent: { color: '#D93B00', fillColor: '#FF4500', textColor: '#FFFFFF' },
  neutral: { color: '#4682B4', fillColor: '#4682B4', textColor: '#111111' },
  selectedStroke: '#111111',
} as const

export const MANOLO_FORTICH_CENTER: [number, number] = [8.37, 124.865]
export const MANOLO_FORTICH_DEFAULT_ZOOM = 12
export const MANOLO_FORTICH_BOUNDS: [[number, number], [number, number]] = [
  [8.24, 124.68],
  [8.48, 125.02],
]

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function MapResizeWatcher({
  containerRef,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>
}) {
  const map = useMap()

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver(() => {
      map.invalidateSize()
    })
    observer.observe(el)

    return () => observer.disconnect()
  }, [containerRef, map])

  return null
}

export function TouchDragController({ interactive }: { interactive: boolean }) {
  const map = useMap()

  useEffect(() => {
    if (interactive) {
      map.dragging.enable()
    } else {
      const isCoarse =
        typeof window !== 'undefined' &&
        window.matchMedia('(pointer: coarse)').matches
      if (isCoarse) {
        map.dragging.disable()
      } else {
        map.dragging.enable()
      }
    }
  }, [interactive, map])

  return null
}

export function WheelZoomHintController({
  containerRef,
  onWheelBlocked,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>
  onWheelBlocked: () => void
}) {
  const map = useMap()

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const handleWheel = (event: WheelEvent) => {
      const isFocused = document.activeElement === el
      if (event.ctrlKey || isFocused) {
        map.scrollWheelZoom.enable()
      } else {
        map.scrollWheelZoom.disable()
        onWheelBlocked()
      }
    }

    el.addEventListener('wheel', handleWheel, { passive: true })
    return () => {
      el.removeEventListener('wheel', handleWheel)
    }
  }, [containerRef, map, onWheelBlocked])

  return null
}

export function LeafletZoomControls({
  resetCenter = MANOLO_FORTICH_CENTER,
  resetZoom = MANOLO_FORTICH_DEFAULT_ZOOM,
  resetBounds,
  onReset,
}: {
  resetCenter?: [number, number]
  resetZoom?: number
  resetBounds?: [[number, number], [number, number]]
  onReset?: () => void
}) {
  const map = useMap()

  const handleReset = () => {
    const reduce = prefersReducedMotion()
    if (resetBounds) {
      map.fitBounds(resetBounds, {
        padding: [48, 48],
        maxZoom: 15,
        animate: !reduce,
      })
    } else if (reduce) {
      map.setView(resetCenter, resetZoom, { animate: false })
    } else {
      map.flyTo(resetCenter, resetZoom, { duration: 0.45 })
    }
    onReset?.()
  }

  return (
    <div
      className="pointer-events-auto absolute left-3 top-3 z-[400] flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-sm"
      role="group"
      aria-label="Map zoom and reset controls"
    >
      <button
        type="button"
        onClick={() => map.zoomIn()}
        aria-label="Zoom in"
        title="Zoom in"
        className="flex h-10 w-10 items-center justify-center border-b border-border text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-secondary cursor-pointer"
      >
        <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => map.zoomOut()}
        aria-label="Zoom out"
        title="Zoom out"
        className="flex h-10 w-10 items-center justify-center border-b border-border text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-secondary cursor-pointer"
      >
        <Minus className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={handleReset}
        aria-label="Reset map view"
        title="Reset view"
        className="flex h-10 w-10 items-center justify-center text-secondary transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-secondary cursor-pointer"
      >
        <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
    </div>
  )
}

export function TouchPanToggleButton({
  unlocked,
  onToggle,
}: {
  unlocked: boolean
  onToggle: () => void
}) {
  return (
    <div className="pointer-events-none absolute bottom-7 right-3 z-[400] md:hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={unlocked}
        className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-surface/95 px-3 py-2 text-xs font-semibold text-foreground shadow-md backdrop-blur-xs focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
      >
        {unlocked ? (
          <>
            <Lock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>Lock map</span>
          </>
        ) : (
          <>
            <Hand className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden="true" />
            <span>Pan map</span>
          </>
        )}
      </button>
    </div>
  )
}
