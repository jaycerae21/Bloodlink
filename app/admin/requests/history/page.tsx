import Link from 'next/link'
import { createClient } from '@/utils/supabase/server'
import { getRequestUrgencyLabel } from '@/app/request-urgency'

const statusLabels = {
  approved: 'Approved',
  rejected: 'Rejected',
  fulfilled: 'Fulfilled',
} as const

export default async function RequestHistoryPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string }> }) {
  const params = await searchParams
  const supabase = await createClient()
  const { data: requests, error } = await supabase
    .from('blood_requests')
    .select('*')
    .in('status', ['approved', 'rejected', 'fulfilled'])
    .order('updated_at', { ascending: false })

  const summary = Object.entries(statusLabels).map(([status, label]) => ({
    status,
    label,
    count: requests?.filter((request) => request.status === status).length ?? 0,
  }))

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">Decision history</p>
          <h2 className="mt-1 text-2xl font-bold">Approved, rejected, and fulfilled requests</h2>
        </div>
        <Link href="/admin/requests" className="rounded border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
          Back to queue
        </Link>
      </div>

      {params.error && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}
      {params.updated && <p className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">Request status updated.</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {summary.map((item) => (
          <div key={item.status} className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">{item.label}</p>
            <p className="mt-2 text-3xl font-bold text-red-600">{item.count}</p>
          </div>
        ))}
      </div>

      {error ? (
        <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Could not load request history: {error.message}</p>
      ) : !requests?.length ? (
        <p className="mt-5 rounded-xl bg-white p-6 text-sm text-gray-500 shadow-sm">No approved, rejected, or fulfilled requests yet.</p>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-xl bg-white p-4 shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="p-3">Patient</th>
                <th className="p-3">Requester</th>
                <th className="p-3">Blood</th>
                <th className="p-3">Urgency</th>
                <th className="p-3">Status</th>
                <th className="p-3">Updated</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request.id} className="border-b last:border-0">
                  <td className="p-3">
                    <p className="font-medium">{request.patient_name}</p>
                    <p className="text-xs text-gray-500">{request.barangay}</p>
                  </td>
                  <td className="p-3">
                    <p>{request.requester_name}</p>
                    <p className="text-xs text-gray-500">{request.requester_email}</p>
                  </td>
                  <td className="p-3">{request.blood_type} x {request.units_needed}</td>
                  <td className="p-3">{getRequestUrgencyLabel(request.urgency)}</td>
                  <td className="p-3">
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${
                      request.status === 'approved' ? 'bg-green-100 text-green-700' :
                      request.status === 'rejected' ? 'bg-red-100 text-red-700' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {statusLabels[request.status as keyof typeof statusLabels]}
                    </span>
                  </td>
                  <td className="p-3 text-xs text-gray-500">{request.updated_at ? new Date(request.updated_at).toLocaleString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
