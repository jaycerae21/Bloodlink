import 'server-only'

import { redirect } from 'next/navigation'
import { isRequesterMemberRole, UNDETERMINED_ROLE_ERROR } from '@/lib/roles'
import {
  resolveAccountContext,
  type AccountSessionContext,
  type ActiveDonorCardWithPath,
  type AuthenticatedProfile,
} from '@/lib/session'
import { createClient } from '@/utils/supabase/server'

export type { ActiveDonorCardWithPath, AuthenticatedProfile, AccountSessionContext }

/**
 * Shared optional session + strict role context helper.
 * Reads role strictly from public.profiles.role via resolveAccountContext().
 */
export async function getOptionalSessionContext(options?: {
  checkMfa?: boolean
}) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    return null
  }

  const context = await resolveAccountContext(supabase, data.user, options)
  return {
    supabase,
    ...context,
  }
}

/**
 * Shared required session + strict role context helper.
 * Redirects unauthenticated visitors to /login.
 */
export async function getSessionContext(options?: { checkMfa?: boolean }) {
  const ctx = await getOptionalSessionContext(options)
  if (!ctx) {
    redirect('/login')
  }
  return ctx
}

export async function requireUser() {
  const ctx = await getSessionContext({ checkMfa: false })
  return {
    supabase: ctx.supabase,
    user: ctx.user,
    profile: ctx.profile,
    role: ctx.role,
  }
}

/**
 * Requires an authenticated donor or non_donor who has completed Onboarding Step 1 (RA 10173 consent),
 * without yet requiring Step 2 (donor card or valid ID upload). Used by Onboarding Step 2 & upload routes.
 */
export async function requireConsentedUser() {
  const ctx = await getSessionContext({ checkMfa: true })

  if (ctx.role === 'admin') {
    redirect(ctx.destination ?? '/admin')
  }

  if (!isRequesterMemberRole(ctx.role) || !ctx.profile) {
    redirect(`/login?error=${encodeURIComponent(UNDETERMINED_ROLE_ERROR)}`)
  }

  if (!ctx.hasConsent || !ctx.consentRecord || !ctx.verification) {
    redirect('/onboarding')
  }

  return {
    supabase: ctx.supabase,
    user: ctx.user,
    profile: ctx.profile,
    role: ctx.role,
    consentRecord: ctx.consentRecord,
    activeCard: ctx.activeCard,
    verification: ctx.verification,
  }
}

/**
 * Requires an authenticated, consented member (donor or non_donor) who has also completed Step 2
 * (or has an active donor grace window). Used by /dashboard and shared member actions (e.g. blood requests).
 */
export async function requireConsentedMember() {
  const { supabase, user, profile, role, consentRecord, activeCard, verification } =
    await requireConsentedUser()

  if (!verification.hasActiveCard && !verification.isGraceActive) {
    redirect('/onboarding?step=2')
  }

  return {
    supabase,
    user,
    profile,
    role,
    consentRecord,
    activeCard,
    verification,
  }
}

/**
 * Requires specifically role === 'donor' (blocks non_donor and admin) with consent and Step 2 complete.
 * Used for donor-only actions (availability, donor-only queries).
 */
export async function requireConsentedDonor() {
  const member = await requireConsentedMember()
  if (member.role !== 'donor') {
    redirect('/dashboard?error=' + encodeURIComponent('This action is available to registered blood donors only.'))
  }
  return member
}

/**
 * Requires specifically role === 'non_donor' (blocks donor and admin) with consent and Step 2 complete.
 */
export async function requireConsentedNonDonor() {
  const member = await requireConsentedMember()
  if (member.role !== 'non_donor') {
    redirect('/dashboard?error=' + encodeURIComponent('This section is available to non-donor requester accounts only.'))
  }
  return member
}

export async function requireAdmin(options?: { skipMfaCheck?: boolean }) {
  const ctx = await getSessionContext({ checkMfa: !options?.skipMfaCheck })

  if (ctx.role !== 'admin' || !ctx.profile) {
    redirect('/login')
  }

  if (ctx.needsMfaChallenge && !options?.skipMfaCheck) {
    redirect('/admin/mfa')
  }

  return {
    supabase: ctx.supabase,
    user: ctx.user,
    profile: ctx.profile,
  }
}
