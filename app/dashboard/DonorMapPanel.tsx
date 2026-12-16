'use client'

import { ExternalLink, LocateFixed, MapPin, X } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  barangays,
  getBarangayCoordinate,
  type BarangayCoordinate,
} from '@/app/barangays'
import type { DonorMapOrigin } from '@/app/dashboard/DonorLeafletMap'
import { DONATION_SITES, type DonationSite } from '@/app/donation-sites'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Loader } from '@/components/ui/Loader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { Skeleton, SkeletonMap } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import {
  buildGoogleMapsDirectionsUrl,
  formatApproxDistance,
  rankDonationSites,
} from '@/lib/geo'

const DonorLeafletMap = dynamic(
  () => import('@/app/dashboard/DonorLeafletMap'),
  {
    ssr: false,
    loading: () => (
      <SkeletonMap
        heightClass="h-[60dvh] min-h-[300px] max-h-[440px] lg:h-[440px] lg:max-h-none"
        label="Loading Manolo Fortich map..."
      />
    ),
  },
)

type BrowserPermissionState =
  | 'unknown'
  | 'unsupported'
  | 'prompt'
  | 'granted'
  | 'denied'

type LocationErrorState = {
  kind:
    | 'denied'
    | 'unavailable'
    | 'timeout'
    | 'insecure'
    | 'unsupported'
    | 'unknown'
  message: string
}

const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10_000,
  maximumAge: 60_000,
}

