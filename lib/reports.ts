import {
  BLOOD_TYPES,
  UNKNOWN_BLOOD_TYPE_LABEL,
  formatBloodTypeLabel,
} from '@/lib/constants'

export type DatePreset = '7d' | '30d' | '90d' | 'year' | 'custom'

export type ReportSortField =
  | 'decided_at'
  | 'created_at'
  | 'patient_name'
  | 'blood_type'
  | 'units_needed'
  | 'hospital'
  | 'status'

export type ReportSortDir = 'asc' | 'desc'

export type ReportFilters = {
  preset: DatePreset
  fromDate: string
  toDate: string
  fromIso: string
  toIso: string
  bloodType: string
  barangay: string
  hospital: string
  urgency: string
  status: string
  sort: ReportSortField
  dir: ReportSortDir
  page: number
}

export type ReportRequestRow = {
  id: string
  requester_id?: string | null
  requester_role?: 'donor' | 'non_donor' | string | null
  requester_name: string
  requester_email: string
  patient_name: string
  barangay: string
  blood_type: string
  units_needed: number
  urgency: string
  hospital: string
  status: string
  created_at: string
  updated_at: string | null
}

export type ReportDonorRow = {
  blood_type: string | null
  verification_status: string | null
}

export type BreakdownEntry = {
  label: string
  requests: number
  units: number
}

export type TimeSeriesPoint = {
  bucket: string
  label: string
  requests: number
  units: number
}

export type ReportAnalytics = {
  totalRequests: number
  pendingCount: number
  approvedCount: number
  rejectedCount: number
  fulfilledCount: number
  fulfillmentRate: number
  totalUnitsRequested: number
  avgDecisionHours: number | null
  byBloodType: BreakdownEntry[]
  byBarangay: BreakdownEntry[]
  byHospital: BreakdownEntry[]
  byUrgency: BreakdownEntry[]
  byRequesterType: BreakdownEntry[]
  overTime: TimeSeriesPoint[]
  donorsByBloodType: { bloodType: string; count: number }[]
  donorsByVerification: { status: string; count: number }[]
}

const VALID_PRESETS: DatePreset[] = ['7d', '30d', '90d', 'year', 'custom']
const VALID_SORT_FIELDS: ReportSortField[] = [
  'decided_at',
  'created_at',
  'patient_name',
  'blood_type',
  'units_needed',
  'hospital',
  'status',
]

function toManilaYmd(date: Date): string {
  const manilaMs = date.getTime() + 8 * 60 * 60 * 1000
  return new Date(manilaMs).toISOString().slice(0, 10)
}

function parseYmd(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const ms = Date.parse(`${value}T00:00:00.000+08:00`)
  return Number.isNaN(ms) ? null : value
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const baseMs = Date.parse(`${ymd}T00:00:00.000Z`)
  return new Date(baseMs + deltaDays * 86400000).toISOString().slice(0, 10)
}

export function resolveReportFilters(
  params: Record<string, string | undefined>,
  now: Date = new Date(),
): ReportFilters {
  const rawPreset = params.preset as DatePreset | undefined
  const preset: DatePreset =
    rawPreset && VALID_PRESETS.includes(rawPreset) ? rawPreset : '30d'

  const todayYmd = toManilaYmd(now)
  let fromDate = todayYmd
  let toDate = todayYmd

  if (preset === '7d') {
    fromDate = addDaysToYmd(todayYmd, -6)
  } else if (preset === '30d') {
    fromDate = addDaysToYmd(todayYmd, -29)
  } else if (preset === '90d') {
    fromDate = addDaysToYmd(todayYmd, -89)
  } else if (preset === 'year') {
    fromDate = `${todayYmd.slice(0, 4)}-01-01`
  } else if (preset === 'custom') {
    const parsedFrom = parseYmd(params.from)
    const parsedTo = parseYmd(params.to)
    fromDate = parsedFrom ?? addDaysToYmd(todayYmd, -29)
    toDate = parsedTo ?? todayYmd
    if (fromDate > toDate) {
      const swap = fromDate
      fromDate = toDate
      toDate = swap
    }
  }

  const sort: ReportSortField = VALID_SORT_FIELDS.includes(
    params.sort as ReportSortField,
  )
    ? (params.sort as ReportSortField)
    : 'decided_at'

  const dir: ReportSortDir = params.dir === 'asc' ? 'asc' : 'desc'

  const parsedPage = Number.parseInt(params.page ?? '1', 10)
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1

  return {
    preset,
    fromDate,
    toDate,
    fromIso: new Date(`${fromDate}T00:00:00.000+08:00`).toISOString(),
    toIso: new Date(`${toDate}T23:59:59.999+08:00`).toISOString(),
    bloodType: params.bloodType?.trim() ?? '',
    barangay: params.barangay?.trim() ?? '',
    hospital: params.hospital?.trim() ?? '',
    urgency: params.urgency?.trim() ?? '',
    status: params.status?.trim() ?? '',
    sort,
    dir,
    page,
  }
}

