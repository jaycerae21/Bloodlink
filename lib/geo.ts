import type { DonationSite } from '@/app/donation-sites'

export type GeoPoint = {
  lat: number
  lng: number
}

export type RankedDonationSite = {
  site: DonationSite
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
 * Excludes any site whose coordinates are missing/invalid or explicitly flagged TODO.
 */
export function hasVerifiedSiteCoordinates(site: DonationSite): boolean {
  if (!Number.isFinite(site.lat) || !Number.isFinite(site.lng)) {
    return false
  }
  if (site.notes && /\bTODO\b/i.test(site.notes)) {
    return false
  }
  return true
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
  const ranked: RankedDonationSite[] = []
  const unverifiedSites: DonationSite[] = []

  for (const site of sites) {
    if (!hasVerifiedSiteCoordinates(site)) {
      unverifiedSites.push(site)
      continue
    }
    const distanceMeters = haversineDistanceMeters(origin, {
      lat: site.lat,
      lng: site.lng,
    })
    ranked.push({
      site,
      distanceMeters,
      distanceLabel: formatApproxDistance(distanceMeters),
    })
  }

  ranked.sort((a, b) => a.distanceMeters - b.distanceMeters)

  return { ranked, unverifiedSites }
}

/**
 * Builds a plain Google Maps Directions URL without any API key.
 * Includes origin only when the donor's current or barangay position is known.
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
