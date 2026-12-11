'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin, requireConsentedDonor, requireConsentedUser, requireUser } from '@/lib/auth'
import {
  CONSENT_POLICY_VERSION,
  DONOR_CARD_BUCKET,
  MAX_DAILY_REQUESTS,
  MAX_OPEN_PENDING_REQUESTS,
  SMS_ADMIN_RATE_LIMIT_PER_HOUR,
  SMS_OPT_OUT_FOOTER,
} from '@/lib/constants'
import {
  evaluateRequestEligibility,
  getDonorVerification,
  isVerifiedDonorCardRequired,
} from '@/lib/donor-cards'
import { processAndStoreDonorCard } from '@/lib/donor-cards-server'
import { normalizeSmsPhoneNumber } from '@/lib/phone'
import {
  isAdminMfaRequired,
  isAdminProfile,
  needsAdminMfaChallenge,
  resolvePostLoginDestination,
  resolveProfileRole,
} from '@/lib/roles'
import { isTwilioConfigured, sendTwilioSms } from '@/lib/twilio'
import {
  availabilitySchema,
  bloodRequestSchema,
  dataRequestSchema,
  donorCardReviewSchema,
  donorStatusSchema,
  loginSchema,
  onboardingSchema,
  requestStatusSchema,
  sendSmsSchema,
  signupSchema,
  smsOptOutSchema,
} from '@/lib/validation'
import { createClient } from '@/utils/supabase/server'

function firstZodError(issues: { message: string }[], fallback: string): string {
  return issues[0]?.message ?? fallback
}

function redirectToSms(donorId: string, key: 'error' | 'sent', value: string): never {
  const params = new URLSearchParams()
  if (donorId) params.set('donor', donorId)
  params.set(key, value)
  redirect(`/admin/sms?${params.toString()}`)
}

export async function signup(formData: FormData) {
  const parsed = signupSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    full_name: formData.get('full_name'),
    contact_number: formData.get('contact_number'),
    barangay: formData.get('barangay'),
  })

  if (!parsed.success) {
    redirect(
      `/signup?error=${encodeURIComponent(
        firstZodError(parsed.error.issues, 'Please check your registration details.'),
      )}`,
    )
  }

  const supabase = await createClient()
  const { email, password, full_name, contact_number, barangay } = parsed.data

  // Never pass a role from client input; the database trigger forces role = 'donor'.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name,
        contact_number,
        barangay,
      },
    },
  })

  if (error) {
    console.error('[signup] Supabase auth.signUp failed:', error.message)
    redirect(
      `/signup?error=${encodeURIComponent(
        'Could not create your account. Please verify your details or try logging in.',
      )}`,
    )
  }

  if (!data.session) {
    redirect('/signup/check-email')
  }

  revalidatePath('/', 'layout')
  redirect('/onboarding')
}

export async function login(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    redirect(
      `/login?error=${encodeURIComponent(
        firstZodError(parsed.error.issues, 'Enter your email and password.'),
      )}`,
    )
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error || !data.user) {
    if (error) console.error('[login] Sign-in failed:', error.message)
    redirect(`/login?error=${encodeURIComponent('Invalid email or password.')}`)
  }

  revalidatePath('/', 'layout')

  const [{ data: profile }, { data: consentRecord }, { data: activeCard }] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('role, verification_status, verification_grace_until')
        .eq('id', data.user.id)
        .maybeSingle(),
      supabase
        .from('consent_records')
        .select('id')
        .eq('user_id', data.user.id)
        .eq('policy_version', CONSENT_POLICY_VERSION)
        .maybeSingle(),
      supabase
        .from('donor_cards')
        .select('status, expires_on, verified_until')
        .eq('donor_id', data.user.id)
        .is('superseded_at', null)
        .maybeSingle(),
    ])

  const role = resolveProfileRole(profile)
  let needsMfa = false
  if (role === 'admin' && isAdminMfaRequired()) {
    const { data: aalData } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    needsMfa = needsAdminMfaChallenge(aalData, true)
  }

  const verification = getDonorVerification(profile, activeCard ?? null)
  redirect(
    resolvePostLoginDestination({
      role,
      needsMfaChallenge: needsMfa,
      hasConsent: Boolean(consentRecord),
      hasActiveCard: verification.hasActiveCard,
      isGraceActive: verification.isGraceActive,
    }),
  )
}

