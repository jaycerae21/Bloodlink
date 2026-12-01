import SmsComposer from '@/app/admin/sms/SmsComposer'
import { createClient } from '@/utils/supabase/server'

export default async function AdminSmsPage({
  searchParams,
}: {
  searchParams: Promise<{ donor?: string; error?: string; sent?: string }>
}) {
  const params = await searchParams
  const supabase = await createClient()
  const { data: donors, error } = await supabase
    .from('profiles')
    .select('id, full_name, contact_number')
    .eq('role', 'donor')
    .eq('consent', true)
    .not('contact_number', 'is', null)
    .order('full_name')
  const smsDonors = (donors ?? []).filter((donor) => donor.contact_number?.trim())

  return (
    <section>
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">Communication</p>
      <h2 className="mt-1 text-2xl font-bold">Send SMS to a donor</h2>
      <p className="mt-2 text-sm text-gray-500">
        Choose a donor who completed setup and consented, then write a message to send through the configured SMS provider.
      </p>
      {params.error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}
      {params.sent && <p className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">{params.sent}</p>}
      {error ? (
        <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          Could not load donors: {error.message}
        </p>
      ) : smsDonors.length ? (
        <SmsComposer donors={smsDonors} selectedDonorId={params.donor} />
      ) : (
        <p className="mt-5 rounded-xl bg-white p-6 text-sm text-gray-500 shadow-sm">
          No consented donors with a saved phone number are available.
        </p>
      )}
    </section>
  )
}