export function DonorMapPanel({
  profileBarangay,
}: {
  profileBarangay: string
}) {
  const [selectedSiteId, setSelectedSiteId] = useState<DonationSite['id']>(
    DONATION_SITES[0].id,
  )
  const [mapFocusTick, setMapFocusTick] = useState(0)
  const [locationFocusTick, setLocationFocusTick] = useState(0)
  const [resetViewTick, setResetViewTick] = useState(0)

  const [donorLocation, setDonorLocation] = useState<DonorMapOrigin | null>(null)
  const [permissionState, setPermissionState] =
    useState<BrowserPermissionState>('unknown')
  const [isLocating, setIsLocating] = useState(false)
  const [locationError, setLocationError] = useState<LocationErrorState | null>(
    null,
  )
  const [showBarangayFallback, setShowBarangayFallback] = useState(false)

  const profileBarangayCoord = useMemo(
    () => getBarangayCoordinate(profileBarangay),
    [profileBarangay],
  )
  const [selectedBarangay, setSelectedBarangay] = useState<string>(
    profileBarangayCoord?.name ?? '',
  )
  const [announcement, setAnnouncement] = useState<string>('')

  const locateGuardTimerRef = useRef<number | null>(null)

  const clearLocateGuardTimer = useCallback(() => {
    if (locateGuardTimerRef.current !== null) {
      window.clearTimeout(locateGuardTimerRef.current)
      locateGuardTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => clearLocateGuardTimer()
  }, [clearLocateGuardTimer])

  // Inspect browser geolocation permission state without prompting the user.
  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.permissions ||
      typeof navigator.permissions.query !== 'function'
    ) {
      return
    }

    let cancelled = false
    let statusRef: PermissionStatus | null = null

    const handleChange = () => {
      if (!statusRef || cancelled) return
      const next = statusRef.state as BrowserPermissionState
      setPermissionState(next)
      if (next === 'denied') {
        setShowBarangayFallback(true)
      } else if (next === 'granted' || next === 'prompt') {
        setLocationError((prev) => (prev?.kind === 'denied' ? null : prev))
      }
    }

    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((status) => {
        if (cancelled) return
        statusRef = status
        const next = status.state as BrowserPermissionState
        setPermissionState(next)
        if (next === 'denied') {
          setShowBarangayFallback(true)
        }
        status.addEventListener('change', handleChange)
      })
      .catch(() => {
        // Unsupported or blocked Permissions API: fall back to standard button behavior.
      })

    return () => {
      cancelled = true
      statusRef?.removeEventListener('change', handleChange)
    }
  }, [])

  const rankingResult = useMemo(() => {
    if (!donorLocation) return null
    return rankDonationSites(
      { lat: donorLocation.lat, lng: donorLocation.lng },
      DONATION_SITES,
    )
  }, [donorLocation])

  const nearestSiteId = rankingResult?.ranked[0]?.site.id ?? null

  const applyOrigin = useCallback((origin: DonorMapOrigin) => {
    const result = rankDonationSites(
      { lat: origin.lat, lng: origin.lng },
      DONATION_SITES,
    )
    setDonorLocation(origin)
    setLocationError(null)

    const nearest = result.ranked[0]
    if (nearest) {
      setSelectedSiteId(nearest.site.id)
      const sourceNote =
        origin.source === 'barangay' && origin.barangayName
          ? ` based on Barangay ${origin.barangayName}`
          : ''
      setAnnouncement(
        `Nearest venue${sourceNote}: ${nearest.site.shortName}, ${nearest.distanceLabel} (straight-line distance, approx.).`,
      )
    }
    setLocationFocusTick((t) => t + 1)
  }, [])

  const applyBarangayCoordinate = useCallback(
    (coord: BarangayCoordinate) => {
      setSelectedBarangay(coord.name)
      applyOrigin({
        lat: coord.lat,
        lng: coord.lng,
        accuracyMeters: null,
        source: 'barangay',
        barangayName: coord.name,
      })
    },
    [applyOrigin],
  )

  const handleRequestLocation = () => {
    if (isLocating) return
    setLocationError(null)

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      const msg =
        'Location access requires a secure (HTTPS) connection. Use your barangay below instead.'
      setLocationError({ kind: 'insecure', message: msg })
      setShowBarangayFallback(true)
      setAnnouncement(msg)
      return
    }

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      const msg =
        'This browser does not support device location. Use your barangay below instead.'
      setLocationError({ kind: 'unsupported', message: msg })
      setShowBarangayFallback(true)
      setAnnouncement(msg)
      return
    }

    setIsLocating(true)
    setAnnouncement('Checking your device location.')

    clearLocateGuardTimer()
    locateGuardTimerRef.current = window.setTimeout(() => {
      setIsLocating(false)
      const msg =
        'Location request timed out. Try again or use your barangay below.'
      setLocationError({ kind: 'timeout', message: msg })
      setShowBarangayFallback(true)
      setAnnouncement(msg)
    }, GEOLOCATION_OPTIONS.timeout! + 1500)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        clearLocateGuardTimer()
        setIsLocating(false)
        setPermissionState('granted')

        const { latitude, longitude, accuracy } = position.coords
        applyOrigin({
          lat: latitude,
          lng: longitude,
          accuracyMeters: Number.isFinite(accuracy) ? accuracy : null,
          source: 'gps',
        })
      },
      (error) => {
        clearLocateGuardTimer()
        setIsLocating(false)
        setShowBarangayFallback(true)

        if (error.code === error.PERMISSION_DENIED) {
          setPermissionState('denied')
          const msg =
            'Location permission was denied. To re-enable it, open your browser site settings (lock or settings icon in the address bar), set Location to Allow, and try again — or use your barangay below.'
          setLocationError({ kind: 'denied', message: msg })
          setAnnouncement(msg)
          return
        }

        if (error.code === error.POSITION_UNAVAILABLE) {
          const msg =
            'Your device could not determine a location right now. Check GPS or network signal, or use your barangay below.'
          setLocationError({ kind: 'unavailable', message: msg })
          setAnnouncement(msg)
          return
        }

        if (error.code === error.TIMEOUT) {
          const msg =
            'Location request timed out after 10 seconds. Try again or use your barangay below.'
          setLocationError({ kind: 'timeout', message: msg })
          setAnnouncement(msg)
          return
        }

        const msg =
          'Could not read your device location. Try again or use your barangay below.'
        setLocationError({ kind: 'unknown', message: msg })
        setAnnouncement(msg)
      },
      GEOLOCATION_OPTIONS,
    )
  }

  const handleUseBarangayFallback = () => {
    setShowBarangayFallback(true)
    const coord =
      getBarangayCoordinate(selectedBarangay) ?? profileBarangayCoord
    if (coord) {
      applyBarangayCoordinate(coord)
    } else {
      setAnnouncement('Select one of the 22 Manolo Fortich barangays to rank venues.')
    }
  }

  const handleBarangaySelectChange = (value: string) => {
    setSelectedBarangay(value)
    const coord = getBarangayCoordinate(value)
    if (coord) {
      applyBarangayCoordinate(coord)
    }
  }

  const handleClearLocation = () => {
    clearLocateGuardTimer()
    setIsLocating(false)
    setDonorLocation(null)
    setLocationError(null)
    setSelectedSiteId(DONATION_SITES[0].id)
    setResetViewTick((t) => t + 1)
    setAnnouncement(
      'Location cleared. Showing all 3 Manolo Fortich donation venues.',
    )
  }

  const isLowAccuracyGps =
    donorLocation?.source === 'gps' &&
    donorLocation.accuracyMeters != null &&
    donorLocation.accuracyMeters > 1000

  const isDenied = permissionState === 'denied'

  return (
    <Card className="animate-fade-up space-y-5" padding="lg">
      <CardHeader>
        <div className="min-w-0">
          <SectionLabel tone="secondary">Map of Manolo</SectionLabel>
          <CardTitle className="mt-1 text-2xl">
            Manolo Fortich donation venues
          </CardTitle>
          <p className="mt-1 text-xs text-muted">
            Select any marker or venue card below to pan the map and view directions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          {DONATION_SITES.map((site) => (
            <span key={site.id} className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  'h-2.5 w-2.5 rounded-full',
                  site.tone === 'primary'
                    ? 'bg-primary'
                    : site.tone === 'secondary'
                      ? 'bg-secondary'
                      : 'bg-accent',
                )}
              />
              <span>
                {site.order}. {site.shortName}
              </span>
            </span>
          ))}
        </div>
      </CardHeader>

      {/* Polite screen-reader announcements for location updates and errors */}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {/* Location Controls & Privacy Notice (Device-only, optional) */}
      <div className="space-y-3 rounded-lg border border-border bg-background p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <SectionLabel tone="secondary">Find nearest venue</SectionLabel>
              <Badge variant="pending">PLACEHOLDER — DPO/Legal Review</Badge>
            </div>
            <p className="text-xs leading-relaxed text-muted text-pretty">
              <strong className="font-semibold text-foreground">
                To show you the nearest donation venue:
              </strong>{' '}
              Your location stays on your device. We do not save or send it. Sharing your location is optional.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isDenied && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                loading={isLocating}
                onClick={handleRequestLocation}
                leftIcon={<LocateFixed className="h-4 w-4" />}
                className="min-h-[44px]"
              >
                {isLocating
                  ? 'Locating...'
                  : permissionState === 'granted'
                    ? 'Update my location'
                    : 'Use my location'}
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleUseBarangayFallback}
              leftIcon={<MapPin className="h-4 w-4" />}
              className="min-h-[44px]"
            >
              Use my barangay instead
            </Button>

            {donorLocation && (
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={handleClearLocation}
                leftIcon={<X className="h-4 w-4" />}
                className="min-h-[44px] border border-border-strong"
              >
                Clear my location
              </Button>
            )}
          </div>
        </div>

        {isDenied && !locationError && (
          <AlertBanner variant="info">
            Location access is currently blocked in your browser. Open your browser&apos;s site settings (lock or settings icon in the address bar), set Location to Allow, then reload — or choose your barangay below instead.
          </AlertBanner>
        )}

        {locationError && (
          <AlertBanner
            variant={locationError.kind === 'denied' ? 'info' : 'warning'}
          >
            {locationError.message}
          </AlertBanner>
        )}

        {isLowAccuracyGps && (
          <AlertBanner variant="warning">
            Your location is approximate. It may be less accurate on a computer
            {donorLocation.accuracyMeters != null
              ? ` (within ~${formatApproxDistance(donorLocation.accuracyMeters)})`
              : ''}
            .
          </AlertBanner>
        )}

        {(showBarangayFallback ||
          isDenied ||
          donorLocation?.source === 'barangay') && (
          <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-7">
              <Select
                compact
                label="Choose Manolo Fortich barangay"
                value={selectedBarangay}
                onChange={(event) =>
                  handleBarangaySelectChange(event.target.value)
                }
                hint={
                  profileBarangayCoord
                    ? `Your profile barangay is ${profileBarangayCoord.name}. Distances are calculated from the barangay center.`
                    : 'Your profile barangay is not set. Pick one of the 22 barangays to estimate the nearest venue.'
                }
              >
                <option value="" disabled>
                  Select a barangay
                </option>
                {barangays.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
            {profileBarangayCoord &&
              donorLocation?.barangayName !== profileBarangayCoord.name && (
                <div className="sm:col-span-5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => applyBarangayCoordinate(profileBarangayCoord)}
                    className="min-h-[44px] w-full sm:w-auto"
                  >
                    Use profile barangay ({profileBarangayCoord.name})
                  </Button>
                </div>
              )}
          </div>
        )}
      </div>

      {/* Bento Grid: Map (left/top) + Nearest/All Venues Card (right/below) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <DonorLeafletMap
            selectedSiteId={selectedSiteId}
            focusTick={mapFocusTick}
            onSelectSite={(siteId) => {
              setSelectedSiteId(siteId)
              setMapFocusTick((t) => t + 1)
            }}
            donorLocation={donorLocation}
            nearestSiteId={nearestSiteId}
            locationFocusTick={locationFocusTick}
            resetViewTick={resetViewTick}
          />
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4 lg:col-span-4">
          <div className="min-h-[44px] border-b border-border pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionLabel tone={donorLocation ? 'secondary' : 'muted'}>
                {donorLocation ? 'Nearest donation venue' : 'All 3 donation sites'}
              </SectionLabel>
              {isLocating ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary">
                  <Loader size="xs" />
                  <span>Finding nearest...</span>
                </span>
              ) : donorLocation ? (
                <Badge
                  variant={
                    donorLocation.source === 'barangay' ? 'neutral' : 'secondary'
                  }
                >
                  {donorLocation.source === 'barangay'
                    ? 'Based on your barangay'
                    : 'Based on your location'}
                </Badge>
              ) : null}
            </div>
            <div className="mt-1.5 min-h-[18px]">
              {isLocating ? (
                <Skeleton className="h-3.5 w-44" />
              ) : donorLocation ? (
                <p className="text-xs text-muted">
                  {donorLocation.source === 'barangay' && donorLocation.barangayName
                    ? `${donorLocation.barangayName} · straight-line distance, approx.`
                    : 'Ranked nearest-first · straight-line distance, approx.'}
                </p>
              ) : (
                <p className="text-xs text-muted">
                  Use your location or barangay above to rank by distance.
                </p>
              )}
            </div>
          </div>

          {rankingResult && rankingResult.unverifiedSites.length > 0 && (
            <AlertBanner variant="info">
              Excluded from distance ranking until coordinates are verified:{' '}
              {rankingResult.unverifiedSites.map((s) => s.shortName).join(', ')}.
            </AlertBanner>
          )}

          <ul className="space-y-2.5">
            {(rankingResult
              ? rankingResult.ranked.map((item, idx) => ({
                  site: item.site,
                  distanceLabel: item.distanceLabel,
                  isNearest: idx === 0,
                }))
              : DONATION_SITES.map((site) => ({
                  site,
                  distanceLabel: null,
                  isNearest: false,
                }))
            ).map(({ site, distanceLabel, isNearest }) => {
              const selected = site.id === selectedSiteId
              const directionsHref = buildGoogleMapsDirectionsUrl(
                { lat: site.lat, lng: site.lng },
                donorLocation
                  ? { lat: donorLocation.lat, lng: donorLocation.lng }
                  : null,
              )

              return (
                <li
                  key={site.id}
                  className={cn(
                    'rounded-lg border p-3.5 transition-colors',
                    isNearest && selected
                      ? 'border-secondary bg-secondary/[0.08] ring-1 ring-secondary'
                      : isNearest
                        ? 'border-secondary/60 bg-secondary/[0.04]'
                        : selected
                          ? 'border-primary bg-primary/[0.04]'
                          : 'border-border bg-surface hover:border-border-strong',
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedSiteId(site.id)
                      setMapFocusTick((t) => t + 1)
                    }}
                    className="w-full min-h-[44px] text-left focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary">
                          #{site.order}
                        </span>
                        {isNearest && (
                          <Badge variant="available">Nearest</Badge>
                        )}
                      </div>
                      <Badge
                        variant={
                          site.tone === 'secondary' ? 'secondary' : 'rejected'
                        }
                      >
                        {site.shortName}
                      </Badge>
                    </div>

                    <p className="mt-1.5 text-sm font-semibold text-foreground">
                      {site.name}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {site.address}
                    </p>

                    {distanceLabel && (
                      <p className="mt-2 flex flex-wrap items-baseline gap-1.5 text-xs">
                        <span className="font-mono font-bold tabular-nums text-foreground">
                          {distanceLabel}
                        </span>
                        <span className="text-muted">
                          straight-line distance, approx.
                        </span>
                      </p>
                    )}
                  </button>

                  <div className="mt-2.5 border-t border-border pt-2">
                    <a
                      href={directionsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-secondary sm:min-h-[36px]"
                    >
                      <span>Get directions</span>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </Card>
  )
}
