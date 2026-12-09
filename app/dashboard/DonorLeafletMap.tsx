'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from 'react-leaflet'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Loader } from '@/components/ui/Loader'
import {
  LeafletZoomControls,
  MANOLO_FORTICH_BOUNDS,
  MapResizeWatcher,
  TouchDragController,
  TouchPanToggleButton,
  WheelZoomHintController,
} from '@/components/ui/LeafletMapControls'
import { SectionLabel } from '@/components/ui/SectionLabel'

const VENUE_CENTER: [number, number] = [8.370485, 124.86287]
const VENUE_DEFAULT_ZOOM = 14

export default function DonorLeafletMap() {
  const containerRef = useRef<HTMLDivElement | null>(null)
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

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        tabIndex={0}
        aria-label="Manolo Fortich donation venues map"
        className="relative z-0 h-[60dvh] min-h-[300px] max-h-[440px] overflow-hidden rounded-lg border border-border bg-surface-muted focus-visible:outline-2 focus-visible:outline-secondary lg:h-[440px] lg:max-h-none"
      >
        {!tilesLoaded && !tileError && (
          <div
            aria-hidden="true"
            className="animate-shimmer pointer-events-none absolute inset-0 z-[10] flex flex-col items-center justify-center gap-2 bg-surface-muted/80"
          >
            <Loader size="md" />
            <span className="rounded-md border border-border bg-surface/90 px-3 py-1.5 text-xs font-medium text-muted">
              Loading venue map tiles...
            </span>
          </div>
        )}

        <MapContainer
          center={VENUE_CENTER}
          zoom={VENUE_DEFAULT_ZOOM}
          minZoom={11}
          maxZoom={17}
          maxBounds={MANOLO_FORTICH_BOUNDS}
          maxBoundsViscosity={0.85}
          zoomControl={false}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <MapResizeWatcher containerRef={containerRef} />
          <TouchDragController interactive={touchUnlocked} />
          <WheelZoomHintController
            containerRef={containerRef}
            onWheelBlocked={handleWheelBlocked}
          />
          <LeafletZoomControls
            resetCenter={VENUE_CENTER}
            resetZoom={VENUE_DEFAULT_ZOOM}
          />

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

          <CircleMarker
            center={[8.3717309, 124.8565153]}
            radius={11}
            pathOptions={{
              color: '#961B1B',
              fillColor: '#B22222',
              fillOpacity: 0.92,
              weight: 2,
            }}
          >
            <Tooltip direction="top" offset={[0, -10]} className="bloodlink-tooltip">
              Municipal Health Office (MHO)
            </Tooltip>
            <Popup className="bloodlink-popup">
              <div className="min-w-[210px] max-w-[260px] space-y-1.5 p-4 pr-8 text-left">
                <SectionLabel>Primary health center</SectionLabel>
                <p className="text-sm font-bold text-foreground">
                  Municipal Health Office (MHO)
                </p>
                <p className="text-xs leading-relaxed text-muted">
                  Near Manolo Fortich Municipal Hall, Sayre Highway, Tankulan.
                </p>
              </div>
            </Popup>
          </CircleMarker>

          <CircleMarker
            center={[8.369239, 124.869224]}
            radius={11}
            pathOptions={{
              color: '#3A6D99',
              fillColor: '#4682B4',
              fillOpacity: 0.92,
              weight: 2,
            }}
          >
            <Tooltip direction="top" offset={[0, -10]} className="bloodlink-tooltip">
              Barangay Tankulan Covered Court
            </Tooltip>
            <Popup className="bloodlink-popup">
              <div className="min-w-[210px] max-w-[260px] space-y-1.5 p-4 pr-8 text-left">
                <SectionLabel tone="secondary">Drive venue</SectionLabel>
                <p className="text-sm font-bold text-foreground">
                  Barangay Tankulan Covered Court
                </p>
                <p className="text-xs leading-relaxed text-muted">
                  Scheduled community blood donation venue in Tankulan.
                </p>
              </div>
            </Popup>
          </CircleMarker>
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
          Map background tiles could not load cleanly. Venue markers are still active above.
        </AlertBanner>
      )}
    </div>
  )
}
