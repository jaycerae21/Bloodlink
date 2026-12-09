import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import {
  buildReportsCsv,
  resolveReportFilters,
  type ReportRequestRow,
} from '@/lib/reports'

export async function GET(request: NextRequest) {
  const { supabase } = await requireAdmin()

  const rawParams: Record<string, string | undefined> = {}
  for (const [key, value] of request.nextUrl.searchParams.entries()) {
    rawParams[key] = value
  }

  const filters = resolveReportFilters(rawParams)

  let query = supabase
    .from('blood_requests')
    .select(
      'id, requester_name, requester_email, patient_name, barangay, blood_type, units_needed, urgency, hospital, status, created_at, updated_at',
    )
    .gte('created_at', filters.fromIso)
    .lte('created_at', filters.toIso)
    .order('created_at', { ascending: false })

  if (filters.bloodType) query = query.eq('blood_type', filters.bloodType)
  if (filters.barangay) query = query.eq('barangay', filters.barangay)
  if (filters.hospital) query = query.eq('hospital', filters.hospital)
  if (filters.urgency) query = query.eq('urgency', filters.urgency)
  if (filters.status) query = query.eq('status', filters.status)

  const { data, error } = await query

  if (error) {
    console.error('[reports/export] Failed to query blood_requests:', error.message)
    return NextResponse.json(
      { error: 'Could not export report rows.' },
      { status: 500 },
    )
  }

  const csv = buildReportsCsv((data ?? []) as ReportRequestRow[])
  const filename = `bloodlink-reports-${filters.fromDate}-to-${filters.toDate}.csv`

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
