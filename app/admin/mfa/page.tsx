import { MfaGateClient, type TotpFactor } from '@/app/admin/mfa/MfaGateClient'
import { SectionLabel } from '@/components/ui/SectionLabel'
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
      <div className="border-b border-border pb-5">
        <SectionLabel>Admin security</SectionLabel>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
          Multi-Factor Authentication (TOTP)
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Enroll an authenticator app (Google Authenticator, 1Password, Authy) or verify your current session to reach AAL2 assurance.
        </p>
      </div>

      <MfaGateClient
        mfaRequired={mfaRequired}
        initialLevel={aalData?.currentLevel ?? null}
        initialFactors={(factorData?.totp ?? []) as TotpFactor[]}
      />
    </section>
  )
}
