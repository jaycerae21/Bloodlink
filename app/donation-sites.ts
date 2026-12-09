export type DonationSite = {
  id: 'mho' | 'tankulan-court' | 'nbsc'
  order: 1 | 2 | 3
  shortName: string
  name: string
  address: string
  lat: number
  lng: number
  notes: string | null
  hours: string | null
  tone: 'primary' | 'secondary' | 'accent'
}

export const DONATION_SITES: readonly DonationSite[] = [
  {
    id: 'mho',
    order: 1,
    shortName: 'MHO',
    name: 'MHO (Municipal Health Office)',
    address: 'Sayre Highway, Tankulan, Manolo Fortich, Bukidnon',
    lat: 8.3717309,
    lng: 124.8565153,
    notes: 'At/near Manolo Fortich Municipal Hall (OSM way/178244134 — confirm annex entrance on site).',
    hours: null,
    tone: 'primary',
  },
  {
    id: 'tankulan-court',
    order: 2,
    shortName: 'Tankulan Court',
    name: 'Barangay Tankulan Covered Court',
    address: 'Tankulan, Manolo Fortich, Bukidnon',
    lat: 8.369239,
    lng: 124.869224,
    notes: 'Community blood donation venue (please confirm exact pin on site).',
    hours: null,
    tone: 'secondary',
  },
  {
    id: 'nbsc',
    order: 3,
    shortName: 'NBSC',
    name: 'Northern Bukidnon State College (NBSC)',
    address: 'Sitio Kihare, Tankulan, Manolo Fortich, Bukidnon',
    lat: 8.3602769,
    lng: 124.8683567,
    notes: 'Main campus grounds (OSM way/1118206988 — please confirm on site).',
    hours: null,
    tone: 'accent',
  },
] as const
