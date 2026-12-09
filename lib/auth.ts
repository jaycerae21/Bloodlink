import 'server-only'

import { redirect } from 'next/navigation'
import { CONSENT_POLICY_VERSION } from '@/lib/constants'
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
  verification_status: 'pending' | 'approved' | 'rejected'
  donor_status: 'active' | 'inactive' | 'unavailable' | 'deferred'
  previous_donation_count: number
  medical_condition_status: 'yes' | 'no' | 'prefer_not_to_say'
}

const SAFE_PROFILE_SELECT =
  'id, email, full_name, contact_number, barangay, blood_type, availability, role, consent, sms_opt_out, verification_status, donor_status, previous_donation_count, medical_condition_status'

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

export async function requireConsentedDonor() {
  const { supabase, user, profile } = await requireUser()

  if (isAdminProfile(profile)) {
    redirect('/admin')
  }

  const { data: consentRecord, error: consentError } = await supabase
    .from('consent_records')
    .select('id, policy_version, accepted_at')
    .eq('user_id', user.id)
    .eq('policy_version', CONSENT_POLICY_VERSION)
    .maybeSingle()

  if (consentError) {
    console.error('[auth] Failed to check consent_records:', consentError.message)
  }

  if (!consentRecord || !profile) {
    redirect('/onboarding')
  }

  return {
    supabase,
    user,
    profile,
    consentRecord,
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
