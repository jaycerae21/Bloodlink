import { describe, expect, it } from 'vitest'
import {
  buildReportAnalytics,
  buildReportsCsv,
  resolveReportFilters,
  type ReportRequestRow,
} from '@/lib/reports'

const sampleRequests: ReportRequestRow[] = [
  {
    id: 'r1',
    requester_name: 'Ana',
    requester_email: 'ana@example.com',
    patient_name: 'Patient One',
    barangay: 'Tankulan',
    blood_type: 'O+',
    units_needed: 2,
    urgency: 'urgent',
    hospital: 'Bukidnon Provincial Hospital – Manolo Fortich',
    status: 'fulfilled',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T03:00:00.000Z',
  },
  {
    id: 'r2',
    requester_name: 'Ben',
    requester_email: 'ben@example.com',
    patient_name: '=SUM(A1)',
    barangay: 'Alae',
    blood_type: 'A-',
    units_needed: 3,
    urgency: 'normal',
    hospital: 'Phillips Memorial Hospital',
    status: 'pending',
    created_at: '2026-12-02T00:00:00.000Z',
    updated_at: null,
  },
]

describe('reports analytics and CSV', () => {
  it('computes request summary, separate blood/unit breakdowns, and turnaround time', () => {
    const filters = resolveReportFilters(
      { preset: '30d' },
      new Date('2026-12-09T04:00:00.000Z'),
    )
    const analytics = buildReportAnalytics(
      sampleRequests,
      [
        { blood_type: 'O+', verification_status: 'approved' },
        { blood_type: 'A-', verification_status: 'pending' },
      ],
      filters,
    )

    expect(analytics.totalRequests).toBe(2)
    expect(analytics.fulfilledCount).toBe(1)
    expect(analytics.pendingCount).toBe(1)
    expect(analytics.fulfillmentRate).toBe(50)
    expect(analytics.totalUnitsRequested).toBe(5)
    expect(analytics.avgDecisionHours).toBe(3)

    const oPlus = analytics.byBloodType.find((b) => b.label === 'O+')
    expect(oPlus).toEqual({ label: 'O+', requests: 1, units: 2 })
  })

  it('builds Excel-safe CSV with BOM, separate Blood Type & Units columns, and formula escaping', () => {
    const csv = buildReportsCsv(sampleRequests)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"Blood Type","Units"')
    expect(csv).toContain('"O+","2"')
    expect(csv).toContain('"\'=SUM(A1)"')
  })
})
