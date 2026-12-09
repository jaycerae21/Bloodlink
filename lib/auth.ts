import 'server-only'

import { redirect } from 'next/navigation'
import { CONSENT_POLICY_VERSION } from '@/lib/constants'
import {
  getDonorVerification,
  type DonorCardSummary,
} from '@/lib/donor-cards'
import {
  isAdminMfaRequired,
  isAdminProfile,
  needsAdminMfaChallenge,
} from '@/lib/roles'
import { createClient } from '@/utils/supabase/server'

export type AuthenticatedProfile = {
  id: string
  email: string | null
  full_name: string | null
  contact_number: string | null
  barangay: string | null
  blood_type: string | null
  availability: string | null
  role: 'donor' | 'admin'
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

const SAFE_PROFILE_SELECT =
  'id, email, full_name, contact_number, barangay, blood_type, availability, role, consent, sms_opt_out, verification_status, verification_grace_until, donor_status, previous_donation_count, medical_condition_status'

export async function requireUser() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    redirect('/login')
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select(SAFE_PROFILE_SELECT)
    .eq('id', data.user.id)
    .maybeSingle<AuthenticatedProfile>()

  if (profileError) {
    console.error('[auth] Failed to load profile:', profileError.message)
  }

  return {
    supabase,
    user: data.user,
    profile: profile ?? null,
  }
}

/**
 * Requires an authenticated donor who has completed Onboarding Step 1 (RA 10173 consent),
 * without yet requiring Step 2 (donor card upload). Used by Onboarding Step 2 & card upload.
 */
export async function requireConsentedUser() {
  const { supabase, user, profile } = await requireUser()

  if (isAdminProfile(profile)) {
    redirect('/admin')
  }

  const [{ data: consentRecord, error: consentError }, { data: activeCard }] =
    await Promise.all([
      supabase
        .from('consent_records')
        .select('id, policy_version, accepted_at')
        .eq('user_id', user.id)
        .eq('policy_version', CONSENT_POLICY_VERSION)
        .maybeSingle(),
      supabase
        .from('donor_cards')
        .select(
          'id, donor_id, status, card_number, issued_date, expires_on, verified_until, rejection_reason, reviewed_at, created_at, updated_at, storage_path',
        )
        .eq('donor_id', user.id)
        .is('superseded_at', null)
        .maybeSingle<ActiveDonorCardWithPath>(),
    ])

  if (consentError) {
    console.error('[auth] Failed to check consent_records:', consentError.message)
  }

  if (!consentRecord || !profile) {
    redirect('/onboarding')
  }

  const verification = getDonorVerification(profile, activeCard ?? null)

  return {
    supabase,
    user,
    profile,
    consentRecord,
    activeCard: activeCard ?? null,
    verification,
  }
}

export async function requireConsentedDonor() {
  const { supabase, user, profile, consentRecord, activeCard, verification } =
    await requireConsentedUser()

  if (!verification.hasActiveCard && !verification.isGraceActive) {
    redirect('/onboarding?step=2')
  }

  return {
    supabase,
    user,
    profile,
    consentRecord,
    activeCard,
    verification,
  }
}

export async function requireAdmin(options?: { skipMfaCheck?: boolean }) {
  const { supabase, user, profile } = await requireUser()

  if (!isAdminProfile(profile) || !profile) {
    redirect('/login')
  }

  if (isAdminMfaRequired() && !options?.skipMfaCheck) {
    const { data: aalData, error: aalError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel()

    if (aalError) {
      console.error('[auth] Failed to inspect MFA level:', aalError.message)
      redirect('/admin/mfa')
    }

    if (needsAdminMfaChallenge(aalData, true)) {
      redirect('/admin/mfa')
    }
  }

  return {
    supabase,
    user,
    profile,
  }
}
