'use client'

import { Hand, Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'

function MapResizeWatcher({ containerRef }: { containerRef: React.RefObject<HTMLDivElement | null> }) {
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

function TouchDragController({ interactive }: { interactive: boolean }) {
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

export default function DonorLeafletMap() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [touchUnlocked, setTouchUnlocked] = useState(false)

  return (
    <div
      ref={containerRef}
      className="animate-map-in relative h-[280px] overflow-hidden rounded-lg border border-border bg-surface sm:h-[360px] lg:h-[420px]"
    >
      <MapContainer
        center={[8.370485, 124.86287]}
        zoom={14}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <MapResizeWatcher containerRef={containerRef} />
        <TouchDragController interactive={touchUnlocked} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <CircleMarker
          center={[8.3717309, 124.8565153]}
          radius={10}
          pathOptions={{ color: '#B22222', fillColor: '#B22222', fillOpacity: 0.9 }}
        >
          <Popup>
            <div className="text-sm text-foreground">
              <p className="font-semibold">Municipal Health Office (MHO)</p>
              <p className="mt-1 text-xs text-muted">
                At/near Manolo Fortich Municipal Hall, Sayre Highway, Tankulan.
              </p>
            </div>
          </Popup>
        </CircleMarker>

        <CircleMarker
          center={[8.369239, 124.869224]}
          radius={10}
          pathOptions={{ color: '#4682B4', fillColor: '#4682B4', fillOpacity: 0.9 }}
        >
          <Popup>
            <div className="text-sm text-foreground">
              <p className="font-semibold">Barangay Tankulan Covered Court</p>
              <p className="mt-1 text-xs text-muted">Blood donation venue</p>
            </div>
          </Popup>
        </CircleMarker>
      </MapContainer>

      {/* Mobile touch pan toggle to prevent scroll-trap */}
      <div className="pointer-events-none absolute right-3 bottom-3 z-[400] md:hidden">
        <button
          type="button"
          onClick={() => setTouchUnlocked((prev) => !prev)}
          className="pointer-events-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface/95 px-3 py-2 text-xs font-semibold text-foreground shadow-md backdrop-blur-xs"
        >
          {touchUnlocked ? (
            <>
              <Lock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Lock map scroll
            </>
          ) : (
            <>
              <Hand className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              Pan map
            </>
          )}
        </button>
      </div>
    </div>
  )
}
