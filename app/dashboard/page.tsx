import { AlertCircle, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { logout } from '@/app/auth/actions'
import DonorDashboard from '@/app/dashboard/DonorDashboard'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { createClient } from '@/utils/supabase/server'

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
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link href="/" className="inline-flex items-center">
              <Logo variant="full" size="sm" priority />
            </Link>
            <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
            <div className="hidden sm:block">
              <SectionLabel>Donor portal</SectionLabel>
              <p className="text-sm font-semibold text-foreground">Donor Dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant="neutral" className="hidden sm:inline-flex">
              {data.user.email}
            </Badge>
            <form action={logout}>
              <SubmitButton size="sm" pendingText="Logging out...">
                Log out
              </SubmitButton>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {params.error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Request failed: {params.error}</span>
          </div>
        )}
        {params.request === 'success' && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#00B4B7] bg-success/20 px-4 py-3 text-sm font-medium text-[#062E2F]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Request sent to the admin successfully.</span>
          </div>
        )}
        {params.profile === 'updated' && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#00B4B7] bg-success/20 px-4 py-3 text-sm font-medium text-[#062E2F]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Your donor availability was updated.</span>
          </div>
        )}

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
      </main>
    </div>
  )
}
