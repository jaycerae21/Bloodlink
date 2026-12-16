'use client'

import L from 'leaflet'
import { ExternalLink } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Circle,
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
import { buildGoogleMapsDirectionsUrl, formatApproxDistance } from '@/lib/geo'

export type DonorMapOrigin = {
  lat: number
  lng: number
  accuracyMeters: number | null
  source: 'gps' | 'barangay'
  barangayName?: string
}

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

function computeExpandedBounds(
  origin: DonorMapOrigin,
): [[number, number], [number, number]] {
  const [[minLat, minLng], [maxLat, maxLng]] = MANOLO_FORTICH_BOUNDS
  const pad = 0.04
  return [
    [Math.min(minLat, origin.lat - pad), Math.min(minLng, origin.lng - pad)],
    [Math.max(maxLat, origin.lat + pad), Math.max(maxLng, origin.lng + pad)],
  ]
}

function VenueMapController({
  selectedSite,
  focusTick,
  circleRefs,
  allBounds,
  donorLocation,
  nearestSite,
  locationFocusTick,
  resetViewTick,
}: {
  selectedSite: DonationSite
  focusTick: number
  circleRefs: React.RefObject<Record<string, L.CircleMarker | null>>
  allBounds: [[number, number], [number, number]]
  donorLocation: DonorMapOrigin | null
  nearestSite: DonationSite | null
  locationFocusTick: number
  resetViewTick: number
}) {
  const map = useMap()
  const fittedInitialRef = useRef(false)
  const lastLocationTickRef = useRef(0)
  const lastResetTickRef = useRef(0)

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

  useEffect(() => {
    if (locationFocusTick === 0 || locationFocusTick === lastLocationTickRef.current) {
      return
    }
    lastLocationTickRef.current = locationFocusTick
    if (!donorLocation) return

    map.setMaxBounds(computeExpandedBounds(donorLocation))

    const points: [number, number][] = [[donorLocation.lat, donorLocation.lng]]
    if (nearestSite) {
      points.push([nearestSite.lat, nearestSite.lng])
    } else {
      for (const site of DONATION_SITES) {
        points.push([site.lat, site.lng])
      }
    }

    const bounds = L.latLngBounds(points)
    map.fitBounds(bounds, {
      padding: [56, 56],
      maxZoom: 15,
      animate: !prefersReducedMotion(),
    })
  }, [locationFocusTick, donorLocation, nearestSite, map])

  useEffect(() => {
    if (resetViewTick === 0 || resetViewTick === lastResetTickRef.current) {
      return
    }
    lastResetTickRef.current = resetViewTick

    map.closePopup()
    map.setMaxBounds(MANOLO_FORTICH_BOUNDS)
    map.fitBounds(allBounds, {
      padding: [48, 48],
      maxZoom: 15,
      animate: !prefersReducedMotion(),
    })
  }, [resetViewTick, allBounds, map])

  return null
}