export async function adminLogin(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!parsed.success) {
    redirect(
      `/admin/login?error=${encodeURIComponent(
        firstZodError(parsed.error.issues, 'Enter your email and password.'),
      )}`,
    )
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error || !data.user) {
    if (error) console.error('[adminLogin] Sign-in failed:', error.message)
    redirect(`/admin/login?error=${encodeURIComponent('Invalid email or password.')}`)
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle()

  if (profileError || !isAdminProfile(profile)) {
    await supabase.auth.signOut()
    redirect(
      `/admin/login?error=${encodeURIComponent('This account is not an admin account.')}`,
    )
  }

  revalidatePath('/', 'layout')

  if (isAdminMfaRequired()) {
    const { data: aalData } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (needsAdminMfaChallenge(aalData, true)) {
      redirect('/admin/mfa')
    }
  }

  redirect('/admin')
}

export async function completeOnboarding(formData: FormData) {
  const { supabase, user, profile } = await requireUser()

  if (isAdminProfile(profile)) {
    redirect('/admin')
  }

  const parsed = onboardingSchema.safeParse({
    full_name: formData.get('full_name'),
    contact_number: formData.get('contact_number'),
    barangay: formData.get('barangay'),
    blood_type: formData.get('blood_type'),
    availability: formData.get('availability'),
    previous_donation_count: String(formData.get('previous_donation_count') ?? '').trim(),
    medical_condition_status: formData.get('medical_condition_status'),
    medical_condition_details: formData.get('medical_condition_details') ?? '',
    consent: formData.get('consent'),
  })

  if (!parsed.success) {
    redirect(
      `/onboarding?error=${encodeURIComponent(
        firstZodError(parsed.error.issues, 'Please review your onboarding details.'),
      )}`,
    )
  }

  const {
    full_name,
    contact_number,
    barangay,
    blood_type,
    availability,
    previous_donation_count,
    medical_condition_status,
    medical_condition_details,
  } = parsed.data

  const allowedProfileFields = {
    email: user.email ?? null,
    full_name,
    contact_number,
    barangay,
    blood_type,
    availability,
    previous_donation_count,
    medical_condition_status,
    medical_condition_details:
      medical_condition_status === 'yes' ? medical_condition_details || null : null,
  }

  const { error: profileError } = profile
    ? await supabase
        .from('profiles')
        .update(allowedProfileFields)
        .eq('id', user.id)
    : await supabase.from('profiles').insert({
        id: user.id,
        ...allowedProfileFields,
        role: 'donor',
        verification_status: 'unverified',
        donor_status: 'active',
        consent: false,
      })

  if (profileError) {
    console.error('[completeOnboarding] Profile save failed:', profileError.message)
    redirect(
      `/onboarding?error=${encodeURIComponent(
        'Could not save your donor profile. Please try again.',
      )}`,
    )
  }

  const { error: consentError } = await supabase.from('consent_records').upsert(
    {
      user_id: user.id,
      policy_version: CONSENT_POLICY_VERSION,
    },
    { onConflict: 'user_id,policy_version', ignoreDuplicates: true },
  )

  if (consentError) {
    console.error('[completeOnboarding] Consent save failed:', consentError.message)
    redirect(
      `/onboarding?error=${encodeURIComponent(
        'Could not record your privacy consent. Please try again.',
      )}`,
    )
  }

  const { data: activeCard } = await supabase
    .from('donor_cards')
    .select('status, expires_on, verified_until')
    .eq('donor_id', user.id)
    .is('superseded_at', null)
    .maybeSingle()

  const verification = getDonorVerification(profile, activeCard ?? null)

  revalidatePath('/onboarding')
  revalidatePath('/dashboard')
  revalidatePath('/admin')
  revalidatePath('/admin/donors')
  revalidatePath('/admin/map')
  revalidatePath('/admin/sms')

  if (verification.hasActiveCard || verification.isGraceActive) {
    redirect('/dashboard')
  }

  redirect('/onboarding?step=2')
}

