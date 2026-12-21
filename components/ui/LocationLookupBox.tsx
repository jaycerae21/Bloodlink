'use client'

import { LocateFixed, MapPin, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  barangays,
  getBarangayCoordinate,
  type BarangayCoordinate,
} from '@/app/barangays'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { formatApproxDistance } from '@/lib/geo'

export type BrowserMapOrigin = {
  lat: number
  lng: number
  accuracyMeters: number | null
  source: 'gps' | 'barangay'
  barangayName?: string
}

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

type LocationLookupBoxProps = {
  sectionLabel: string
  promptLead: string
  fallbackHintNoun: string
  profileBarangay: string
  origin: BrowserMapOrigin | null
  isLocating: boolean
  onOriginSelect: (origin: BrowserMapOrigin) => void
  onLocatingChange: (locating: boolean) => void
  onClear: () => void
  onAnnounce: (message: string) => void
}

/**
 * Shared browser-only optional location & barangay fallback controls.
 * Coordinates stay strictly in browser component state (never sent to the server, stored, or logged).
 */
export function LocationLookupBox({
  sectionLabel,
  promptLead,
  fallbackHintNoun,
  profileBarangay,
  origin,
  isLocating,
  onOriginSelect,
  onLocatingChange,
  onClear,
  onAnnounce,
}: LocationLookupBoxProps) {
  const [permissionState, setPermissionState] =
    useState<BrowserPermissionState>('unknown')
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

  const applyBarangayCoordinate = useCallback(
    (coord: BarangayCoordinate) => {
      setSelectedBarangay(coord.name)
      setLocationError(null)
      onOriginSelect({
        lat: coord.lat,
        lng: coord.lng,
        accuracyMeters: null,
        source: 'barangay',
        barangayName: coord.name,
      })
    },
    [onOriginSelect],
  )

  const handleRequestLocation = () => {
    if (isLocating) return
    setLocationError(null)

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      const msg =
        'Location access requires a secure (HTTPS) connection. Use your barangay below instead.'
      setLocationError({ kind: 'insecure', message: msg })
      setShowBarangayFallback(true)
      onAnnounce(msg)
      return
    }

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      const msg =
        'This browser does not support device location. Use your barangay below instead.'
      setLocationError({ kind: 'unsupported', message: msg })
      setShowBarangayFallback(true)
      onAnnounce(msg)
      return
    }

    onLocatingChange(true)
    onAnnounce('Checking your device location.')

    clearLocateGuardTimer()
    locateGuardTimerRef.current = window.setTimeout(() => {
      onLocatingChange(false)
      const msg =
        'Location request timed out. Try again or use your barangay below.'
      setLocationError({ kind: 'timeout', message: msg })
      setShowBarangayFallback(true)
      onAnnounce(msg)
    }, GEOLOCATION_OPTIONS.timeout! + 1500)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        clearLocateGuardTimer()
        onLocatingChange(false)
        setPermissionState('granted')
        setLocationError(null)

        const { latitude, longitude, accuracy } = position.coords
        onOriginSelect({
          lat: latitude,
          lng: longitude,
          accuracyMeters: Number.isFinite(accuracy) ? accuracy : null,
          source: 'gps',
        })
      },
      (error) => {
        clearLocateGuardTimer()
        onLocatingChange(false)
        setShowBarangayFallback(true)

        if (error.code === error.PERMISSION_DENIED) {
          setPermissionState('denied')
          const msg =
            'Location permission was denied. To re-enable it, open your browser site settings (lock or settings icon in the address bar), set Location to Allow, and try again — or use your barangay below.'
          setLocationError({ kind: 'denied', message: msg })
          onAnnounce(msg)
          return
        }

        if (error.code === error.POSITION_UNAVAILABLE) {
          const msg =
            'Your device could not determine a location right now. Check GPS or network signal, or use your barangay below.'
          setLocationError({ kind: 'unavailable', message: msg })
          onAnnounce(msg)
          return
        }

        if (error.code === error.TIMEOUT) {
          const msg =
            'Location request timed out after 10 seconds. Try again or use your barangay below.'
          setLocationError({ kind: 'timeout', message: msg })
          onAnnounce(msg)
          return
        }

        const msg =
          'Could not read your device location. Try again or use your barangay below.'
        setLocationError({ kind: 'unknown', message: msg })
        onAnnounce(msg)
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
      onAnnounce(
        `Select one of the 22 Manolo Fortich barangays to rank ${fallbackHintNoun}s.`,
      )
    }
  }

  const handleBarangaySelectChange = (value: string) => {
    setSelectedBarangay(value)
    const coord = getBarangayCoordinate(value)
    if (coord) {
      applyBarangayCoordinate(coord)
    }
  }

  const handleClear = () => {
    clearLocateGuardTimer()
    onLocatingChange(false)
    setLocationError(null)
    onClear()
  }

  const isLowAccuracyGps =
    origin?.source === 'gps' &&
    origin.accuracyMeters != null &&
    origin.accuracyMeters > 1000

  const isDenied = permissionState === 'denied'

  return (
    <div className="space-y-3 rounded-lg border border-border bg-background p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <SectionLabel tone="secondary">{sectionLabel}</SectionLabel>
            <Badge variant="pending">PLACEHOLDER — DPO/Legal Review</Badge>
          </div>
          <p className="text-xs leading-relaxed text-muted text-pretty">
            <strong className="font-semibold text-foreground">{promptLead}</strong>{' '}
            Your location stays on your device. We do not save or send it. Sharing your location is optional.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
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

          {origin && (
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={handleClear}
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
          {origin.accuracyMeters != null
            ? ` (within ~${formatApproxDistance(origin.accuracyMeters)})`
            : ''}
          .
        </AlertBanner>
      )}

      {(showBarangayFallback || isDenied || origin?.source === 'barangay') && (
        <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-7">
            <Select
              compact
              label="Choose Manolo Fortich barangay"
              value={selectedBarangay}
              onChange={(event) => handleBarangaySelectChange(event.target.value)}
              hint={
                profileBarangayCoord
                  ? `Your profile barangay is ${profileBarangayCoord.name}. Distances are calculated from the barangay center.`
                  : `Your profile barangay is not set. Pick one of the 22 barangays to estimate the nearest ${fallbackHintNoun}.`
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
            origin?.barangayName !== profileBarangayCoord.name && (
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
  )
}
