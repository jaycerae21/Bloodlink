import type { DonationSite } from '@/app/donation-sites'
import type { RequestLocation } from '@/app/request-locations'

export type GeoPoint = {
  lat: number
  lng: number
}

export type LocatableItem = {
  lat: number | null
  lng: number | null
  notes?: string | null
}

export type RankedGeoItem<T extends LocatableItem> = {
  item: T
  distanceMeters: number
  distanceLabel: string
}

export type RankedDonationSite = {
  site: DonationSite
  distanceMeters: number
  distanceLabel: string
}

export type RankedRequestLocation = {
  location: RequestLocation
  distanceMeters: number
  distanceLabel: string
}

const EARTH_RADIUS_METERS = 6_371_000

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

/**
 * Computes great-circle straight-line distance in meters between two WGS84 points.
 */
export function haversineDistanceMeters(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const lat1 = toRadians(a.lat)
  const lat2 = toRadians(b.lat)

  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)

  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))

  return EARTH_RADIUS_METERS * c
}

/**
 * Formats straight-line distance cleanly: meters under 1 km, one-decimal km otherwise.
 */
export function formatApproxDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—'
  if (meters < 1000) {
    return `${Math.round(meters)} m`
  }
  return `${(meters / 1000).toFixed(1)} km`
}

/**
 * Excludes any site/location whose coordinates are missing/invalid or explicitly flagged TODO.
 */
export function hasVerifiedSiteCoordinates(site: LocatableItem): boolean {
  if (
    site.lat === null ||
    site.lng === null ||
    !Number.isFinite(site.lat) ||
    !Number.isFinite(site.lng)
  ) {
    return false
  }
  if (site.notes && /\bTODO\b/i.test(site.notes)) {
    return false
  }
  return true
}

export function rankLocatableItems<T extends LocatableItem>(
  origin: GeoPoint,
  items: readonly T[],
): {
  ranked: RankedGeoItem<T>[]
  unverifiedItems: T[]
} {
  const ranked: RankedGeoItem<T>[] = []
  const unverifiedItems: T[] = []

  for (const item of items) {
    if (!hasVerifiedSiteCoordinates(item)) {
      unverifiedItems.push(item)
      continue
    }
    const distanceMeters = haversineDistanceMeters(origin, {
      lat: item.lat as number,
      lng: item.lng as number,
    })
    ranked.push({
      item,
      distanceMeters,
      distanceLabel: formatApproxDistance(distanceMeters),
    })
  }

  ranked.sort((a, b) => a.distanceMeters - b.distanceMeters)
  return { ranked, unverifiedItems }
}

/**
 * Ranks donation sites with verified coordinates nearest-first from an origin point.
 */
export function rankDonationSites(
  origin: GeoPoint,
  sites: readonly DonationSite[],
): {
  ranked: RankedDonationSite[]
  unverifiedSites: DonationSite[]
} {
  const { ranked, unverifiedItems } = rankLocatableItems(origin, sites)
  return {
    ranked: ranked.map(({ item, distanceMeters, distanceLabel }) => ({
      site: item,
      distanceMeters,
      distanceLabel,
    })),
    unverifiedSites: unverifiedItems,
  }
}

/**
 * Ranks blood request locations with verified coordinates nearest-first from an origin point.
 */
export function rankRequestLocations(
  origin: GeoPoint,
  locations: readonly RequestLocation[],
): {
  ranked: RankedRequestLocation[]
  unverifiedLocations: RequestLocation[]
} {
  const { ranked, unverifiedItems } = rankLocatableItems(origin, locations)
  return {
    ranked: ranked.map(({ item, distanceMeters, distanceLabel }) => ({
      location: item,
      distanceMeters,
      distanceLabel,
    })),
    unverifiedLocations: unverifiedItems,
  }
}

/**
 * Builds a plain Google Maps Directions URL without any API key.
 * Includes origin only when the user's current or barangay position is known.
 */
export function buildGoogleMapsDirectionsUrl(
  destination: GeoPoint,
  origin?: GeoPoint | null,
): string {
  const dest = `${destination.lat},${destination.lng}`
  if (
    origin &&
    Number.isFinite(origin.lat) &&
    Number.isFinite(origin.lng)
  ) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${dest}`
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`
}

export function buildGoogleMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
