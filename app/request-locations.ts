import { hospitals } from '@/app/hospitals'

export type RequestLocationType = 'hospital' | 'clinic' | 'blood_bank'

export type RequestLocation = {
  id: string
  order: number
  shortName: string
  name: string
  type: RequestLocationType
  address: string
  lat: number | null
  lng: number | null
  phone: string | null
  hours: string | null
  hospitalValue: (typeof hospitals)[number] | null
  source: string
  notes: string | null
  tone: 'primary' | 'secondary' | 'accent'
}

export const REQUEST_LOCATION_TYPE_LABELS: Record<RequestLocationType, string> = {
  hospital: 'Hospital',
  clinic: 'Clinic',
  blood_bank: 'Blood bank',
}

/**
 * Authoritative list of places in/near Manolo Fortich where blood can be requested.
 * Distinct from app/donation-sites.ts (which lists donor collection venues).
 */
export const REQUEST_LOCATIONS: readonly RequestLocation[] = [
  {
    id: 'bukidnon-provincial-hospital',
    order: 1,
    shortName: 'BPH Manolo Fortich',
    name: 'Bukidnon Provincial Hospital – Manolo Fortich',
    type: 'hospital',
    address: 'Sayre Highway, San Miguel, Manolo Fortich, Bukidnon',
    lat: 8.38497,
    lng: 124.83906,
    phone: null,
    hours: null,
    hospitalValue: hospitals[0],
    source: 'OpenStreetMap Way 177509173 (amenity=hospital, building=yes)',
    notes: 'Main hospital building along Sayre Highway (OSM way/177509173 — please confirm on site).',
    tone: 'primary',
  },
  {
    id: 'phillips-memorial-hospital',
    order: 2,
    shortName: 'Phillips Memorial',
    name: 'Phillips Memorial Hospital',
    type: 'hospital',
    address: 'Camp Phillips, Agusan Canyon, Manolo Fortich, Bukidnon',
    lat: null,
    lng: null,
    phone: null,
    hours: null,
    hospitalValue: hospitals[1],
    source: 'PhilHealth / Del Monte directory (no exact OSM hospital building pin verified)',
    notes: 'TODO: Confirm exact hospital entrance/building coordinates on site in Camp Phillips, Agusan Canyon. Excluded from distance ranking until verified.',
    tone: 'secondary',
  },
  {
    id: 'mission-buenaventure-clinic',
    order: 3,
    shortName: 'Mission Buenaventure',
    name: 'Mission Buenaventure Care Family Clinic OPC',
    type: 'clinic',
    address: 'JCA-Bunani Building, Purok 9, Centro Damilag, Manolo Fortich, 8703 Bukidnon',
    lat: null,
    lng: null,
    phone: null,
    hours: null,
    hospitalValue: hospitals[2],
    source: 'HealthSpace.ph / Intellicare / Avega directory listing (no OSM building pin verified)',
    notes: 'TODO: Confirm exact clinic entrance/building coordinates on site in Purok 9, Centro Damilag. Excluded from distance ranking until verified.',
    tone: 'accent',
  },
] as const
