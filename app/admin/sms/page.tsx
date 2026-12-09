import { AlertCircle, CheckCircle2, MessageSquare } from 'lucide-react'
import SmsComposer from '@/app/admin/sms/SmsComposer'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionLabel } from '@/components/ui/SectionLabel'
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
    <section className="space-y-6">
      <div className="border-b border-border pb-5">
        <SectionLabel>Communication</SectionLabel>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
          Send SMS to a donor
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Choose a donor who completed setup and consented under RA 10173, then send a message through the configured Twilio provider.
        </p>
      </div>

      {params.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{params.error}</span>
        </div>
      )}
      {params.sent && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#00B4B7] bg-success/20 px-4 py-3 text-sm font-medium text-[#062E2F]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{params.sent}</span>
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Could not load donors: {error.message}</span>
        </div>
      ) : smsDonors.length ? (
        <SmsComposer donors={smsDonors} selectedDonorId={params.donor} />
      ) : (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />}
          title="No consented donors available for SMS"
          description="No consented donors with a saved phone number are available yet."
        />
      )}
    </section>
  )
}
