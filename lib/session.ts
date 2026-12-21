import type { SupabaseClient, User } from '@supabase/supabase-js'
import { CONSENT_POLICY_VERSION } from '@/lib/constants'
import {
  getDonorVerification,
  type DonorCardSummary,
  type DonorVerificationResult,
} from '@/lib/donor-cards'
import {
  isAdminMfaRequired,
  needsAdminMfaChallenge,
  resolvePostLoginDestination,
  resolveStrictProfileRole,
  type UserRole,
} from '@/lib/roles'

export type AuthenticatedProfile = {
  id: string
  email: string | null
  full_name: string | null
  contact_number: string | null
  barangay: string | null
  blood_type: string | null
  availability: string | null
  role: 'donor' | 'non_donor' | 'admin'
  consent: boolean
  sms_opt_out: boolean
  verification_status: 'unverified' | 'pending' | 'approved' | 'rejected'
  verification_grace_until: string | null
  donor_status: 'active' | 'inactive' | 'unavailable' | 'deferred'
  previous_donation_count: number
  medical_condition_status: 'yes' | 'no' | 'prefer_not_to_say'
}

export type ActiveDonorCardWithPath = DonorCardSummary & {
  storage_path: string
}

export type ConsentRecordRow = {
  id: string
  policy_version: string
  accepted_at: string
}

export type AccountDestination =
  | '/admin'
  | '/admin/mfa'
  | '/onboarding'
  | '/onboarding?step=2'
  | '/dashboard'

export type AccountSessionContext = {
  user: User
  profile: AuthenticatedProfile | null
  role: UserRole | null
  roleResolutionError: string | null
  needsMfaChallenge: boolean
  consentRecord: ConsentRecordRow | null
  hasConsent: boolean
  activeCard: ActiveDonorCardWithPath | null
  verification: DonorVerificationResult | null
  destination: AccountDestination | null
}

const SAFE_PROFILE_SELECT =
  'id, email, full_name, contact_number, barangay, blood_type, availability, role, consent, sms_opt_out, verification_status, verification_grace_until, donor_status, previous_donation_count, medical_condition_status'

/**
 * Single source of truth for resolving an authenticated user's role from public.profiles.role,
 * evaluating admin exemptions first, and computing donor onboarding/dashboard state.
 * Never trusts client-editable user_metadata and never defaults missing/errored profiles to 'donor'.
 */
export async function resolveAccountContext(
  supabase: SupabaseClient,
  user: User,
  options?: { checkMfa?: boolean },
): Promise<AccountSessionContext> {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select(SAFE_PROFILE_SELECT)
    .eq('id', user.id)
    .maybeSingle<AuthenticatedProfile>()

  if (profileError) {
    console.error(
      '[auth] Failed to load profile for role resolution:',
      user.id,
      profileError.message,
    )
  }

  const role = resolveStrictProfileRole(profile)

  if (!profile || !role) {
    console.error(
      '[auth] Account role could not be determined:',
      user.id,
      profileError ? `profile query error: ${profileError.message}` : 'missing profile row or invalid role',
    )
    return {
      user,
      profile: null,
      role: null,
      roleResolutionError: profileError?.message ?? 'Missing profile row or invalid role',
      needsMfaChallenge: false,
      consentRecord: null,
      hasConsent: false,
      activeCard: null,
      verification: null,
      destination: null,
    }
  }

  // Admin check runs FIRST: admins are exempt from donor consent, card verification, and donor queries.
  if (role === 'admin') {
    let needsMfaChallenge = false
    if (options?.checkMfa !== false && isAdminMfaRequired()) {
      const { data: aalData, error: aalError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

      if (aalError) {
        console.error('[auth] Failed to inspect MFA level:', aalError.message)
        needsMfaChallenge = true
      } else {
        needsMfaChallenge = needsAdminMfaChallenge(aalData, true)
      }
    }

    return {
      user,
      profile,
      role: 'admin',
      roleResolutionError: null,
      needsMfaChallenge,
      consentRecord: null,
      hasConsent: false,
      activeCard: null,
      verification: getDonorVerification(profile, null),
      destination: resolvePostLoginDestination({
        role: 'admin',
        needsMfaChallenge,
        hasConsent: false,
        hasActiveCard: false,
      }),
    }
  }

  // Member path (donor or non_donor): load RA 10173 consent and active verification document (donor card or valid ID).
  const [{ data: consentRecord, error: consentError }, { data: activeCard, error: cardError }] =
    await Promise.all([
      supabase
        .from('consent_records')
        .select('id, policy_version, accepted_at')
        .eq('user_id', user.id)
        .eq('policy_version', CONSENT_POLICY_VERSION)
        .maybeSingle<ConsentRecordRow>(),
      supabase
        .from('donor_cards')
        .select(
          'id, donor_id, document_type, status, card_number, issued_date, expires_on, verified_until, rejection_reason, reviewed_at, created_at, updated_at, storage_path',
        )
        .eq('donor_id', user.id)
        .is('superseded_at', null)
        .maybeSingle<ActiveDonorCardWithPath>(),
    ])

  if (consentError) {
    console.error('[auth] Failed to check consent_records:', consentError.message)
  }
  if (cardError) {
    console.error('[auth] Failed to check donor_cards:', cardError.message)
  }

  const hasConsent = Boolean(consentRecord)
  const verification = getDonorVerification(profile, activeCard ?? null)
  const destination = resolvePostLoginDestination({
    role,
    hasConsent,
    hasActiveCard: verification.hasActiveCard,
    isGraceActive: verification.isGraceActive,
  })

  return {
    user,
    profile,
    role,
    roleResolutionError: null,
    needsMfaChallenge: false,
    consentRecord: consentRecord ?? null,
    hasConsent,
    activeCard: activeCard ?? null,
    verification,
    destination,
  }
}
