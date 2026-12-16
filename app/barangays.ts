export const barangays = [
  'Agusan Canyon',
  'Alae',
  'Dahilayan',
  'Dalirig',
  'Damilag',
  'Diclum',
  'Guilang-guilang',
  'Kalugmanan',
  'Lindaban',
  'Lingion',
  'Lunocan',
  'Maluko',
  'Mambatangan',
  'Mampayag',
  'Mantibugao',
  'Minsuro',
  'San Miguel',
  'Sankanan',
  'Santiago',
  'Sto. Niño',
  'Tankulan',
  'Ticala',
] as const

export type BarangayName = (typeof barangays)[number]

export type BarangayCoordinate = {
  readonly name: BarangayName
  readonly lat: number
  readonly lng: number
}

export const BARANGAY_COORDINATES: readonly BarangayCoordinate[] = [
  { name: 'Agusan Canyon', lat: 8.347, lng: 124.89 },
  { name: 'Alae', lat: 8.412, lng: 124.886 },
  { name: 'Dahilayan', lat: 8.37, lng: 124.95 },
  { name: 'Dalirig', lat: 8.39, lng: 124.93 },
  { name: 'Damilag', lat: 8.358, lng: 124.9 },
  { name: 'Diclum', lat: 8.42, lng: 124.92 },
  { name: 'Guilang-guilang', lat: 8.39, lng: 124.97 },
  { name: 'Kalugmanan', lat: 8.326, lng: 124.86 },
  { name: 'Lindaban', lat: 8.35, lng: 124.82 },
  { name: 'Lingion', lat: 8.338, lng: 124.78 },
  { name: 'Lunocan', lat: 8.305, lng: 124.83 },
  { name: 'Maluko', lat: 8.355, lng: 124.75 },
  { name: 'Mambatangan', lat: 8.421, lng: 124.84 },
  { name: 'Mampayag', lat: 8.395, lng: 124.76 },
  { name: 'Mantibugao', lat: 8.318, lng: 124.9 },
  { name: 'Minsuro', lat: 8.435, lng: 124.78 },
  { name: 'San Miguel', lat: 8.29, lng: 124.82 },
  { name: 'Sankanan', lat: 8.298, lng: 124.72 },
  { name: 'Santiago', lat: 8.425, lng: 124.93 },
  { name: 'Sto. Niño', lat: 8.44, lng: 124.87 },
  { name: 'Tankulan', lat: 8.379, lng: 124.85 },
  { name: 'Ticala', lat: 8.323, lng: 124.77 },
] as const

export function getBarangayCoordinate(
  name: string | null | undefined,
): BarangayCoordinate | null {
  if (!name) return null
  const normalized = name.trim().toLowerCase()
  if (!normalized || normalized === 'not set') return null
  return (
    BARANGAY_COORDINATES.find(
      (entry) => entry.name.toLowerCase() === normalized,
    ) ?? null
  )
}