export function formatTurnaroundDuration(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours) || hours < 0) return '—'
  if (hours < 1) {
    return `${Math.max(1, Math.round(hours * 60))}m`
  }
  if (hours < 48) {
    return `${hours.toFixed(1)}h`
  }
  return `${(hours / 24).toFixed(1)}d`
}

export function buildReportAnalytics(
  requests: ReportRequestRow[],
  donors: ReportDonorRow[],
  filters: ReportFilters,
): ReportAnalytics {
  const totalRequests = requests.length
  let pendingCount = 0
  let approvedCount = 0
  let rejectedCount = 0
  let fulfilledCount = 0
  let totalUnitsRequested = 0
  let decisionHoursSum = 0
  let decisionCount = 0

  const bloodMap = new Map<string, { requests: number; units: number }>()
  for (const type of BLOOD_TYPES) {
    bloodMap.set(type, { requests: 0, units: 0 })
  }

  const barangayMap = new Map<string, { requests: number; units: number }>()
  const hospitalMap = new Map<string, { requests: number; units: number }>()
  const urgencyMap = new Map<string, { requests: number; units: number }>([
    ['normal', { requests: 0, units: 0 }],
    ['urgent', { requests: 0, units: 0 }],
    ['critical', { requests: 0, units: 0 }],
  ])
  const requesterTypeMap = new Map<string, { requests: number; units: number }>([
    ['Donor', { requests: 0, units: 0 }],
    ['Non-donor', { requests: 0, units: 0 }],
  ])

  const spanDays =
    Math.round(
      (Date.parse(`${filters.toDate}T00:00:00Z`) -
        Date.parse(`${filters.fromDate}T00:00:00Z`)) /
        86400000,
    ) + 1
  const bucketByMonth = spanDays > 95
  const timeMap = new Map<string, { requests: number; units: number }>()

  for (const req of requests) {
    const units = Number(req.units_needed) || 0
    totalUnitsRequested += units

    if (req.status === 'pending') pendingCount += 1
    else if (req.status === 'approved') approvedCount += 1
    else if (req.status === 'rejected') rejectedCount += 1
    else if (req.status === 'fulfilled') fulfilledCount += 1

    if (
      req.updated_at &&
      ['approved', 'rejected', 'fulfilled'].includes(req.status)
    ) {
      const diffMs = Date.parse(req.updated_at) - Date.parse(req.created_at)
      if (Number.isFinite(diffMs) && diffMs >= 0) {
        decisionHoursSum += diffMs / 3600000
        decisionCount += 1
      }
    }

    const bloodEntry = bloodMap.get(req.blood_type) ?? { requests: 0, units: 0 }
    bloodEntry.requests += 1
    bloodEntry.units += units
    bloodMap.set(req.blood_type, bloodEntry)

    const brgy = req.barangay || 'Unspecified'
    const brgyEntry = barangayMap.get(brgy) ?? { requests: 0, units: 0 }
    brgyEntry.requests += 1
    brgyEntry.units += units
    barangayMap.set(brgy, brgyEntry)

    const hosp = req.hospital || 'Unspecified'
    const hospEntry = hospitalMap.get(hosp) ?? { requests: 0, units: 0 }
    hospEntry.requests += 1
    hospEntry.units += units
    hospitalMap.set(hosp, hospEntry)

    const urg = req.urgency || 'normal'
    const urgEntry = urgencyMap.get(urg) ?? { requests: 0, units: 0 }
    urgEntry.requests += 1
    urgEntry.units += units
    urgencyMap.set(urg, urgEntry)

    const reqTypeLabel = req.requester_role === 'non_donor' ? 'Non-donor' : 'Donor'
    const rtEntry = requesterTypeMap.get(reqTypeLabel) ?? { requests: 0, units: 0 }
    rtEntry.requests += 1
    rtEntry.units += units
    requesterTypeMap.set(reqTypeLabel, rtEntry)

    const ymd = toManilaYmd(new Date(req.created_at))
    const bucket = bucketByMonth ? ymd.slice(0, 7) : ymd
    const tEntry = timeMap.get(bucket) ?? { requests: 0, units: 0 }
    tEntry.requests += 1
    tEntry.units += units
    timeMap.set(bucket, tEntry)
  }

  const fulfillmentRate =
    totalRequests > 0
      ? Math.round((fulfilledCount / totalRequests) * 1000) / 10
      : 0

  const avgDecisionHours =
    decisionCount > 0 ? decisionHoursSum / decisionCount : null

  const byBloodType: BreakdownEntry[] = BLOOD_TYPES.map((type) => ({
    label: type,
    requests: bloodMap.get(type)?.requests ?? 0,
    units: bloodMap.get(type)?.units ?? 0,
  }))

  const byBarangay: BreakdownEntry[] = Array.from(barangayMap.entries())
    .map(([label, counts]) => ({ label, ...counts }))
    .sort((a, b) => b.requests - a.requests || b.units - a.units)

  const byHospital: BreakdownEntry[] = Array.from(hospitalMap.entries())
    .map(([label, counts]) => ({ label, ...counts }))
    .sort((a, b) => b.requests - a.requests || b.units - a.units)

  const baseUrgencyKeys = ['urgent', 'normal'] as const
  const hasCritical = (urgencyMap.get('critical')?.requests ?? 0) > 0
  const byUrgency: BreakdownEntry[] = (hasCritical ? ['critical', ...baseUrgencyKeys] : baseUrgencyKeys)
    .map((key) => ({
      label: key,
      ...(urgencyMap.get(key) ?? { requests: 0, units: 0 }),
    }))

  const byRequesterType: BreakdownEntry[] = ['Donor', 'Non-donor'].map((key) => ({
    label: key,
    ...(requesterTypeMap.get(key) ?? { requests: 0, units: 0 }),
  }))

  const overTime: TimeSeriesPoint[] = Array.from(timeMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, counts]) => ({
      bucket,
      label: bucketByMonth ? bucket : bucket.slice(5),
      ...counts,
    }))

  const donorBloodMap = new Map<string, number>()
  for (const type of [...BLOOD_TYPES, UNKNOWN_BLOOD_TYPE_LABEL]) {
    donorBloodMap.set(type, 0)
  }
  const donorVerificationMap = new Map<string, number>([
    ['approved', 0],
    ['expiring_soon', 0],
    ['pending', 0],
    ['rejected', 0],
    ['expired', 0],
    ['unverified', 0],
  ])

  for (const donor of donors) {
    const bt = formatBloodTypeLabel(donor.blood_type)
    donorBloodMap.set(bt, (donorBloodMap.get(bt) ?? 0) + 1)

    const vs = donor.verification_status?.trim() || 'unverified'
    donorVerificationMap.set(vs, (donorVerificationMap.get(vs) ?? 0) + 1)
  }

  const donorsByBloodType = Array.from(donorBloodMap.entries())
    .filter(([bloodType, count]) => bloodType !== UNKNOWN_BLOOD_TYPE_LABEL || count > 0)
    .map(([bloodType, count]) => ({ bloodType, count }))

  const donorsByVerification = [
    'approved',
    'expiring_soon',
    'pending',
    'rejected',
    'expired',
    'unverified',
  ].map((status) => ({
    status,
    count: donorVerificationMap.get(status) ?? 0,
  }))

  return {
    totalRequests,
    pendingCount,
    approvedCount,
    rejectedCount,
    fulfilledCount,
    fulfillmentRate,
    totalUnitsRequested,
    avgDecisionHours,
    byBloodType,
    byBarangay,
    byHospital,
    byUrgency,
    byRequesterType,
    overTime,
    donorsByBloodType,
    donorsByVerification,
  }
}

