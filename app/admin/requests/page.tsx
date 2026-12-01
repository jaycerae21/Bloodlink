import Link from 'next/link'
import { updateBloodRequestStatus } from '@/app/auth/actions'
import { getRequestUrgencyLabel } from '@/app/request-urgency'
import { createClient } from '@/utils/supabase/server'

const statusOptions = ['all', 'pending', 'approved', 'rejected', 'fulfilled'] as const

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string; status?: string }> }) {
  const params = await searchParams
  const selectedStatus = statusOptions.includes((params.status ?? 'all') as typeof statusOptions[number]) ? (params.status ?? 'all') : 'all'

  const supabase = await createClient()
  const baseQuery = supabase.from('blood_requests').select('*').order('created_at', { ascending: false })
  const { data: requests, error } = selectedStatus === 'all' ? await baseQuery : await baseQuery.eq('status', selectedStatus)

  const tabs = [
    { value: 'all', label: 'All requests' },
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'fulfilled', label: 'Fulfilled' },
  ]

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">Review queue</p>
          <h2 className="mt-1 text-2xl font-bold">Blood requests</h2>
        </div>
        <Link href="/admin/requests/history" className="rounded border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
          View decisions
        </Link>
      </div>

      {params.error && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}
      {params.updated && <p className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">Request status updated.</p>}

      <div className="mt-5 flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const isActive = selectedStatus === tab.value
          const href = tab.value === 'all' ? '/admin/requests' : `/admin/requests?status=${tab.value}`

          return (
            <Link
              key={tab.value}
              href={href}
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                isActive ? 'bg-red-600 text-white' : 'border border-red-200 bg-white text-red-700 hover:bg-red-50'
              }`}
            >
              {tab.label}
            </Link>
          )
        })}
      </div>

      {error ? <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Could not load requests: {error.message}</p> : !requests?.length ? <p className="mt-5 rounded-xl bg-white p-6 text-sm text-gray-500 shadow-sm">No {selectedStatus === 'all' ? 'blood requests' : `${selectedStatus} requests`} yet.</p> : (
        <div className="mt-5 overflow-x-auto rounded-xl bg-white p-4 shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead><tr className="border-b"><th className="p-3">Patient</th><th className="p-3">Requester</th><th className="p-3">Blood</th><th className="p-3">Urgency</th><th className="p-3">Hospital</th><th className="p-3">Status</th><th className="p-3">Review</th></tr></thead>
            <tbody>{requests.map((request) => <tr key={request.id} className="border-b last:border-0"><td className="p-3"><p className="font-medium">{request.patient_name}</p><p className="text-xs text-gray-500">{request.barangay}</p></td><td className="p-3"><p>{request.requester_name}</p><p className="text-xs text-gray-500">{request.requester_email}</p></td><td className="p-3">{request.blood_type} x {request.units_needed}</td><td className="p-3">{getRequestUrgencyLabel(request.urgency)}</td><td className="p-3">{request.hospital}</td><td className="p-3">{request.status}</td><td className="p-3"><form action={updateBloodRequestStatus} className="flex items-center gap-2"><input type="hidden" name="request_id" value={request.id} /><select name="status" defaultValue={request.status ?? 'pending'} className="rounded border px-2 py-1 text-xs"><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="fulfilled">Fulfilled</option></select><button type="submit" className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white">Save</button></form></td></tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}