export async function submitBloodRequest(formData: FormData) {
  const { supabase, user, profile, verification } = await requireConsentedDonor()

  const parsed = bloodRequestSchema.safeParse({
    requester_name: formData.get('requester_name'),
    patient_name: formData.get('patient_name'),
    blood_type: formData.get('blood_type'),
    units_needed: formData.get('units_needed'),
    urgency: formData.get('urgency'),
    hospital: formData.get('hospital'),
    reason: formData.get('reason') ?? '',
  })

  if (!parsed.success) {
    redirect(
      `/dashboard?tab=request&error=${encodeURIComponent(
        firstZodError(parsed.error.issues, 'Please check your blood request details.'),
      )}`,
    )
  }

  const requesterBarangay = profile.barangay?.trim()
  if (!requesterBarangay) {
    redirect(
      '/dashboard?tab=request&error=Your donor profile is missing a barangay. Please complete your profile before requesting blood.',
    )
  }

  // Enforce verified-donor eligibility and open/daily request caps on the server.
  const eligibility = evaluateRequestEligibility(
    verification,
    isVerifiedDonorCardRequired(),
  )
  if (!eligibility.allowed) {
    redirect(
      `/dashboard?tab=request&error=${encodeURIComponent(
        eligibility.reason ??
          'Donor verification is required before submitting a blood request.',
      )}`,
    )
  }

  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const [{ count: openCount }, { count: dailyCount }] = await Promise.all([
    supabase
      .from('blood_requests')
      .select('id', { count: 'exact', head: true })
      .eq('requester_id', user.id)
      .eq('status', 'pending'),
    supabase
      .from('blood_requests')
      .select('id', { count: 'exact', head: true })
      .eq('requester_id', user.id)
      .gte('created_at', oneDayAgo),
  ])

  if ((openCount ?? 0) >= MAX_OPEN_PENDING_REQUESTS) {
    redirect(
      `/dashboard?error=${encodeURIComponent(
        `You already have ${MAX_OPEN_PENDING_REQUESTS} open pending requests. Please wait for review before submitting another.`,
      )}`,
    )
  }

  if ((dailyCount ?? 0) >= MAX_DAILY_REQUESTS) {
    redirect(
      `/dashboard?error=${encodeURIComponent(
        `Daily request limit (${MAX_DAILY_REQUESTS} requests per 24 hours) reached.`,
      )}`,
    )
  }

  const { requester_name, patient_name, blood_type, units_needed, urgency, hospital, reason } =
    parsed.data

  const { error } = await supabase.from('blood_requests').insert({
    requester_id: user.id,
    requester_name,
    requester_email: user.email ?? profile.email ?? '',
    patient_name,
    blood_type,
    units_needed,
    urgency,
    barangay: requesterBarangay,
    hospital,
    reason: reason || null,
  })

  if (error) {
    console.error('[submitBloodRequest] Insert failed:', error.message)
    redirect(
      `/dashboard?error=${encodeURIComponent(
        'Could not submit your blood request. Please check your details and try again.',
      )}`,
    )
  }

  revalidatePath('/dashboard')
  revalidatePath('/admin')
  revalidatePath('/admin/requests')
  redirect('/dashboard?request=success')
}

