import { updateDonorStatus } from '@/app/auth/actions'
import { createClient } from '@/utils/supabase/server'

export default async function AdminDonorsPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string }> }) {
  const params = await searchParams
  const supabase = await createClient()
  const { data: donors, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, contact_number, blood_type, availability, barangay, role, verification_status, donor_status')
    .eq('role', 'donor')
    .order('created_at', { ascending: false })

  return (
    <section>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">Directory</p>
      <h2 className="mt-1 text-2xl font-bold">Signed-up donors</h2>
      {params.error && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}
      {params.updated && <p className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">Donor status updated.</p>}
      {error ? <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Could not load donors: {error.message}</p> : !donors?.length ? <p className="mt-5 rounded-xl bg-white p-6 text-sm text-gray-500 shadow-sm">No signed-up donors yet.</p> : (
        <div className="mt-5 overflow-x-auto rounded-xl bg-white p-4 shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="p-3">Name</th>
                <th className="p-3">Blood type</th>
                <th className="p-3">Availability</th>
                <th className="p-3">Barangay</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Send SMS</th>
                <th className="p-3">Verification & status</th>
              </tr>
            </thead>
            <tbody>
              {donors.map((donor) => {
                const verificationStatus = donor.verification_status ?? 'pending'
                const donorStatus = donor.donor_status ?? 'active'

                return (
                  <tr key={donor.id} className="border-b last:border-0">
                    <td className="p-3">
                      <p className="font-medium">{donor.full_name ?? 'Unknown donor'}</p>
                      <p className="text-xs text-gray-500">{donor.email ?? ''}</p>
                    </td>
                    <td className="p-3">{donor.blood_type ?? 'Unknown'}</td>
                    <td className="p-3">{donor.availability ?? 'Not set'}</td>
                    <td className="p-3">{donor.barangay ?? '—'}</td>
                    <td className="p-3">{donor.contact_number ?? '—'}</td>
                    <td className="p-3">
                      {donor.contact_number?.trim() ? (
                        <a
                          href={`/admin/sms?donor=${encodeURIComponent(donor.id)}`}
                          className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700"
                        >
                          Send SMS
                        </a>
                      ) : (
                        <span className="text-xs text-gray-500">No number</span>
                      )}
                    </td>
                    <td className="p-3">
                      <form action={updateDonorStatus} className="space-y-2">
                        <input type="hidden" name="donor_id" value={donor.id} />
                        <select defaultValue={verificationStatus} name="verification_status" className="w-full rounded border px-2 py-1 text-xs">
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                        <select defaultValue={donorStatus} name="donor_status" className="w-full rounded border px-2 py-1 text-xs">
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                          <option value="unavailable">Unavailable</option>
                          <option value="deferred">Deferred</option>
                        </select>
                        <button type="submit" className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white">Save</button>
                      </form>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
