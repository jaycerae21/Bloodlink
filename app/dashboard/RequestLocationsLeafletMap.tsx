'use client'

import L from 'leaflet'
import { ArrowUpRight, ExternalLink } from 'lucide-react'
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
import {
  REQUEST_LOCATIONS,
  REQUEST_LOCATION_TYPE_LABELS,
  type RequestLocation,
} from '@/app/request-locations'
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
import type { BrowserMapOrigin } from '@/components/ui/LocationLookupBox'
import { SectionLabel } from '@/components/ui/SectionLabel'
import {
  buildGoogleMapsDirectionsUrl,
  formatApproxDistance,
  hasVerifiedSiteCoordinates,
} from '@/lib/geo'

const TONE_PALETTE: Record<
  RequestLocation['tone'],
  { color: string; fillColor: string }
> = {
  primary: MAP_PALETTE.primary,
  secondary: MAP_PALETTE.secondary,
  accent: MAP_PALETTE.accent,
}

const VERIFIED_REQUEST_LOCATIONS = REQUEST_LOCATIONS.filter(
  hasVerifiedSiteCoordinates,
)

function getAllRequestBounds(): [[number, number], [number, number]] {
  if (VERIFIED_REQUEST_LOCATIONS.length === 0) {
    return MANOLO_FORTICH_BOUNDS
  }
  const lats = VERIFIED_REQUEST_LOCATIONS.map((s) => s.lat as number)
  const lngs = VERIFIED_REQUEST_LOCATIONS.map((s) => s.lng as number)
  const pad = 0.025
  return [
    [Math.min(...lats) - pad, Math.min(...lngs) - pad],
    [Math.max(...lats) + pad, Math.max(...lngs) + pad],
  ]
}

function computeExpandedBounds(
  origin: BrowserMapOrigin,
): [[number, number], [number, number]] {
  const [[minLat, minLng], [maxLat, maxLng]] = MANOLO_FORTICH_BOUNDS
  const pad = 0.04
  return [
    [Math.min(minLat, origin.lat - pad), Math.min(minLng, origin.lng - pad)],
    [Math.max(maxLat, origin.lat + pad), Math.max(maxLng, origin.lng + pad)],
  ]
}

function RequestLocationsController({
  selectedLocation,
  focusTick,
  circleRefs,
  allBounds,
  userOrigin,
  nearestLocation,
  locationFocusTick,
  resetViewTick,
}: {
  selectedLocation: RequestLocation
  focusTick: number
  circleRefs: React.RefObject<Record<string, L.CircleMarker | null>>
  allBounds: [[number, number], [number, number]]
  userOrigin: BrowserMapOrigin | null
  nearestLocation: RequestLocation | null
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
      map.fitBounds(allBounds, { padding: [48, 48], maxZoom: 14, animate: false })
    }
  }, [map, allBounds])

  useEffect(() => {
    if (focusTick === 0) return
    if (!hasVerifiedSiteCoordinates(selectedLocation)) return

    const target: [number, number] = [
      selectedLocation.lat as number,
      selectedLocation.lng as number,
    ]
    const zoomTarget = Math.max(map.getZoom(), 14)

    if (prefersReducedMotion()) {
      map.setView(target, zoomTarget, { animate: false })
    } else {
      map.flyTo(target, zoomTarget, { duration: 0.45 })
    }

    const marker = circleRefs.current?.[selectedLocation.id]
    if (marker) {
      const timer = window.setTimeout(() => {
        marker.openPopup()
      }, prefersReducedMotion() ? 0 : 250)
      return () => window.clearTimeout(timer)
    }
  }, [focusTick, selectedLocation, map, circleRefs])

  useEffect(() => {
    if (locationFocusTick === 0 || locationFocusTick === lastLocationTickRef.current) {
      return
    }
    lastLocationTickRef.current = locationFocusTick
    if (!userOrigin) return

    map.setMaxBounds(computeExpandedBounds(userOrigin))

    const points: [number, number][] = [[userOrigin.lat, userOrigin.lng]]
    if (nearestLocation && hasVerifiedSiteCoordinates(nearestLocation)) {
      points.push([nearestLocation.lat as number, nearestLocation.lng as number])
    } else {
      for (const loc of VERIFIED_REQUEST_LOCATIONS) {
        points.push([loc.lat as number, loc.lng as number])
      }
    }

    const bounds = L.latLngBounds(points)
    map.fitBounds(bounds, {
      padding: [56, 56],
      maxZoom: 14,
      animate: !prefersReducedMotion(),
    })
  }, [locationFocusTick, userOrigin, nearestLocation, map])

  useEffect(() => {
    if (resetViewTick === 0 || resetViewTick === lastResetTickRef.current) {
      return
    }
    lastResetTickRef.current = resetViewTick

    map.closePopup()
    map.setMaxBounds(MANOLO_FORTICH_BOUNDS)
    map.fitBounds(allBounds, {
      padding: [48, 48],
      maxZoom: 14,
      animate: !prefersReducedMotion(),
    })
  }, [resetViewTick, allBounds, map])

  return null
}