export async function updateDonorAvailability(formData: FormData) {
  const { supabase, user } = await requireConsentedDonor()

  const parsed = availabilitySchema.safeParse({
    blood_type: formData.get('blood_type'),
    availability: formData.get('availability'),
  })

  if (!parsed.success) {
    redirect(
      `/dashboard?error=${encodeURIComponent(
        firstZodError(parsed.error.issues, 'Invalid availability update.'),
      )}`,
    )
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      blood_type: parsed.data.blood_type,
      availability: parsed.data.availability,
    })
    .eq('id', user.id)

  if (profileError) {
    console.error('[updateDonorAvailability] Update failed:', profileError.message)
    redirect(
      `/dashboard?error=${encodeURIComponent('Could not update availability. Please try again.')}`,
    )
  }

  revalidatePath('/dashboard')
  revalidatePath('/admin/donors')
  revalidatePath('/admin/map')
  redirect('/dashboard?tab=availability&profile=updated')
}

export async function updateSmsPreference(formData: FormData) {
  const { supabase, user } = await requireConsentedDonor()

  const parsed = smsOptOutSchema.safeParse({
    sms_opt_out: String(formData.get('sms_opt_out') ?? 'false'),
  })

  if (!parsed.success) {
    redirect('/dashboard?error=Invalid SMS preference selection.')
  }

  const { error } = await supabase
    .from('profiles')
    .update({ sms_opt_out: parsed.data.sms_opt_out })
    .eq('id', user.id)

  if (error) {
    console.error('[updateSmsPreference] Update failed:', error.message)
    redirect('/dashboard?error=Could not update SMS preference.')
  }

  revalidatePath('/dashboard')
  revalidatePath('/admin/sms')
  revalidatePath('/admin/donors')
  redirect('/dashboard?tab=profile&profile=updated')
}

export async function submitDataRequest(formData: FormData) {
  const { supabase, user } = await requireConsentedDonor()

  const parsed = dataRequestSchema.safeParse({
    request_type: formData.get('request_type'),
    reason: formData.get('reason') ?? '',
  })

  if (!parsed.success) {
    redirect(
      `/dashboard?error=${encodeURIComponent(
        firstZodError(parsed.error.issues, 'Invalid data request.'),
      )}`,
    )
  }

  const { error } = await supabase.from('data_requests').insert({
    user_id: user.id,
    request_type: parsed.data.request_type,
    reason: parsed.data.reason || null,
  })

  if (error) {
    console.error('[submitDataRequest] Insert failed:', error.message)
    redirect('/dashboard?error=Could not submit your data privacy request.')
  }

  revalidatePath('/dashboard')
  redirect('/dashboard?data_request=submitted')
}

