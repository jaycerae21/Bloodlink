import { createClient } from '@/utils/supabase/server'

export default async function AdminPage() {
  const supabase = await createClient()
  const [{ data: requests }, { data: donors }] = await Promise.all([
    supabase.from('blood_requests').select('status, urgency, blood_type, units_needed'),
    supabase.from('profiles').select('id, verification_status, donor_status').eq('role', 'donor'),
  ])

  const approvedDonors = donors?.filter((donor) => (donor.verification_status ?? 'pending') === 'approved').length ?? 0
  const activeDonors = donors?.filter((donor) => (donor.donor_status ?? 'active') === 'active').length ?? 0

  const cards = [
    ['Total requests', requests?.length ?? 0],
    ['Pending', requests?.filter((request) => request.status === 'pending').length ?? 0],
    ['Urgent pending', requests?.filter((request) => request.urgency !== 'normal' && request.status === 'pending').length ?? 0],
    ['Approved donors', approvedDonors],
    ['Active donors', activeDonors],
  ]

  return (
    <section>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">Admin overview</p>
      <h2 className="mt-1 text-2xl font-bold">Welcome to your dashboard</h2>
      <p className="mt-2 text-sm text-gray-500">Choose a section from the navigation to manage the blood donor system.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, count]) => <div key={label} className="rounded-xl bg-white p-5 shadow-sm"><p className="text-sm text-gray-500">{label}</p><p className="mt-2 text-3xl font-bold text-red-600">{count}</p></div>)}
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <a href="/admin/requests" className="rounded-xl border border-red-100 bg-white p-5 shadow-sm hover:border-red-300"><p className="font-semibold">Review blood requests</p><p className="mt-1 text-sm text-gray-500">Approve, reject, or fulfill requests.</p></a>
        <a href="/admin/donors" className="rounded-xl border border-red-100 bg-white p-5 shadow-sm hover:border-red-300"><p className="font-semibold">View signed-up donors</p><p className="mt-1 text-sm text-gray-500">Browse donor contact, verification, and availability.</p></a>
        <a href="/admin/sms" className="rounded-xl border border-red-100 bg-white p-5 shadow-sm hover:border-red-300"><p className="font-semibold">Contact donors</p><p className="mt-1 text-sm text-gray-500">Open SMS messages for donors.</p></a>
      </div>
    </section>
  )
}
