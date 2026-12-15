'use client'

import L from 'leaflet'
import { ExternalLink } from 'lucide-react'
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
import { DONATION_SITES, type DonationSite } from '@/app/donation-sites'
import { AlertBanner } from '@/components/ui/AlertBanner'
import {
  LeafletZoomControls,
  MANOLO_FORTICH_BOUNDS,
  MAP_PALETTE,
  MapResizeWatcher,
  TouchDragController,
  TouchPanToggleButton,
  WheelZoomHintController,
  prefersReducedMotion,
} from '@/components/ui/LeafletMapControls'
import { Loader } from '@/components/ui/Loader'
import { SectionLabel } from '@/components/ui/SectionLabel'

const TONE_PALETTE: Record<
  DonationSite['tone'],
  { color: string; fillColor: string }
> = {
  primary: MAP_PALETTE.primary,
  secondary: MAP_PALETTE.secondary,
  accent: MAP_PALETTE.accent,
}

function getAllSitesBounds(): [[number, number], [number, number]] {
  const lats = DONATION_SITES.map((s) => s.lat)
  const lngs = DONATION_SITES.map((s) => s.lng)
  return [
    [Math.min(...lats), Math.min(...lngs)],
    [Math.max(...lats), Math.max(...lngs)],
  ]
}

function VenueMapController({
  selectedSite,
  focusTick,
  circleRefs,
  allBounds,
}: {
  selectedSite: DonationSite
  focusTick: number
  circleRefs: React.RefObject<Record<string, L.CircleMarker | null>>
  allBounds: [[number, number], [number, number]]
}) {
  const map = useMap()
  const fittedInitialRef = useRef(false)

  useEffect(() => {
    if (!fittedInitialRef.current) {
      fittedInitialRef.current = true
      map.fitBounds(allBounds, { padding: [48, 48], maxZoom: 15, animate: false })
      return
    }
  }, [map, allBounds])

  useEffect(() => {
    if (focusTick === 0) return

    const target: [number, number] = [selectedSite.lat, selectedSite.lng]
    const zoomTarget = Math.max(map.getZoom(), 14)

    if (prefersReducedMotion()) {
      map.setView(target, zoomTarget, { animate: false })
    } else {
      map.flyTo(target, zoomTarget, { duration: 0.45 })
    }

    const marker = circleRefs.current?.[selectedSite.id]
    if (marker) {
      const timer = window.setTimeout(() => {
        marker.openPopup()
      }, prefersReducedMotion() ? 0 : 250)
      return () => window.clearTimeout(timer)
    }
  }, [focusTick, selectedSite, map, circleRefs])

  return null
}

export default function DonorLeafletMap({
  selectedSiteId = DONATION_SITES[0].id,
  focusTick = 0,
  onSelectSite,
}: {
  selectedSiteId?: DonationSite['id']
  focusTick?: number
  onSelectSite?: (siteId: DonationSite['id']) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const circleRefs = useRef<Record<string, L.CircleMarker | null>>({})
  const [touchUnlocked, setTouchUnlocked] = useState(false)
  const [tilesLoaded, setTilesLoaded] = useState(false)
  const [tileError, setTileError] = useState(false)
  const [showWheelHint, setShowWheelHint] = useState(false)

  const allBounds = useMemo(() => getAllSitesBounds(), [])
  const selectedSite =
    DONATION_SITES.find((site) => site.id === selectedSiteId) ?? DONATION_SITES[0]

  const numberIcons = useMemo(() => {
    const map: Record<string, L.DivIcon> = {}
    for (const site of DONATION_SITES) {
      map[site.id] = L.divIcon({
        className: 'pointer-events-none bg-transparent border-0',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        html: `<span style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;font-family:var(--font-mono),ui-monospace,monospace;font-variant-numeric:tabular-nums;font-size:11px;font-weight:700;color:#FFFFFF;text-shadow:0 1px 2px rgba(0,0,0,0.4);">${site.order}</span>`,
      })
    }
    return map
  }, [])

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
        aria-label="Map of Manolo Fortich donation venues"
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
          center={[8.367, 124.864]}
          zoom={13}
          minZoom={11}
          maxZoom={17}
          maxBounds={MANOLO_FORTICH_BOUNDS}
          maxBoundsViscosity={0.85}
          zoomControl={false}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <VenueMapController
            selectedSite={selectedSite}
            focusTick={focusTick}
            circleRefs={circleRefs}
            allBounds={allBounds}
          />
          <MapResizeWatcher containerRef={containerRef} />
          <TouchDragController interactive={touchUnlocked} />
          <WheelZoomHintController
            containerRef={containerRef}
            onWheelBlocked={handleWheelBlocked}
          />
          <LeafletZoomControls resetBounds={allBounds} />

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

          {DONATION_SITES.map((site) => {
            const isSelected = site.id === selectedSite.id
            const palette = TONE_PALETTE[site.tone]
            const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${site.lat},${site.lng}`

            return (
              <CircleMarker
                key={site.id}
                ref={(el) => {
                  circleRefs.current[site.id] = el
                }}
                center={[site.lat, site.lng]}
                radius={isSelected ? 17 : 14}
                pathOptions={{
                  color: isSelected ? MAP_PALETTE.selectedStroke : palette.color,
                  fillColor: palette.fillColor,
                  fillOpacity: isSelected ? 0.98 : 0.88,
                  weight: isSelected ? 3 : 2,
                }}
                eventHandlers={{
                  click: () => onSelectSite?.(site.id),
                }}
              >
                <Tooltip
                  direction="top"
                  offset={[0, -14]}
                  className="bloodlink-tooltip"
                >
                  {site.order}. {site.name}
                </Tooltip>
                <Popup className="bloodlink-popup">
                  <div className="min-w-[220px] max-w-[270px] space-y-2.5 p-4 pr-8 text-left">
                    <div>
                      <SectionLabel tone={site.tone === 'secondary' ? 'secondary' : 'primary'}>
                        Venue #{site.order} · {site.shortName}
                      </SectionLabel>
                      <h3 className="mt-1 text-sm font-bold leading-snug text-foreground">
                        {site.name}
                      </h3>
                    </div>

                    <p className="text-xs leading-relaxed text-muted">
                      {site.address}
                    </p>

                    {site.notes && (
                      <p className="text-[11px] leading-relaxed text-muted-subtle">
                        {site.notes}
                      </p>
                    )}

                    {site.hours && (
                      <p className="font-mono text-[11px] text-foreground">
                        Hours: {site.hours}
                      </p>
                    )}

                    <div className="border-t border-border pt-2">
                      <a
                        href={directionsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-secondary"
                      >
                        <span>Get directions</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            )
          })}

          {DONATION_SITES.map((site) => (
            <Marker
              key={`${site.id}-num`}
              position={[site.lat, site.lng]}
              icon={numberIcons[site.id]}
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
          Map background tiles could not load cleanly. Venue pins and the venue list below remain active.
        </AlertBanner>
      )}
    </div>
  )
}