export async function updateDonorStatus(formData: FormData) {
  const { supabase, user } = await requireAdmin()

  const rawVerification = formData.get('verification_status')
  const parsed = donorStatusSchema.safeParse({
    donor_id: formData.get('donor_id'),
    verification_status: rawVerification ? String(rawVerification) : undefined,
    donor_status: formData.get('donor_status'),
  })

  if (!parsed.success) {
    redirect('/admin/donors?error=Invalid donor status update')
  }

  const { donor_id, verification_status, donor_status } = parsed.data

  const [{ data: existingDonor, error: fetchError }, { data: activeCard }] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('verification_status, donor_status')
        .eq('id', donor_id)
        .maybeSingle(),
      supabase
        .from('donor_cards')
        .select('id, status')
        .eq('donor_id', donor_id)
        .is('superseded_at', null)
        .maybeSingle(),
    ])

  if (fetchError || !existingDonor) {
    redirect('/admin/donors?error=Donor profile not found.')
  }

  let nextVerification = existingDonor.verification_status

  // Keep manual verification changes aligned with donor_cards single-source-of-truth rules.
  if (verification_status && verification_status !== existingDonor.verification_status) {
    if (verification_status === 'approved' && !activeCard) {
      redirect(
        '/admin/donors?error=Upload and review a donor card before approving donor verification.',
      )
    }

    if (
      activeCard &&
      (verification_status === 'approved' || verification_status === 'rejected')
    ) {
      const { error: rpcError } = await supabase.rpc('review_donor_card', {
        p_donor_id: donor_id,
        p_card_id: activeCard.id,
        p_decision: verification_status,
        p_rejection_reason:
          verification_status === 'rejected'
            ? 'Marked rejected by administrator.'
            : null,
        p_card_number: null,
        p_expires_on: null,
        p_update_card_meta: false,
      })

      if (rpcError) {
        console.error('[updateDonorStatus] review_donor_card RPC failed:', rpcError.message)
        redirect('/admin/donors?error=Could not synchronize verification decision.')
      }
      nextVerification = verification_status
    } else {
      nextVerification = verification_status
    }
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      donor_status,
      ...(nextVerification !== existingDonor.verification_status
        ? { verification_status: nextVerification }
        : {}),
    })
    .eq('id', donor_id)

  if (error) {
    console.error('[updateDonorStatus] Update failed:', error.message)
    redirect('/admin/donors?error=Could not update donor status.')
  }

  const oldStatus = `${existingDonor.verification_status}/${existingDonor.donor_status}`
  const newStatus = `${nextVerification}/${donor_status}`

  const { error: auditError } = await supabase.from('admin_audit_log').insert({
    admin_id: user.id,
    action: 'update_donor_status',
    target_type: 'profile',
    target_id: donor_id,
    old_status: oldStatus,
    new_status: newStatus,
  })

  if (auditError) {
    console.error('[updateDonorStatus] Audit log failed:', auditError.message)
  }

  revalidatePath('/admin')
  revalidatePath('/admin/donors')
  revalidatePath(`/admin/donors/${donor_id}`)
  revalidatePath('/admin/map')
  revalidatePath('/admin/sms')
  revalidatePath('/dashboard')
  redirect('/admin/donors?updated=1')
}