export function sortDecisionRows(
  rows: ReportRequestRow[],
  sort: ReportSortField,
  dir: ReportSortDir,
): ReportRequestRow[] {
  const factor = dir === 'asc' ? 1 : -1

  return [...rows].sort((a, b) => {
    let cmp = 0
    switch (sort) {
      case 'patient_name':
        cmp = a.patient_name.localeCompare(b.patient_name)
        break
      case 'blood_type':
        cmp = a.blood_type.localeCompare(b.blood_type)
        break
      case 'units_needed':
        cmp = a.units_needed - b.units_needed
        break
      case 'hospital':
        cmp = a.hospital.localeCompare(b.hospital)
        break
      case 'status':
        cmp = a.status.localeCompare(b.status)
        break
      case 'created_at':
        cmp = Date.parse(a.created_at) - Date.parse(b.created_at)
        break
      case 'decided_at':
      default: {
        const aTime = Date.parse(a.updated_at ?? a.created_at)
        const bTime = Date.parse(b.updated_at ?? b.created_at)
        cmp = aTime - bTime
        break
      }
    }
    return cmp * factor
  })
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value)
  // Guard against spreadsheet formula injection in Excel
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${neutralized.replace(/"/g, '""')}"`
}

export function buildReportsCsv(rows: ReportRequestRow[]): string {
  const headers = [
    'Request ID',
    'Submitted At',
    'Decided At',
    'Patient',
    'Barangay',
    'Requester',
    'Blood Type',
    'Units',
    'Urgency',
    'Hospital',
    'Status',
  ]

  const lines = [headers.map(escapeCsvCell).join(',')]

  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.created_at,
        row.updated_at ?? '',
        row.patient_name,
        row.barangay,
        row.requester_name,
        formatBloodTypeLabel(row.blood_type),
        row.units_needed,
        row.urgency,
        row.hospital,
        row.status,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
  }

  // UTF-8 BOM ensures Excel detects UTF-8 (including en-dashes and Filipino names)
  return `\uFEFF${lines.join('\r\n')}`
}