export default function DonorLeafletMap({
  selectedSiteId = DONATION_SITES[0].id,
  focusTick = 0,
  onSelectSite,
  donorLocation = null,
  nearestSiteId = null,
  locationFocusTick = 0,
  resetViewTick = 0,
}: {
  selectedSiteId?: DonationSite['id']
  focusTick?: number
  onSelectSite?: (siteId: DonationSite['id']) => void
  donorLocation?: DonorMapOrigin | null
  nearestSiteId?: DonationSite['id'] | null
  locationFocusTick?: number
  resetViewTick?: number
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
  const nearestSite = useMemo(
    () =>
      nearestSiteId
        ? DONATION_SITES.find((site) => site.id === nearestSiteId) ?? null
        : null,
    [nearestSiteId],
  )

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

  const donorMarkerLabel = donorLocation
    ? donorLocation.source === 'barangay' && donorLocation.barangayName
      ? `Based on Barangay ${donorLocation.barangayName}`
      : 'You are here'
    : 'You are here'

  // Inline SVG DivIcon avoids external marker PNG requests under strict CSP.
  const donorIcon = useMemo(() => {
    const safeLabel = donorMarkerLabel.replace(/"/g, '&quot;')
    return L.divIcon({
      className: 'bg-transparent border-0',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<span role="img" aria-label="${safeLabel}" style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;"><svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="#00CED1" fill-opacity="0.28" stroke="#111111" stroke-width="2"/><circle cx="14" cy="14" r="6" fill="#00CED1" stroke="#FFFFFF" stroke-width="2"/></svg></span>`,
    })
  }, [donorMarkerLabel])

  const handleWheelBlocked = useCallback(() => {
    setShowWheelHint(true)
  }, [])

  useEffect(() => {
    if (!showWheelHint) return
    const timer = window.setTimeout(() => setShowWheelHint(false), 2200)
    return () => window.clearTimeout(timer)
  }, [showWheelHint])

  const activeResetBounds = useMemo<[[number, number], [number, number]]>(() => {
    if (!donorLocation) return allBounds
    const targetSite = nearestSite ?? DONATION_SITES[0]
    return [
      [
        Math.min(donorLocation.lat, targetSite.lat),
        Math.min(donorLocation.lng, targetSite.lng),
      ],
      [
        Math.max(donorLocation.lat, targetSite.lat),
        Math.max(donorLocation.lng, targetSite.lng),
      ],
    ]
  }, [donorLocation, nearestSite, allBounds])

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
            donorLocation={donorLocation}
            nearestSite={nearestSite}
            locationFocusTick={locationFocusTick}
            resetViewTick={resetViewTick}
          />
          <MapResizeWatcher containerRef={containerRef} />
          <TouchDragController interactive={touchUnlocked} />
          <WheelZoomHintController
            containerRef={containerRef}
            onWheelBlocked={handleWheelBlocked}
          />
          <LeafletZoomControls resetBounds={activeResetBounds} />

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

          {donorLocation &&
            donorLocation.source === 'gps' &&
            donorLocation.accuracyMeters != null &&
            donorLocation.accuracyMeters > 0 && (
              <Circle
                center={[donorLocation.lat, donorLocation.lng]}
                radius={donorLocation.accuracyMeters}
                interactive={false}
                pathOptions={{
                  color: '#366A97',
                  weight: 1.5,
                  opacity: 0.55,
                  fillColor: '#00CED1',
                  fillOpacity: 0.14,
                }}
              />
            )}

          {donorLocation && (
            <Marker
              position={[donorLocation.lat, donorLocation.lng]}
              icon={donorIcon}
              alt={donorMarkerLabel}
              title={donorMarkerLabel}
              zIndexOffset={500}
            >
              <Tooltip
                direction="top"
                offset={[0, -14]}
                className="bloodlink-tooltip"
              >
                {donorMarkerLabel}
              </Tooltip>
              <Popup className="bloodlink-popup">
                <div className="min-w-[200px] max-w-[260px] space-y-2 p-4 pr-8 text-left">
                  <SectionLabel tone="secondary">
                    {donorLocation.source === 'barangay'
                      ? 'Barangay reference'
                      : 'Current device location'}
                  </SectionLabel>
                  <h3 className="text-sm font-bold leading-snug text-foreground">
                    {donorMarkerLabel}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted">
                    {donorLocation.source === 'barangay'
                      ? 'Approximate center of your selected barangay. Stays on your device.'
                      : donorLocation.accuracyMeters != null
                        ? `Estimated accuracy: ~${formatApproxDistance(donorLocation.accuracyMeters)}. Stays on your device.`
                        : 'Stays on your device.'}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {DONATION_SITES.map((site) => {
            const isSelected = site.id === selectedSite.id
            const isNearest = site.id === nearestSiteId
            const palette = TONE_PALETTE[site.tone]
            const directionsHref = buildGoogleMapsDirectionsUrl(
              { lat: site.lat, lng: site.lng },
              donorLocation
                ? { lat: donorLocation.lat, lng: donorLocation.lng }
                : null,
            )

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
                  {isNearest ? ' (Nearest)' : ''}
                </Tooltip>
                <Popup className="bloodlink-popup">
                  <div className="min-w-[220px] max-w-[270px] space-y-2.5 p-4 pr-8 text-left">
                    <div>
                      <SectionLabel tone={site.tone === 'secondary' ? 'secondary' : 'primary'}>
                        Venue #{site.order} · {site.shortName}
                        {isNearest ? ' · Nearest' : ''}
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