export async function sendDonorSms(formData: FormData) {
  const { supabase, user } = await requireAdmin()

  const rawMulti = formData
    .getAll('donor_ids')
    .map((v) => String(v).trim())
    .filter(Boolean)
  const rawSingle = String(formData.get('donor_id') ?? '').trim()
  const donorIds = Array.from(
    new Set(rawMulti.length > 0 ? rawMulti : rawSingle ? [rawSingle] : []),
  )
  const primaryDonorId = donorIds[0] ?? ''

  const parsed = sendSmsSchema.safeParse({
    donor_ids: donorIds,
    message: formData.get('message'),
  })

  if (!parsed.success) {
    redirectToSms(
      primaryDonorId,
      'error',
      firstZodError(parsed.error.issues, 'Choose valid donors and enter a valid SMS message.'),
    )
  }

  if (!isTwilioConfigured()) {
    redirectToSms(
      primaryDonorId,
      'error',
      'SMS sending is not configured on the server.',
    )
  }

  // Enforce per-admin hourly SMS rate limit
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count: recentSmsCount } = await supabase
    .from('sms_logs')
    .select('id', { count: 'exact', head: true })
    .eq('admin_id', user.id)
    .gte('created_at', oneHourAgo)
    .eq('status', 'sent')

  if ((recentSmsCount ?? 0) + parsed.data.donor_ids.length > SMS_ADMIN_RATE_LIMIT_PER_HOUR) {
    redirectToSms(
      primaryDonorId,
      'error',
      `Hourly SMS limit (${SMS_ADMIN_RATE_LIMIT_PER_HOUR} messages/hour) would be exceeded.`,
    )
  }

  const [{ data: donors, error: donorError }, { data: cardRows }] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('id, contact_number, consent, sms_opt_out, verification_status, verification_grace_until')
        .in('id', parsed.data.donor_ids)
        .eq('role', 'donor'),
      supabase
        .from('donor_cards')
        .select('donor_id, status, expires_on, verified_until')
        .in('donor_id', parsed.data.donor_ids)
        .is('superseded_at', null),
    ])

  if (donorError || !donors?.length) {
    if (donorError) console.error('[sendDonorSms] Donor query failed:', donorError.message)
    redirectToSms(primaryDonorId, 'error', 'Could not load selected donor records.')
  }

  const { data: consentRows } = await supabase
    .from('consent_records')
    .select('user_id')
    .in('user_id', parsed.data.donor_ids)
    .eq('policy_version', CONSENT_POLICY_VERSION)

  const consentedSet = new Set((consentRows ?? []).map((row) => row.user_id))
  const cardByDonor = new Map(
    (cardRows ?? []).map((row) => [row.donor_id as string, row]),
  )
  const fullMessage = `${parsed.data.message}${SMS_OPT_OUT_FOOTER}`

  let sentCount = 0
  let skippedOptOut = 0
  let skippedNoConsent = 0
  let skippedUnverified = 0
  let failedCount = 0

  for (const donor of donors) {
    if (!donor.consent || !consentedSet.has(donor.id)) {
      skippedNoConsent += 1
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: donor.id,
        sms_type: 'custom',
        status: 'skipped_no_consent',
      })
      continue
    }

    if (donor.sms_opt_out) {
      skippedOptOut += 1
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: donor.id,
        sms_type: 'custom',
        status: 'skipped_opt_out',
      })
      continue
    }

    const verification = getDonorVerification(
      donor,
      cardByDonor.get(donor.id) ?? null,
    )
    if (!verification.isVerified) {
      skippedUnverified += 1
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: donor.id,
        sms_type: 'custom',
        status: 'skipped_unverified',
      })
      continue
    }

    const phoneNumber = donor.contact_number
      ? normalizeSmsPhoneNumber(donor.contact_number)
      : null

    if (!phoneNumber) {
      failedCount += 1
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: donor.id,
        sms_type: 'custom',
        status: 'failed',
      })
      continue
    }

    const result = await sendTwilioSms({ to: phoneNumber, body: fullMessage })
    if (result.ok) {
      sentCount += 1
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: donor.id,
        sms_type: 'custom',
        status: 'sent',
      })
    } else {
      failedCount += 1
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: donor.id,
        sms_type: 'custom',
        status: 'failed',
      })
    }
  }

  revalidatePath('/admin/sms')

  if (sentCount === 0) {
    redirectToSms(
      primaryDonorId,
      'error',
      `No messages were sent (unverified/expired: ${skippedUnverified}, opted out: ${skippedOptOut}, unconsented: ${skippedNoConsent}, failed: ${failedCount}).`,
    )
  }

  const summaryParts = [`Sent ${sentCount} SMS message(s)`]
  if (skippedUnverified > 0) summaryParts.push(`${skippedUnverified} unverified/expired`)
  if (skippedOptOut > 0) summaryParts.push(`${skippedOptOut} opted out`)
  if (skippedNoConsent > 0) summaryParts.push(`${skippedNoConsent} missing consent`)
  if (failedCount > 0) summaryParts.push(`${failedCount} failed`)

  redirectToSms(primaryDonorId, 'sent', `${summaryParts.join(' · ')}.`)
}

