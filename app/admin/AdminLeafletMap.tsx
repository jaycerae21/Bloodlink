'use client'

import L from 'leaflet'
import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Loader } from '@/components/ui/Loader'
import {
  LeafletZoomControls,
  MANOLO_FORTICH_BOUNDS,
  MANOLO_FORTICH_CENTER,
  MANOLO_FORTICH_DEFAULT_ZOOM,
  MapResizeWatcher,
  TouchDragController,
  TouchPanToggleButton,
  WheelZoomHintController,
  prefersReducedMotion,
} from '@/components/ui/LeafletMapControls'
import { SectionLabel } from '@/components/ui/SectionLabel'

export type BarangayCoverageItem = {
  readonly name: string
  readonly lat: number
  readonly lng: number
  count: number
  bloodTypes: { bloodType: string; count: number }[]
}

function getMarkerScale(count: number): {
  radius: number
  color: string
  fillColor: string
  fillOpacity: number
  textColor: string
} {
  if (count >= 6) {
    return {
      radius: 21,
      color: '#961B1B',
      fillColor: '#B22222',
      fillOpacity: 0.92,
      textColor: '#FFFFFF',
    }
  }
  if (count >= 3) {
    return {
      radius: 17,
      color: '#D93B00',
      fillColor: '#FF4500',
      fillOpacity: 0.88,
      textColor: '#FFFFFF',
    }
  }
  if (count >= 1) {
    return {
      radius: 14,
      color: '#3A6D99',
      fillColor: '#4682B4',
      fillOpacity: 0.86,
      textColor: '#FFFFFF',
    }
  }
  return {
    radius: 11,
    color: '#4682B4',
    fillColor: '#4682B4',
    fillOpacity: 0.35,
    textColor: '#111111',
  }
}

function MapSelectionController({
  center,
  selectedName,
  focusTick,
  circleRefs,
}: {
  center: [number, number]
  selectedName: string
  focusTick: number
  circleRefs: React.RefObject<Record<string, L.CircleMarker | null>>
}) {
  const map = useMap()
  const mountedRef = useRef(false)

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }

    const zoomTarget = Math.max(map.getZoom(), 13)
    if (prefersReducedMotion()) {
      map.setView(center, zoomTarget, { animate: false })
    } else {
      map.flyTo(center, zoomTarget, { duration: 0.45 })
    }

    const marker = circleRefs.current?.[selectedName]
    if (marker) {
      const timer = window.setTimeout(() => {
        marker.openPopup()
      }, prefersReducedMotion() ? 0 : 250)
      return () => window.clearTimeout(timer)
    }
  }, [center, selectedName, focusTick, map, circleRefs])

  return null
}

