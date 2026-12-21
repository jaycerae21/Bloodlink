'use client'

import { ExternalLink } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useMemo, useState } from 'react'
import type { DonorMapOrigin } from '@/app/dashboard/DonorLeafletMap'
import { DONATION_SITES, type DonationSite } from '@/app/donation-sites'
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
  const [isLocating, setIsLocating] = useState(false)
  const [announcement, setAnnouncement] = useState<string>('')

  const rankingResult = useMemo(() => {
    if (!donorLocation) return null
    return rankDonationSites(
      { lat: donorLocation.lat, lng: donorLocation.lng },
      DONATION_SITES,
    )
  }, [donorLocation])

  const nearestSiteId = rankingResult?.ranked[0]?.site.id ?? null

  const applyOrigin = (origin: BrowserMapOrigin) => {
    const result = rankDonationSites(
      { lat: origin.lat, lng: origin.lng },
      DONATION_SITES,
    )
    setDonorLocation(origin)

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
  }

  const handleClearLocation = () => {
    setDonorLocation(null)
    setSelectedSiteId(DONATION_SITES[0].id)
    setResetViewTick((t) => t + 1)
    setAnnouncement(
      'Location cleared. Showing all 3 Manolo Fortich donation venues.',
    )
  }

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

      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <LocationLookupBox
        sectionLabel="Find nearest venue"
        promptLead="To show you the nearest donation venue:"
        fallbackHintNoun="venue"
        profileBarangay={profileBarangay}
        origin={donorLocation}
        isLocating={isLocating}
        onOriginSelect={applyOrigin}
        onLocatingChange={setIsLocating}
        onClear={handleClearLocation}
        onAnnounce={setAnnouncement}
      />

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