export default function RequestLocationsLeafletMap({
  selectedLocationId = REQUEST_LOCATIONS[0].id,
  focusTick = 0,
  onSelectLocation,
  onRequestBloodHere,
  userOrigin = null,
  nearestLocationId = null,
  locationFocusTick = 0,
  resetViewTick = 0,
}: {
  selectedLocationId?: string
  focusTick?: number
  onSelectLocation?: (id: string) => void
  onRequestBloodHere?: (hospital: string) => void
  userOrigin?: BrowserMapOrigin | null
  nearestLocationId?: string | null
  locationFocusTick?: number
  resetViewTick?: number
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const circleRefs = useRef<Record<string, L.CircleMarker | null>>({})
  const [touchUnlocked, setTouchUnlocked] = useState(false)
  const [tilesLoaded, setTilesLoaded] = useState(false)
  const [tileError, setTileError] = useState(false)
  const [showWheelHint, setShowWheelHint] = useState(false)

  const allBounds = useMemo(() => getAllRequestBounds(), [])
  const selectedLocation =
    REQUEST_LOCATIONS.find((loc) => loc.id === selectedLocationId) ??
    REQUEST_LOCATIONS[0]
  const nearestLocation = useMemo(
    () =>
      nearestLocationId
        ? REQUEST_LOCATIONS.find((loc) => loc.id === nearestLocationId) ?? null
        : null,
    [nearestLocationId],
  )

  const numberIcons = useMemo(() => {
    const map: Record<string, L.DivIcon> = {}
    for (const loc of VERIFIED_REQUEST_LOCATIONS) {
      map[loc.id] = L.divIcon({
        className: 'pointer-events-none bg-transparent border-0',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        html: `<span style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;font-family:var(--font-mono),ui-monospace,monospace;font-variant-numeric:tabular-nums;font-size:11px;font-weight:700;color:#FFFFFF;text-shadow:0 1px 2px rgba(0,0,0,0.4);">${loc.order}</span>`,
      })
    }
    return map
  }, [])

  const originMarkerLabel = userOrigin
    ? userOrigin.source === 'barangay' && userOrigin.barangayName
      ? `Based on Barangay ${userOrigin.barangayName}`
      : 'You are here'
    : 'You are here'

  const originIcon = useMemo(() => {
    const safeLabel = originMarkerLabel.replace(/"/g, '&quot;')
    return L.divIcon({
      className: 'bg-transparent border-0',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<span role="img" aria-label="${safeLabel}" style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;"><svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="#00CED1" fill-opacity="0.28" stroke="#111111" stroke-width="2"/><circle cx="14" cy="14" r="6" fill="#00CED1" stroke="#FFFFFF" stroke-width="2"/></svg></span>`,
    })
  }, [originMarkerLabel])

  const handleWheelBlocked = useCallback(() => {
    setShowWheelHint(true)
  }, [])

  useEffect(() => {
    if (!showWheelHint) return
    const timer = window.setTimeout(() => setShowWheelHint(false), 2200)
    return () => window.clearTimeout(timer)
  }, [showWheelHint])

  const activeResetBounds = useMemo<[[number, number], [number, number]]>(() => {
    if (!userOrigin || VERIFIED_REQUEST_LOCATIONS.length === 0) return allBounds
    const target =
      nearestLocation && hasVerifiedSiteCoordinates(nearestLocation)
        ? nearestLocation
        : VERIFIED_REQUEST_LOCATIONS[0]
    const targetLat = target.lat as number
    const targetLng = target.lng as number
    return [
      [Math.min(userOrigin.lat, targetLat), Math.min(userOrigin.lng, targetLng)],
      [Math.max(userOrigin.lat, targetLat), Math.max(userOrigin.lng, targetLng)],
    ]
  }, [userOrigin, nearestLocation, allBounds])

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        tabIndex={0}
        aria-label="Map of places to request blood in Manolo Fortich"
        className="relative z-0 h-[60dvh] min-h-[300px] max-h-[440px] overflow-hidden rounded-lg border border-border bg-surface-muted focus-visible:outline-2 focus-visible:outline-secondary lg:h-[440px] lg:max-h-none"
      >
        {!tilesLoaded && !tileError && (
          <div
            aria-hidden="true"
            className="animate-shimmer pointer-events-none absolute inset-0 z-[10] flex flex-col items-center justify-center gap-2 bg-surface-muted/80"
          >
            <Loader size="md" />
            <span className="rounded-md border border-border bg-surface/90 px-3 py-1.5 text-xs font-medium text-muted">
              Loading request locations map...
            </span>
          </div>
        )}

        <MapContainer
          center={[8.38497, 124.83906]}
          zoom={13}
          minZoom={11}
          maxZoom={17}
          maxBounds={MANOLO_FORTICH_BOUNDS}
          maxBoundsViscosity={0.85}
          zoomControl={false}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <RequestLocationsController
            selectedLocation={selectedLocation}
            focusTick={focusTick}
            circleRefs={circleRefs}
            allBounds={allBounds}
            userOrigin={userOrigin}
            nearestLocation={nearestLocation}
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

          {userOrigin &&
            userOrigin.source === 'gps' &&
            userOrigin.accuracyMeters != null &&
            userOrigin.accuracyMeters > 0 && (
              <Circle
                center={[userOrigin.lat, userOrigin.lng]}
                radius={userOrigin.accuracyMeters}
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

          {userOrigin && (
            <Marker
              position={[userOrigin.lat, userOrigin.lng]}
              icon={originIcon}
              alt={originMarkerLabel}
              title={originMarkerLabel}
              zIndexOffset={500}
            >
              <Tooltip
                direction="top"
                offset={[0, -14]}
                className="bloodlink-tooltip"
              >
                {originMarkerLabel}
              </Tooltip>
              <Popup className="bloodlink-popup">
                <div className="min-w-[200px] max-w-[260px] space-y-2 p-4 pr-8 text-left">
                  <SectionLabel tone="secondary">
                    {userOrigin.source === 'barangay'
                      ? 'Barangay reference'
                      : 'Current device location'}
                  </SectionLabel>
                  <h3 className="text-sm font-bold leading-snug text-foreground">
                    {originMarkerLabel}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted">
                    {userOrigin.source === 'barangay'
                      ? 'Approximate center of your selected barangay. Stays on your device.'
                      : userOrigin.accuracyMeters != null
                        ? `Estimated accuracy: ~${formatApproxDistance(userOrigin.accuracyMeters)}. Stays on your device.`
                        : 'Stays on your device.'}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {VERIFIED_REQUEST_LOCATIONS.map((loc) => {
            const lat = loc.lat as number
            const lng = loc.lng as number
            const isSelected = loc.id === selectedLocation.id
            const isNearest = loc.id === nearestLocationId
            const palette = TONE_PALETTE[loc.tone]
            const directionsHref = buildGoogleMapsDirectionsUrl(
              { lat, lng },
              userOrigin ? { lat: userOrigin.lat, lng: userOrigin.lng } : null,
            )
            const typeLabel = REQUEST_LOCATION_TYPE_LABELS[loc.type]

            return (
              <CircleMarker
                key={loc.id}
                ref={(el) => {
                  circleRefs.current[loc.id] = el
                }}
                center={[lat, lng]}
                radius={isSelected ? 17 : 14}
                pathOptions={{
                  color: isSelected ? MAP_PALETTE.selectedStroke : palette.color,
                  fillColor: palette.fillColor,
                  fillOpacity: isSelected ? 0.98 : 0.88,
                  weight: isSelected ? 3 : 2,
                }}
                eventHandlers={{
                  click: () => onSelectLocation?.(loc.id),
                }}
              >
                <Tooltip
                  direction="top"
                  offset={[0, -14]}
                  className="bloodlink-tooltip"
                >
                  {loc.order}. {loc.name}
                  {isNearest ? ' (Nearest)' : ''}
                </Tooltip>
                <Popup className="bloodlink-popup">
                  <div className="min-w-[230px] max-w-[280px] space-y-2.5 p-4 pr-8 text-left">
                    <div>
                      <SectionLabel tone={loc.tone === 'secondary' ? 'secondary' : 'primary'}>
                        {typeLabel}
                        {isNearest ? ' · Nearest' : ''}
                      </SectionLabel>
                      <h3 className="mt-1 text-sm font-bold leading-snug text-foreground">
                        {loc.name}
                      </h3>
                    </div>

                    <p className="text-xs leading-relaxed text-muted">
                      {loc.address}
                    </p>

                    {loc.phone && (
                      <p className="font-mono text-[11px] text-foreground">
                        Phone: {loc.phone}
                      </p>
                    )}
                    {loc.hours && (
                      <p className="font-mono text-[11px] text-foreground">
                        Hours: {loc.hours}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                      <a
                        href={directionsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-secondary"
                      >
                        <span>Get directions</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                      {loc.hospitalValue && onRequestBloodHere && (
                        <button
                          type="button"
                          onClick={() => onRequestBloodHere(loc.hospitalValue!)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
                        >
                          <span>Request blood here</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            )
          })}

          {VERIFIED_REQUEST_LOCATIONS.map((loc) => (
            <Marker
              key={`${loc.id}-num`}
              position={[loc.lat as number, loc.lng as number]}
              icon={numberIcons[loc.id]}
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
          Map background tiles could not load cleanly. Verified pins and the request locations list below remain active.
        </AlertBanner>
      )}
    </div>
  )
}
