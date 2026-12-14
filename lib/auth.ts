import 'server-only'

import { redirect } from 'next/navigation'
import { UNDETERMINED_ROLE_ERROR } from '@/lib/roles'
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
 * Requires an authenticated donor who has completed Onboarding Step 1 (RA 10173 consent),
 * without yet requiring Step 2 (donor card upload). Used by Onboarding Step 2 & card upload.
 */
export async function requireConsentedUser() {
  const ctx = await getSessionContext({ checkMfa: true })

  if (ctx.role === 'admin') {
    redirect(ctx.destination ?? '/admin')
  }

  if (ctx.role === null || !ctx.profile) {
    redirect(`/login?error=${encodeURIComponent(UNDETERMINED_ROLE_ERROR)}`)
  }

  if (!ctx.hasConsent || !ctx.consentRecord || !ctx.verification) {
    redirect('/onboarding')
  }

  return {
    supabase: ctx.supabase,
    user: ctx.user,
    profile: ctx.profile,
    consentRecord: ctx.consentRecord,
    activeCard: ctx.activeCard,
    verification: ctx.verification,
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
