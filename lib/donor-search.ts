import {
  BLOOD_TYPES,
  isUnknownBloodType,
  type BLOOD_TYPES as BloodTypeTuple,
  type PROFILE_BLOOD_TYPES as ProfileBloodTypeTuple,
} from '@/lib/constants'

export type BloodTypeCode = (typeof BloodTypeTuple)[number]
export type ProfileBloodTypeCode = (typeof ProfileBloodTypeTuple)[number]

export type DonorSearchTarget = {
  full_name?: string | null
  blood_type?: string | null
  barangay?: string | null
  contact_number?: string | null
}

export type DonorSearchPlan =
  | { kind: 'empty'; normalizedQuery: string }
  | { kind: 'blood_type'; normalizedQuery: string; bloodType: ProfileBloodTypeCode }
  | {
      kind: 'text'
      normalizedQuery: string
      escapedFullLike: string
      initials: string[] | null
      singleLetter: string | null
      words: string[]
    }

const MAX_QUERY_LENGTH = 80

const BLOOD_TYPE_SET = new Set<string>(BLOOD_TYPES)

/**
 * Normalizes user input into a canonical ABO/Rh blood type (e.g. "o positive" -> "O+")
 * or "Unknown" for explicit "n/a" / "unknown" queries.
 * Returns null for ambiguous single letters (e.g. "A", "O") or two-letter initials
 * (e.g. "na" which collides with initials N.A. and names/barangays) so name searches remain intact.
 */
export function normalizeBloodTypeQuery(raw: string): ProfileBloodTypeCode | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\b(blood\s*type|type|blood)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!cleaned) return null

  if (
    cleaned === 'n/a' ||
    cleaned === 'n / a' ||
    cleaned === 'n.a.' ||
    cleaned === 'n.a' ||
    cleaned === 'unknown'
  ) {
    return 'Unknown'
  }

  const compact = cleaned
    .replace(/\bpositive\b|\bpos\b/g, '+')
    .replace(/\bnegative\b|\bneg\b/g, '-')
    .replace(/\s+/g, '')
    .toUpperCase()

  if (/^(AB|A|B|O)[+-]$/.test(compact) && BLOOD_TYPE_SET.has(compact)) {
    return compact as BloodTypeCode
  }

  return null
}

/**
 * Escapes SQL LIKE wildcards (`\`, `%`, `_`) so user characters are treated literally.
 */
export function escapeSqlLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

/**
 * Removes PostgREST `.or()` filter syntax delimiters so a filter string stays safe.
 */
export function sanitizePostgrestFilterValue(value: string): string {
  return value.replace(/[,()*]/g, '').trim()
}

/**
 * Detects single-letter or multi-letter initials queries ("J", "JD", "J.D.", "J D").
 * Returns uppercase single-character tokens, or null if the query is a regular word.
 */
export function parseInitialsQuery(raw: string): {
  singleLetter: string | null
  initials: string[] | null
} {
  const trimmed = raw.trim()
  if (!trimmed) return { singleLetter: null, initials: null }

  // Single letter ("J" or "J.")
  if (/^[A-Za-z]\.?$/.test(trimmed)) {
    return {
      singleLetter: trimmed[0].toLowerCase(),
      initials: null,
    }
  }

  // Dotted initials ("J.D.", "j. d.", "J.D.C.")
  if (/^[A-Za-z](?:\s*\.\s*[A-Za-z]){1,2}\.?$/.test(trimmed)) {
    const letters = trimmed
      .replace(/[^A-Za-z]/g, '')
      .toLowerCase()
      .split('')
    return { singleLetter: null, initials: letters }
  }

  // Space-separated single letters ("j d", "j d c")
  if (/^[A-Za-z](?:\s+[A-Za-z]){1,2}$/.test(trimmed)) {
    const letters = trimmed
      .replace(/\s+/g, '')
      .toLowerCase()
      .split('')
    return { singleLetter: null, initials: letters }
  }

  // Compact 2-letter initials ("JD", "jd")
  if (/^[A-Za-z]{2}$/.test(trimmed)) {
    return {
      singleLetter: null,
      initials: trimmed.toLowerCase().split(''),
    }
  }

  return { singleLetter: null, initials: null }
}

export function sanitizeSearchQuery(raw: string | undefined | null): string {
  if (!raw) return ''
  return raw.trim().replace(/\s+/g, ' ').slice(0, MAX_QUERY_LENGTH)
}

export function buildDonorSearchPlan(raw: string | undefined | null): DonorSearchPlan {
  const normalizedQuery = sanitizeSearchQuery(raw)
  if (!normalizedQuery) {
    return { kind: 'empty', normalizedQuery: '' }
  }

  const bloodType = normalizeBloodTypeQuery(normalizedQuery)
  if (bloodType) {
    return {
      kind: 'blood_type',
      normalizedQuery,
      bloodType,
    }
  }

  const { singleLetter, initials } = parseInitialsQuery(normalizedQuery)
  const words = normalizedQuery
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)

  return {
    kind: 'text',
    normalizedQuery,
    escapedFullLike: escapeSqlLike(sanitizePostgrestFilterValue(normalizedQuery)),
    initials,
    singleLetter,
    words,
  }
}

function nameMatchesInitials(fullName: string, initials: string[]): boolean {
  const words = fullName
    .trim()
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

  if (words.length < initials.length) return false

  // First + last name initials fit (e.g. "JD" or "JC" matches "Juan Dela Cruz" if first=J, last=C; "JD" matches "Jose Diaz")
  if (initials.length === 2) {
    const firstInitial = words[0][0]
    const lastInitial = words[words.length - 1][0]
    if (firstInitial === initials[0] && lastInitial === initials[1]) {
      return true
    }
  }

  // Ordered subsequence across word starting letters (e.g. "JD" -> "Juan Dela Cruz", "JDC" -> "Juan Dela Cruz")
  let wordIndex = 0
  for (const letter of initials) {
    while (wordIndex < words.length && words[wordIndex][0] !== letter) {
      wordIndex += 1
    }
    if (wordIndex >= words.length) return false
    wordIndex += 1
  }
  return true
}

export function matchesDonorSearch(
  donor: DonorSearchTarget,
  plan: DonorSearchPlan,
): boolean {
  if (plan.kind === 'empty') return true

  if (plan.kind === 'blood_type') {
    if (plan.bloodType === 'Unknown') {
      return isUnknownBloodType(donor.blood_type)
    }
    return (donor.blood_type ?? '').trim().toUpperCase() === plan.bloodType
  }

  const fullName = (donor.full_name ?? '').trim().toLowerCase()
  const barangay = (donor.barangay ?? '').trim().toLowerCase()
  const contact = (donor.contact_number ?? '').trim().toLowerCase()

  // Single letter matches donor names starting with that letter (e.g. "J" -> "Juan Dela Cruz")
  if (plan.singleLetter) {
    return fullName.startsWith(plan.singleLetter)
  }

  if (plan.initials && fullName && nameMatchesInitials(fullName, plan.initials)) {
    return true
  }

  const qLower = plan.normalizedQuery.toLowerCase()

  if (
    fullName.includes(qLower) ||
    barangay.includes(qLower) ||
    contact.includes(qLower)
  ) {
    return true
  }

  // Multi-word partial name match across full name / barangay ("juan cruz" matches "Juan Dela Cruz")
  if (plan.words.length > 1) {
    const combined = `${fullName} ${barangay}`
    if (plan.words.every((word) => combined.includes(word))) {
      return true
    }
  }

  return false
}