export async function updateBloodRequestStatus(formData: FormData) {
  const { supabase, user } = await requireAdmin()

  const parsed = requestStatusSchema.safeParse({
    request_id: formData.get('request_id'),
    status: formData.get('status'),
  })

  if (!parsed.success) {
    redirect('/admin/requests?error=Invalid request status')
  }

  const { request_id: requestId, status } = parsed.data

  const { data: request, error: requestError } = await supabase
    .from('blood_requests')
    .select('requester_id, requester_name, patient_name, status')
    .eq('id', requestId)
    .single()

  if (requestError || !request) {
    redirect('/admin/requests?error=Blood request not found.')
  }

  const { error } = await supabase
    .from('blood_requests')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', requestId)

  if (error) {
    console.error('[updateBloodRequestStatus] Update failed:', error.message)
    redirect('/admin/requests?error=Could not update blood request status.')
  }

  const { error: auditError } = await supabase.from('admin_audit_log').insert({
    admin_id: user.id,
    action: 'update_request_status',
    target_type: 'blood_request',
    target_id: requestId,
    old_status: request.status,
    new_status: status,
  })

  if (auditError) {
    console.error('[updateBloodRequestStatus] Audit log failed:', auditError.message)
  }

  const shouldNotify =
    request.status !== status && ['approved', 'rejected', 'fulfilled'].includes(status)
  let smsError = ''

  if (shouldNotify && isTwilioConfigured()) {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const [{ count: recentSmsCount }, { data: profile }] = await Promise.all([
      supabase
        .from('sms_logs')
        .select('id', { count: 'exact', head: true })
        .eq('admin_id', user.id)
        .gte('created_at', oneHourAgo)
        .eq('status', 'sent'),
      supabase
        .from('profiles')
        .select('contact_number, consent, sms_opt_out')
        .eq('id', request.requester_id)
        .maybeSingle(),
    ])

    if ((recentSmsCount ?? 0) >= SMS_ADMIN_RATE_LIMIT_PER_HOUR) {
      smsError = 'Status updated, but hourly SMS rate limit was reached.'
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: request.requester_id,
        sms_type: 'request_status',
        status: 'rate_limited',
      })
    } else if (!profile?.consent) {
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: request.requester_id,
        sms_type: 'request_status',
        status: 'skipped_no_consent',
      })
    } else if (profile.sms_opt_out) {
      await supabase.from('sms_logs').insert({
        admin_id: user.id,
        recipient_donor_id: request.requester_id,
        sms_type: 'request_status',
        status: 'skipped_opt_out',
      })
    } else if (profile.contact_number) {
      const phoneNumber = normalizeSmsPhoneNumber(profile.contact_number)

      if (!phoneNumber) {
        smsError =
          'Status updated, but the result SMS could not be sent because the saved number is invalid.'
        await supabase.from('sms_logs').insert({
          admin_id: user.id,
          recipient_donor_id: request.requester_id,
          sms_type: 'request_status',
          status: 'failed',
        })
      } else {
        const message = `Hello ${request.requester_name}, your blood request for ${request.patient_name} is now ${status}. Please contact the BloodLink administrator for details.`
        const smsResult = await sendTwilioSms({ to: phoneNumber, body: message })

        await supabase.from('sms_logs').insert({
          admin_id: user.id,
          recipient_donor_id: request.requester_id,
          sms_type: 'request_status',
          status: smsResult.ok ? 'sent' : 'failed',
        })

        if (!smsResult.ok) {
          smsError = 'Status updated, but the result SMS could not be sent.'
        }
      }
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/requests')
  revalidatePath('/admin/requests/history')
  revalidatePath('/admin/reports')
  revalidatePath('/dashboard')
  redirect(
    `/admin/requests?updated=1${smsError ? `&error=${encodeURIComponent(smsError)}` : ''}`,
  )
}

export async function uploadDonorCard(formData: FormData) {
  const { supabase, user } = await requireConsentedUser()

  const result = await processAndStoreDonorCard({
    supabase,
    userId: user.id,
    formData,
  })

  const fromOnboarding = formData.get('source') === 'onboarding'
  if (!result.ok) {
    redirect(
      fromOnboarding
        ? `/onboarding?step=2&error=${encodeURIComponent(result.error)}`
        : `/dashboard?tab=profile&error=${encodeURIComponent(result.error)}`,
    )
  }

  revalidatePath('/onboarding')
  revalidatePath('/dashboard')
  revalidatePath('/admin')
  revalidatePath('/admin/donors')
  revalidatePath('/admin/requests')
  revalidatePath('/admin/reports')
  revalidatePath('/admin/map')
  revalidatePath('/admin/sms')
  redirect(fromOnboarding ? '/dashboard?card=uploaded' : '/dashboard?tab=profile&card=uploaded')
}

