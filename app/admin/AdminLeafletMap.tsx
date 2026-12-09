'use client'

import { Hand, Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'

export type BarangayCoverageItem = {
  readonly name: string
  readonly lat: number
  readonly lng: number
  readonly tone: string
  count: number
}

function MapFocus({ center }: { center: [number, number] }) {
  const map = useMap()

  useEffect(() => {
    map.flyTo(center, 13)
  }, [center, map])

  return null
}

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

export default function AdminLeafletMap({
  areas,
  selectedName,
  selectedCenter,
  onSelectArea,
}: {
  areas: BarangayCoverageItem[]
  selectedName: string
  selectedCenter: [number, number]
  onSelectArea: (name: string) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [touchUnlocked, setTouchUnlocked] = useState(false)

  return (
    <div
      ref={containerRef}
      className="animate-map-in relative h-[280px] overflow-hidden rounded-lg border border-border bg-surface sm:h-[360px] lg:h-[420px]"
    >
      <MapContainer
        center={[8.37, 124.87]}
        zoom={12}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <MapFocus center={selectedCenter} />
        <MapResizeWatcher containerRef={containerRef} />
        <TouchDragController interactive={touchUnlocked} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {areas.map((area) => {
          const isSelected = area.name === selectedName

          return (
            <CircleMarker
              key={area.name}
              center={[area.lat, area.lng]}
              radius={Math.max(8, Math.min(20, 8 + area.count * 2))}
              pathOptions={{
                color: isSelected ? '#111111' : area.tone,
                fillColor: area.tone,
                fillOpacity: isSelected ? 1 : 0.78,
                weight: isSelected ? 3 : 2,
              }}
              eventHandlers={{ click: () => onSelectArea(area.name) }}
            >
              <Popup>
                <button
                  type="button"
                  onClick={() => onSelectArea(area.name)}
                  className="text-left"
                >
                  <p className="font-semibold text-foreground">{area.name}</p>
                  <p className="text-xs font-medium text-primary">
                    {area.count} active donor(s)
                  </p>
                </button>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>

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
