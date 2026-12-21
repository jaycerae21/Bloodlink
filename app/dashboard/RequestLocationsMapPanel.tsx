'use client'

import { ArrowUpRight, ExternalLink } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useMemo, useState } from 'react'
import {
  REQUEST_LOCATIONS,
  REQUEST_LOCATION_TYPE_LABELS,
  type RequestLocation,
} from '@/app/request-locations'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Loader } from '@/components/ui/Loader'
import {
  LocationLookupBox,
  type BrowserMapOrigin,
} from '@/components/ui/LocationLookupBox'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Skeleton, SkeletonMap } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
  hasVerifiedSiteCoordinates,
  rankRequestLocations,
} from '@/lib/geo'

const RequestLocationsLeafletMap = dynamic(
  () => import('@/app/dashboard/RequestLocationsLeafletMap'),
  {
    ssr: false,
    loading: () => (
      <SkeletonMap
        heightClass="h-[60dvh] min-h-[300px] max-h-[440px] lg:h-[440px] lg:max-h-none"
        label="Loading request locations map..."
      />
    ),
  },
)

export function RequestLocationsMapPanel({
  profileBarangay,
  onRequestBloodHere,
}: {
  profileBarangay: string
  onRequestBloodHere: (hospital: string) => void
}) {
  const [selectedLocationId, setSelectedLocationId] = useState<string>(
    REQUEST_LOCATIONS[0].id,
  )
  const [mapFocusTick, setMapFocusTick] = useState(0)
  const [locationFocusTick, setLocationFocusTick] = useState(0)
  const [resetViewTick, setResetViewTick] = useState(0)

  const [userOrigin, setUserOrigin] = useState<BrowserMapOrigin | null>(null)
  const [isLocating, setIsLocating] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  const rankingResult = useMemo(() => {
    if (!userOrigin) return null
    return rankRequestLocations(
      { lat: userOrigin.lat, lng: userOrigin.lng },
      REQUEST_LOCATIONS,
    )
  }, [userOrigin])

  const nearestLocationId = rankingResult?.ranked[0]?.location.id ?? null

  const handleOriginSelect = (origin: BrowserMapOrigin) => {
    const result = rankRequestLocations(
      { lat: origin.lat, lng: origin.lng },
      REQUEST_LOCATIONS,
    )
    setUserOrigin(origin)

    const nearest = result.ranked[0]
    if (nearest) {
      setSelectedLocationId(nearest.location.id)
      const sourceNote =
        origin.source === 'barangay' && origin.barangayName
          ? ` based on Barangay ${origin.barangayName}`
          : ''
      setAnnouncement(
        `Nearest verified facility${sourceNote}: ${nearest.location.name}, ${nearest.distanceLabel} (straight-line distance, approx.).`,
      )
    }
    setLocationFocusTick((t) => t + 1)
  }

  const handleClearLocation = () => {
    setUserOrigin(null)
    setSelectedLocationId(REQUEST_LOCATIONS[0].id)
    setResetViewTick((t) => t + 1)
    setAnnouncement('Location cleared. Showing Manolo Fortich request locations.')
  }

  const displayList: {
    location: RequestLocation
    distanceLabel: string | null
    isNearest: boolean
    verifiedPin: boolean
  }[] = useMemo(() => {
    if (!rankingResult) {
      return REQUEST_LOCATIONS.map((location) => ({
        location,
        distanceLabel: null,
        isNearest: false,
        verifiedPin: hasVerifiedSiteCoordinates(location),
      }))
    }

    return [
      ...rankingResult.ranked.map((item, idx) => ({
        location: item.location,
        distanceLabel: item.distanceLabel,
        isNearest: idx === 0,
        verifiedPin: true,
      })),
      ...rankingResult.unverifiedLocations.map((location) => ({
        location,
        distanceLabel: null,
        isNearest: false,
        verifiedPin: false,
      })),
    ]
  }, [rankingResult])

  const unverifiedLocations = useMemo(
    () => REQUEST_LOCATIONS.filter((loc) => !hasVerifiedSiteCoordinates(loc)),
    [],
  )

  return (
    <Card className="animate-fade-up space-y-5" padding="lg">
      <CardHeader>
        <div className="min-w-0">
          <SectionLabel tone="secondary">Where to request blood</SectionLabel>
          <CardTitle className="mt-1 text-2xl">
            Manolo Fortich partner hospitals &amp; clinics
          </CardTitle>
          <p className="mt-1 text-xs text-muted">
            Select a partner facility to view directions or start a blood request with that hospital pre-selected.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <Badge variant="neutral">{REQUEST_LOCATIONS.length} facilities</Badge>
        </div>
      </CardHeader>

      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <LocationLookupBox
        sectionLabel="Find nearest facility"
        promptLead="To show you the nearest place to request blood:"
        fallbackHintNoun="facility"
        profileBarangay={profileBarangay}
        origin={userOrigin}
        isLocating={isLocating}
        onOriginSelect={handleOriginSelect}
        onLocatingChange={setIsLocating}
        onClear={handleClearLocation}
        onAnnounce={setAnnouncement}
      />

      {unverifiedLocations.length > 0 && (
        <AlertBanner variant="info">
          Coordinates pending on-site confirmation (excluded from map pins and distance ranking):{' '}
          {unverifiedLocations.map((loc) => loc.name).join(', ')}. You can still open Google Maps search or request blood directly below.
        </AlertBanner>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <RequestLocationsLeafletMap
            selectedLocationId={selectedLocationId}
            focusTick={mapFocusTick}
            onSelectLocation={(id) => {
              setSelectedLocationId(id)
              setMapFocusTick((t) => t + 1)
            }}
            onRequestBloodHere={onRequestBloodHere}
            userOrigin={userOrigin}
            nearestLocationId={nearestLocationId}
            locationFocusTick={locationFocusTick}
            resetViewTick={resetViewTick}
          />
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4 lg:col-span-4">
          <div className="min-h-[44px] border-b border-border pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionLabel tone={userOrigin ? 'secondary' : 'muted'}>
                {userOrigin ? 'Nearest verified facility' : 'Request locations'}
              </SectionLabel>
              {isLocating ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary">
                  <Loader size="xs" />
                  <span>Finding nearest...</span>
                </span>
              ) : userOrigin ? (
                <Badge
                  variant={
                    userOrigin.source === 'barangay' ? 'neutral' : 'secondary'
                  }
                >
                  {userOrigin.source === 'barangay'
                    ? 'Based on your barangay'
                    : 'Based on your location'}
                </Badge>
              ) : null}
            </div>
            <div className="mt-1.5 min-h-[18px]">
              {isLocating ? (
                <Skeleton className="h-3.5 w-44" />
              ) : userOrigin ? (
                <p className="text-xs text-muted">
                  {userOrigin.source === 'barangay' && userOrigin.barangayName
                    ? `${userOrigin.barangayName} · straight-line distance, approx.`
                    : 'Ranked nearest-first · straight-line distance, approx.'}
                </p>
              ) : (
                <p className="text-xs text-muted">
                  Use your location or barangay above to rank verified facilities by distance.
                </p>
              )}
            </div>
          </div>

          <ul className="space-y-2.5">
            {displayList.map(({ location, distanceLabel, isNearest, verifiedPin }) => {
              const selected = location.id === selectedLocationId
              const typeLabel = REQUEST_LOCATION_TYPE_LABELS[location.type]
              const directionsHref = verifiedPin
                ? buildGoogleMapsDirectionsUrl(
                    { lat: location.lat as number, lng: location.lng as number },
                    userOrigin ? { lat: userOrigin.lat, lng: userOrigin.lng } : null,
                  )
                : buildGoogleMapsSearchUrl(`${location.name}, ${location.address}`)

              return (
                <li
                  key={location.id}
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
                      setSelectedLocationId(location.id)
                      if (verifiedPin) {
                        setMapFocusTick((t) => t + 1)
                      }
                    }}
                    className="w-full min-h-[44px] text-left focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary">
                          #{location.order}
                        </span>
                        {isNearest && <Badge variant="available">Nearest</Badge>}
                        {!verifiedPin && (
                          <Badge variant="pending">Coordinates TODO</Badge>
                        )}
                      </div>
                      <Badge
                        variant={
                          location.tone === 'secondary' ? 'secondary' : 'neutral'
                        }
                      >
                        {typeLabel}
                      </Badge>
                    </div>

                    <p className="mt-1.5 text-sm font-semibold text-foreground">
                      {location.name}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {location.address}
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

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                    <a
                      href={directionsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-secondary hover:underline focus-visible:outline-2 focus-visible:outline-secondary sm:min-h-[36px]"
                    >
                      <span>{verifiedPin ? 'Get directions' : 'Search in Maps'}</span>
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                    {location.hospitalValue && (
                      <button
                        type="button"
                        onClick={() => onRequestBloodHere(location.hospitalValue!)}
                        className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-secondary sm:min-h-[36px] cursor-pointer"
                      >
                        <span>Request blood here</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    )}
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