export async function deleteDonorCard() {
  const { supabase, user } = await requireConsentedUser()

  const { data: activeCard, error: fetchError } = await supabase
    .from('donor_cards')
    .select('id, storage_path')
    .eq('donor_id', user.id)
    .is('superseded_at', null)
    .maybeSingle()

  if (fetchError) {
    console.error('[deleteDonorCard] Query failed:', fetchError.message)
    redirect('/dashboard?tab=profile&error=Could not locate your donor card.')
  }

  if (!activeCard) {
    redirect('/onboarding?step=2')
  }

  const { error: deleteError } = await supabase
    .from('donor_cards')
    .delete()
    .eq('id', activeCard.id)
    .eq('donor_id', user.id)

  if (deleteError) {
    console.error('[deleteDonorCard] Delete failed:', deleteError.message)
    redirect('/dashboard?tab=profile&error=Could not remove your donor card.')
  }

  if (activeCard.storage_path) {
    const { error: storageError } = await supabase.storage
      .from(DONOR_CARD_BUCKET)
      .remove([activeCard.storage_path])
    if (storageError) {
      console.error('[deleteDonorCard] Storage cleanup failed:', storageError.message)
    }
  }

  revalidatePath('/onboarding')
  revalidatePath('/dashboard')
  revalidatePath('/admin')
  revalidatePath('/admin/donors')
  revalidatePath('/admin/requests')
  revalidatePath('/admin/reports')
  revalidatePath('/admin/map')
  revalidatePath('/admin/sms')
  redirect('/onboarding?step=2&card=removed')
}

export async function reviewDonorCard(formData: FormData) {
  const { supabase } = await requireAdmin()

  const parsed = donorCardReviewSchema.safeParse({
    donor_id: formData.get('donor_id'),
    card_id: formData.get('card_id'),
    decision: formData.get('decision'),
    card_number: formData.get('card_number') ?? '',
    expires_on: formData.get('expires_on') ?? '',
    rejection_reason: formData.get('rejection_reason') ?? '',
  })

  if (!parsed.success) {
    redirect(
      `/admin/donors?error=${encodeURIComponent(
        firstZodError(parsed.error.issues, 'Invalid donor card review input.'),
      )}`,
    )
  }

  const {
    donor_id,
    card_id,
    decision,
    card_number,
    expires_on,
    rejection_reason,
  } = parsed.data

  const { error: rpcError } = await supabase.rpc('review_donor_card', {
    p_donor_id: donor_id,
    p_card_id: card_id,
    p_decision: decision,
    p_rejection_reason: decision === 'rejected' ? rejection_reason : null,
    p_card_number: card_number || null,
    p_expires_on: expires_on || null,
    p_update_card_meta: true,
  })

  if (rpcError) {
    console.error('[reviewDonorCard] RPC failed:', rpcError.message)
    redirect('/admin/donors?error=Could not save donor card review.')
  }

  const nextPendingRaw = String(formData.get('next_pending_donor_id') ?? '').trim()
  const hasValidNextPending =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      nextPendingRaw,
    )

  revalidatePath('/admin')
  revalidatePath('/admin/donors')
  revalidatePath(`/admin/donors/${donor_id}`)
  revalidatePath('/admin/requests')
  revalidatePath('/admin/reports')
  revalidatePath('/admin/map')
  revalidatePath('/admin/sms')
  revalidatePath('/dashboard')

  if (hasValidNextPending) {
    redirect(
      `/admin/donors?cardUpdated=${decision}&reviewCard=${encodeURIComponent(nextPendingRaw)}`,
    )
  }

  redirect(`/admin/donors?cardUpdated=${decision}`)
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}
