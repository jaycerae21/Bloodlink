import { logout } from '@/app/auth/actions'
import DonorDashboard from '@/app/dashboard/DonorDashboard'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; request?: string; profile?: string }>
}) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    redirect('/login')
  }

  const params = await searchParams

  const userFullName =
    (data.user.user_metadata?.full_name as string | undefined) ??
    (data.user.email ? data.user.email.split('@')[0] : 'Donor')

  const { data: donorProfile, error: profileLoadError } = await supabase
    .from('profiles')
    .select('blood_type, previous_donation_count, medical_condition_status, medical_condition_details')
    .eq('id', data.user.id)
    .maybeSingle()
  const savedBloodType =
    donorProfile?.blood_type ??
    (data.user.user_metadata?.blood_type as string | undefined)
  const bloodType = savedBloodType && savedBloodType !== 'Not set' ? savedBloodType : 'Unknown'

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b border-red-100 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-red-600">
              Blood Donor System
            </p>
            <h1 className="mt-1 text-xl font-bold text-gray-900">Donor Dashboard</h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-red-50 px-3 py-1 text-sm font-medium text-red-700 sm:inline-block">
              {data.user.email}
            </span>
            <form action={logout}>
              <button
                type="submit"
                className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
w
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {params.error && <p className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">Request failed: {params.error}</p>}
        {params.request === 'success' && <p className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">Request sent to the admin successfully.</p>}
        {params.profile === 'updated' && <p className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">Your donor availability was updated.</p>}
        <DonorDashboard
          email={data.user.email ?? 'donor@example.com'}
          profile={{
            full_name: userFullName,
            contact_number: (data.user.user_metadata?.contact_number as string | undefined) ?? '09XXXXXXXXX',
            barangay: (data.user.user_metadata?.barangay as string | undefined) ?? 'Poblacion',
            blood_type: bloodType,
            availability: (data.user.user_metadata?.availability as string | undefined) ?? 'Weekends',
            consent: true,
            previous_donation_count: donorProfile?.previous_donation_count ?? null,
            medical_condition_status: donorProfile?.medical_condition_status ?? null,
            medical_condition_details: donorProfile?.medical_condition_details ?? null,
          }}             
          profileLoadError={profileLoadError?.message ?? null}
        />
      </div>
    </main>
  )
}