export default function AdminLeafletMap({
  areas,
  selectedName,
  selectedCenter,
  focusTick,
  onSelectArea,
}: {
  areas: BarangayCoverageItem[]
  selectedName: string
  selectedCenter: [number, number]
  focusTick: number
  onSelectArea: (name: string) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const circleRefs = useRef<Record<string, L.CircleMarker | null>>({})
  const [touchUnlocked, setTouchUnlocked] = useState(false)
  const [tilesLoaded, setTilesLoaded] = useState(false)
  const [tileError, setTileError] = useState(false)
  const [showWheelHint, setShowWheelHint] = useState(false)

  const handleWheelBlocked = useCallback(() => {
    setShowWheelHint(true)
  }, [])

  useEffect(() => {
    if (!showWheelHint) return
    const timer = window.setTimeout(() => setShowWheelHint(false), 2200)
    return () => window.clearTimeout(timer)
  }, [showWheelHint])

  const countIcons = useMemo(() => {
    const map: Record<string, L.DivIcon> = {}
    for (const area of areas) {
      const scale = getMarkerScale(area.count)
      map[area.name] = L.divIcon({
        className: 'pointer-events-none bg-transparent border-0',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;font-family:ui-monospace,monospace;font-size:11px;font-weight:700;color:${scale.textColor};text-shadow:${scale.textColor === '#FFFFFF' ? '0 1px 2px rgba(0,0,0,0.35)' : 'none'};">${area.count}</span>`,
      })
    }
    return map
  }, [areas])

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        tabIndex={0}
        aria-label="Manolo Fortich donor coverage map"
        className="relative z-0 h-[60dvh] min-h-[320px] max-h-[480px] overflow-hidden rounded-lg border border-border bg-surface-muted focus-visible:outline-2 focus-visible:outline-secondary lg:h-[520px] lg:max-h-none"
      >
        {!tilesLoaded && !tileError && (
          <div
            aria-hidden="true"
            className="animate-shimmer pointer-events-none absolute inset-0 z-[10] flex flex-col items-center justify-center gap-2 bg-surface-muted/80"
          >
            <Loader size="md" />
            <span className="rounded-md border border-border bg-surface/90 px-3 py-1.5 text-xs font-medium text-muted">
              Loading map tiles...
            </span>
          </div>
        )}

        <MapContainer
          center={MANOLO_FORTICH_CENTER}
          zoom={MANOLO_FORTICH_DEFAULT_ZOOM}
          minZoom={11}
          maxZoom={17}
          maxBounds={MANOLO_FORTICH_BOUNDS}
          maxBoundsViscosity={0.85}
          zoomControl={false}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <MapSelectionController
            center={selectedCenter}
            selectedName={selectedName}
            focusTick={focusTick}
            circleRefs={circleRefs}
          />
          <MapResizeWatcher containerRef={containerRef} />
          <TouchDragController interactive={touchUnlocked} />
          <WheelZoomHintController
            containerRef={containerRef}
            onWheelBlocked={handleWheelBlocked}
          />
          <LeafletZoomControls />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            eventHandlers={{
              load: () => {
                setTilesLoaded(true)
                setTileError(false)
              },
              tileerror: () => {
                setTileError(true)
              },
            }}
          />

          {areas.map((area) => {
            const isSelected = area.name === selectedName
            const scale = getMarkerScale(area.count)

            return (
              <CircleMarker
                key={area.name}
                ref={(el) => {
                  circleRefs.current[area.name] = el
                }}
                center={[area.lat, area.lng]}
                radius={isSelected ? scale.radius + 2 : scale.radius}
                pathOptions={{
                  color: isSelected ? '#111111' : scale.color,
                  fillColor: scale.fillColor,
                  fillOpacity: isSelected ? 0.96 : scale.fillOpacity,
                  weight: isSelected ? 3 : 2,
                }}
                eventHandlers={{ click: () => onSelectArea(area.name) }}
              >
                <Tooltip
                  direction="top"
                  offset={[0, -scale.radius]}
                  className="bloodlink-tooltip"
                >
                  {area.name}: {area.count} active donor
                  {area.count === 1 ? '' : 's'}
                </Tooltip>

                <Popup className="bloodlink-popup">
                  <div className="min-w-[220px] max-w-[270px] space-y-3 p-4 text-left">
                    <div className="pr-6">
                      <SectionLabel>Barangay coverage</SectionLabel>
                      <h3 className="mt-1 text-base font-bold leading-tight text-foreground">
                        {area.name}
                      </h3>
                    </div>

                    <div className="flex items-baseline gap-2 border-y border-border py-2.5">
                      <span className="font-mono text-2xl font-bold tabular-nums text-primary">
                        {area.count}
                      </span>
                      <span className="text-xs font-medium text-muted">
                        active donor{area.count === 1 ? '' : 's'}
                      </span>
                    </div>

                    {area.bloodTypes.length > 0 ? (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                          By blood type
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {area.bloodTypes.map((bt) => (
                            <Badge key={bt.bloodType} variant="rejected">
                              {bt.bloodType} · {bt.count}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted">
                        No active donors registered in this barangay.
                      </p>
                    )}

                    <div className="border-t border-border pt-2.5">
                      <Link
                        href={`/admin/donors?q=${encodeURIComponent(area.name)}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-secondary"
                      >
                        <span>View donors in {area.name}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            )
          })}

          {areas.map((area) => (
            <Marker
              key={`${area.name}-label`}
              position={[area.lat, area.lng]}
              icon={countIcons[area.name]}
              interactive={false}
              keyboard={false}
            />
          ))}
        </MapContainer>

        {showWheelHint && (
          <div
            role="status"
            className="pointer-events-none absolute left-1/2 top-3 z-[400] -translate-x-1/2 rounded-md bg-foreground/90 px-3 py-1.5 text-xs font-medium text-white shadow-md"
          >
            Hold Ctrl or focus map to zoom
          </div>
        )}

        <TouchPanToggleButton
          unlocked={touchUnlocked}
          onToggle={() => setTouchUnlocked((prev) => !prev)}
        />
      </div>

      {tileError && (
        <AlertBanner variant="warning">
          Map background tiles could not load cleanly. Markers remain interactive, or use the barangay panel beside the map.
        </AlertBanner>
      )}
    </div>
  )
}
