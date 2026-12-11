import { MfaGateClient, type TotpFactor } from '@/app/admin/(protected)/mfa/MfaGateClient'
import { PageHeader } from '@/components/ui/PageHeader'
import { requireAdmin } from '@/lib/auth'
import { isAdminMfaRequired } from '@/lib/roles'

export default async function AdminMfaPage() {
  const { supabase } = await requireAdmin({ skipMfaCheck: true })
  const mfaRequired = isAdminMfaRequired()

  const [{ data: aalData }, { data: factorData }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ])

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Admin security"
        title="Multi-Factor Authentication (TOTP)"
        description="Enroll an authenticator app (Google Authenticator, 1Password, Authy) or verify your current session to reach AAL2 assurance."
      />

      <MfaGateClient
        mfaRequired={mfaRequired}
        initialLevel={aalData?.currentLevel ?? null}
        initialFactors={(factorData?.totp ?? []) as TotpFactor[]}
      />
    </section>
  )
}
