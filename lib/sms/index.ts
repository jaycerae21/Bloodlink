import 'server-only'

import crypto from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  CONSENT_POLICY_VERSION,
  SMS_ADMIN_RATE_LIMIT_PER_HOUR,
  SMS_OPT_OUT_FOOTER,
} from '@/lib/constants'
import { getDonorVerification } from '@/lib/donor-cards'
import { matchesDonorSearch, buildDonorSearchPlan } from '@/lib/donor-search'
import { isUnknownBloodType } from '@/lib/constants'
import { maskPhoneNumber, normalizeSmsPhoneNumber } from '@/lib/phone'
import { fakeSmsAdapter } from '@/lib/sms/providers/fake'
import { semaphoreAdapter } from '@/lib/sms/providers/semaphore'
import { twilioAdapter } from '@/lib/sms/providers/twilio'
import { fetchUniSmsMessageStatus, unismsAdapter } from '@/lib/sms/providers/unisms'
import { calculateSmsSegments } from '@/lib/sms/segments'
import type {
  SmsDeliveryStatus,
  SmsErrorCategory,
  SmsHealthCheckResult,
  SmsProviderAdapter,
  SmsProviderId,
  SmsProviderMetadata,
  SmsSendRequest,
  SmsSendResult,
} from '@/lib/sms/types'
import { SMS_PROVIDER_IDS } from '@/lib/sms/types'

const ADAPTERS: Record<SmsProviderId, SmsProviderAdapter> = {
  unisms: unismsAdapter,
  semaphore: semaphoreAdapter,
  twilio: twilioAdapter,
  fake: fakeSmsAdapter,
}

const DEFAULT_RETRY_DELAYS_MS = [350, 900]

export function resolveSmsProviderId(
  env: Record<string, string | undefined> = process.env,
): { providerId: SmsProviderId; explicit: boolean; invalidConfiguredValue?: string } {
  const raw = env.SMS_PROVIDER?.trim().toLowerCase()
  if (raw) {
    if ((SMS_PROVIDER_IDS as readonly string[]).includes(raw)) {
      return { providerId: raw as SmsProviderId, explicit: true }
    }
    return {
      providerId: 'unisms',
      explicit: true,
      invalidConfiguredValue: raw,
    }
  }

  // Auto-detect sensible fallback when SMS_PROVIDER is unset:
  // prefer UniSMS -> Semaphore -> Twilio, defaulting to UniSMS.
  if (env.UNISMS_API_KEY?.trim()) {
    return { providerId: 'unisms', explicit: false }
  }
  if (env.SEMAPHORE_API_KEY?.trim()) {
    return { providerId: 'semaphore', explicit: false }
  }
  if (
    env.TWILIO_ACCOUNT_SID?.trim() &&
    env.TWILIO_AUTH_TOKEN?.trim() &&
    (env.TWILIO_FROM_NUMBER?.trim() || env.TWILIO_MESSAGING_SERVICE_SID?.trim())
  ) {
    return { providerId: 'twilio', explicit: false }
  }

  return { providerId: 'unisms', explicit: false }
}

export function getSmsAdapter(providerId?: SmsProviderId): SmsProviderAdapter {
  const id = providerId ?? resolveSmsProviderId().providerId
  return ADAPTERS[id]
}

export function getSmsProviderMetadata(providerId?: SmsProviderId): SmsProviderMetadata {
  return getSmsAdapter(providerId).metadata
}

export function validateSmsProviderEnv(): {
  ok: boolean
  providerId: SmsProviderId
  missing: string[]
  message?: string
} {
  const resolved = resolveSmsProviderId()
  if (resolved.invalidConfiguredValue) {
    return {
      ok: false,
      providerId: resolved.providerId,
      missing: ['SMS_PROVIDER'],
      message: `Unsupported SMS_PROVIDER="${resolved.invalidConfiguredValue}". Expected one of: ${SMS_PROVIDER_IDS.join(', ')}.`,
    }
  }

  const adapter = ADAPTERS[resolved.providerId]
  const validation = adapter.validateEnv()
  if (!validation.ok) {
    return {
      ok: false,
      providerId: adapter.id,
      missing: validation.missing,
      message: validation.message,
    }
  }

  return { ok: true, providerId: adapter.id, missing: [] }
}

export function isSmsConfigured(): boolean {
  return validateSmsProviderEnv().ok
}

export async function checkSmsProviderHealth(
  providerId?: SmsProviderId,
): Promise<SmsHealthCheckResult> {
  const resolved = providerId
    ? { providerId, invalidConfiguredValue: undefined }
    : resolveSmsProviderId()

  if (resolved.invalidConfiguredValue) {
    const adapter = ADAPTERS[resolved.providerId]
    return {
      ok: false,
      provider: adapter.id,
      providerLabel: adapter.metadata.label,
      configured: false,
      reachable: false,
      statusLabel: 'Invalid SMS_PROVIDER config',
      summary: `SMS_PROVIDER="${resolved.invalidConfiguredValue}" is not recognized. Choose unisms, semaphore, twilio, or fake.`,
      checkedAt: new Date().toISOString(),
    }
  }

  return ADAPTERS[resolved.providerId].healthCheck()
}

export async function sendSmsWithRetry(
  request: SmsSendRequest,
  options?: {
    adapter?: SmsProviderAdapter
    retryDelaysMs?: number[]
  },
): Promise<SmsSendResult> {
  const segments = calculateSmsSegments(request.body)
  const resolved = resolveSmsProviderId()
  const adapter = options?.adapter ?? ADAPTERS[resolved.providerId]

  if (!options?.adapter && resolved.invalidConfiguredValue) {
    return {
      ok: false,
      provider: adapter.id,
      providerMessageId: null,
      deliveryStatus: 'failed',
      errorCategory: 'unconfigured',
      errorMessage: 'SMS provider configuration is invalid on the server.',
      internalError: `Invalid SMS_PROVIDER="${resolved.invalidConfiguredValue}"`,
      retryable: false,
      attemptCount: 0,
      segments,
    }
  }

  const envCheck = adapter.validateEnv()
  if (!envCheck.ok) {
    console.error(`[sms:${adapter.id}] Provider unconfigured: ${envCheck.message}`)
    return {
      ok: false,
      provider: adapter.id,
      providerMessageId: null,
      deliveryStatus: 'failed',
      errorCategory: 'unconfigured',
      errorMessage: 'SMS provider is not configured on the server.',
      internalError: envCheck.message,
      retryable: false,
      attemptCount: 0,
      segments,
    }
  }

  const normalizedPhone = normalizeSmsPhoneNumber(request.to)
  if (!normalizedPhone) {
    return {
      ok: false,
      provider: adapter.id,
      providerMessageId: null,
      deliveryStatus: 'failed',
      errorCategory: 'invalid_number',
      errorMessage: 'SMS could not be delivered: mobile number format is invalid.',
      retryable: false,
      attemptCount: 0,
      segments,
    }
  }

  const idempotencyKey = request.idempotencyKey ?? crypto.randomUUID()
  const delays = options?.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS
  const maxAttempts = 1 + delays.length

  let lastResult: Omit<SmsSendResult, 'attemptCount' | 'segments'> | null = null
  let attempts = 0

  for (let i = 0; i < maxAttempts; i += 1) {
    attempts = i + 1
    const outcome = await adapter.send({
      to: normalizedPhone,
      body: request.body,
      idempotencyKey,
    })
    lastResult = outcome

    if (outcome.ok) {
      return {
        ...outcome,
        attemptCount: attempts,
        segments,
      }
    }

    if (!outcome.retryable || i >= delays.length) {
      break
    }

    const waitMs = delays[i] ?? 300
    await new Promise((resolve) => setTimeout(resolve, waitMs))
  }

  console.error(
    `[sms:${adapter.id}] Delivery failed after ${attempts} attempt(s) to ${maskPhoneNumber(normalizedPhone)} [${lastResult?.errorCategory ?? 'unknown'}]: ${lastResult?.internalError ?? lastResult?.errorMessage ?? 'unknown error'}`,
  )

  return {
    ok: false,
    provider: adapter.id,
    providerMessageId: lastResult?.providerMessageId ?? null,
    deliveryStatus: 'failed',
    errorCategory: lastResult?.errorCategory ?? 'unknown',
    errorMessage:
      lastResult?.errorMessage ?? 'The SMS provider could not deliver the message.',
    internalError: lastResult?.internalError,
    retryable: Boolean(lastResult?.retryable),
    attemptCount: attempts,
    segments,
    rawStatusCode: lastResult?.rawStatusCode,
  }
}

export type SmsLogRow = {
  id: string
  sms_type: string
  status: string
  created_at: string
  provider?: string | null
  provider_message_id?: string | null
  delivery_status?: string | null
  error_category?: string | null
  attempt_count?: number | null
  delivered_at?: string | null
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    Boolean(error.message && /column/i.test(error.message))
  )
}

export async function insertSmsLog(
  supabase: SupabaseClient,
  entry: {
    adminId: string
    recipientDonorId: string
    smsType: 'custom' | 'request_status'
    status:
      | 'sent'
      | 'failed'
      | 'skipped_opt_out'
      | 'skipped_no_consent'
      | 'skipped_unverified'
      | 'rate_limited'
    provider?: SmsProviderId
    providerMessageId?: string | null
    deliveryStatus?: SmsDeliveryStatus | null
    errorCategory?: SmsErrorCategory | null
    attemptCount?: number
  },
): Promise<void> {
  const extendedPayload = {
    admin_id: entry.adminId,
    recipient_donor_id: entry.recipientDonorId,
    sms_type: entry.smsType,
    status: entry.status,
    provider: entry.provider ?? null,
    provider_message_id: entry.providerMessageId ?? null,
    delivery_status: entry.deliveryStatus ?? null,
    error_category: entry.errorCategory ?? null,
    attempt_count: entry.attemptCount ?? 0,
  }

  const { error } = await supabase.from('sms_logs').insert(extendedPayload)
  if (!error) return

  if (isMissingColumnError(error)) {
    const { error: legacyError } = await supabase.from('sms_logs').insert({
      admin_id: entry.adminId,
      recipient_donor_id: entry.recipientDonorId,
      sms_type: entry.smsType,
      status: entry.status,
    })
    if (legacyError) {
      console.error('[sms] Failed to write legacy sms_logs row:', legacyError.message)
    }
    return
  }

  console.error('[sms] Failed to write sms_logs row:', error.message)
}

export async function fetchRecentSmsLogs(
  supabase: SupabaseClient,
  options: { limit?: number; recipientDonorId?: string } = {},
): Promise<SmsLogRow[]> {
  const limit = options.limit ?? 10

  const buildQuery = (columns: string) => {
    let query = supabase
      .from('sms_logs')
      .select(columns)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (options.recipientDonorId) {
      query = query.eq('recipient_donor_id', options.recipientDonorId)
    }
    return query
  }

  const { data, error } = await buildQuery(
    'id, sms_type, status, created_at, provider, provider_message_id, delivery_status, error_category, attempt_count, delivered_at',
  )

  if (!error && data) {
    return data as unknown as SmsLogRow[]
  }

  if (isMissingColumnError(error)) {
    const { data: legacyData } = await buildQuery('id, sms_type, status, created_at')
    return ((legacyData ?? []) as unknown as SmsLogRow[])
  }

  if (error) {
    console.error('[sms] Failed to load sms_logs:', error.message)
  }
  return []
}

export async function reconcileUniSmsLogStatus(
  supabase: SupabaseClient,
  logId: string,
): Promise<{ ok: true; deliveryStatus: SmsDeliveryStatus } | { ok: false; error: string }> {
  const { data: row, error } = await supabase
    .from('sms_logs')
    .select('id, provider, provider_message_id, delivery_status')
    .eq('id', logId)
    .maybeSingle()

  if (error || !row) {
    return { ok: false, error: 'SMS log entry not found.' }
  }

  if (row.provider !== 'unisms' || !row.provider_message_id) {
    return { ok: false, error: 'Status lookup is only available for UniSMS logs with a reference ID.' }
  }

  const lookup = await fetchUniSmsMessageStatus(row.provider_message_id)
  if (!lookup.ok) {
    return { ok: false, error: lookup.error }
  }

  const updatePayload: Record<string, unknown> = {
    delivery_status: lookup.deliveryStatus,
  }
  if (lookup.deliveryStatus === 'failed') {
    updatePayload.status = 'failed'
  } else if (lookup.deliveryStatus === 'delivered') {
    updatePayload.status = 'sent'
    updatePayload.delivered_at = new Date().toISOString()
  } else if (lookup.deliveryStatus === 'sent') {
    updatePayload.status = 'sent'
  }

  const { error: updateError } = await supabase
    .from('sms_logs')
    .update(updatePayload)
    .eq('id', logId)

  if (updateError) {
    return { ok: false, error: 'Could not update SMS log status.' }
  }

  return { ok: true, deliveryStatus: lookup.deliveryStatus }
}

async function getAdminHourlySentCount(
  supabase: SupabaseClient,
  adminId: string,
): Promise<number> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count } = await supabase
    .from('sms_logs')
    .select('id', { count: 'exact', head: true })
    .eq('admin_id', adminId)
    .gte('created_at', oneHourAgo)
    .eq('status', 'sent')
  return count ?? 0
}

export type BulkSmsDispatchSkippedDetail = {
  reason: 'no_consent' | 'opted_out' | 'unverified_or_expired' | 'invalid_number' | 'provider_failed'
  count: number
}

export type BulkSmsDispatchResult =
  | {
      ok: true
      summary: string
      sentCount: number
      failedCount: number
      skippedCount: number
      skippedDetails: BulkSmsDispatchSkippedDetail[]
    }
  | {
      ok: false
      error: string
      sentCount?: number
      failedCount?: number
      skippedCount?: number
      skippedDetails?: BulkSmsDispatchSkippedDetail[]
    }

const BULK_SMS_BATCH_CONCURRENCY = 3

export async function resolveMatchingEligibleDonorIds(params: {
  supabase: SupabaseClient
  filterQ?: string
  filterBloodType?: string
  filterBarangay?: string
}): Promise<{ ok: true; donorIds: string[] } | { ok: false; error: string }> {
  const [{ data: donors, error: donorError }, { data: cardRows }, { data: consentRows }] =
    await Promise.all([
      params.supabase
        .from('profiles')
        .select(
          'id, full_name, contact_number, barangay, blood_type, consent, sms_opt_out, verification_status, verification_grace_until',
        )
        .eq('role', 'donor')
        .eq('consent', true)
        .eq('sms_opt_out', false)
        .not('contact_number', 'is', null)
        .order('full_name'),
      params.supabase
        .from('donor_card_status_summary')
        .select('donor_id, status, expires_on, verified_until'),
      params.supabase
        .from('consent_records')
        .select('user_id')
        .eq('policy_version', CONSENT_POLICY_VERSION),
    ])

  if (donorError) {
    console.error('[resolveMatchingEligibleDonorIds] Query failed:', donorError.message)
    return { ok: false, error: 'Could not resolve matching donor recipients.' }
  }

  const consentedSet = new Set((consentRows ?? []).map((r) => r.user_id as string))
  const cardByDonor = new Map(
    (cardRows ?? []).map((row) => [row.donor_id as string, row]),
  )

  const searchPlan = buildDonorSearchPlan(params.filterQ)
  const targetBloodType = (params.filterBloodType ?? '').trim()
  const targetBarangay = (params.filterBarangay ?? '').trim().toLowerCase()

  const matchedIds: string[] = []
  for (const donor of donors ?? []) {
    if (!consentedSet.has(donor.id)) continue
    if (!donor.contact_number || !normalizeSmsPhoneNumber(donor.contact_number)) continue

    const cardRow = cardByDonor.get(donor.id)
    const verification = getDonorVerification(
      donor,
      cardRow
        ? {
            status: cardRow.status as 'pending' | 'approved' | 'rejected',
            expires_on: (cardRow.expires_on as string | null) ?? null,
            verified_until: (cardRow.verified_until as string | null) ?? null,
          }
        : null,
    )
    if (!verification.isVerified) continue

    if (targetBloodType && targetBloodType !== 'all') {
      if (targetBloodType === 'Unknown') {
        if (!isUnknownBloodType(donor.blood_type)) continue
      } else if ((donor.blood_type ?? '').trim().toUpperCase() !== targetBloodType.toUpperCase()) {
        continue
      }
    }

    if (targetBarangay && targetBarangay !== 'all') {
      if ((donor.barangay ?? '').trim().toLowerCase() !== targetBarangay) continue
    }

    if (!matchesDonorSearch(donor, searchPlan)) continue

    matchedIds.push(donor.id)
  }

  return { ok: true, donorIds: matchedIds }
}

export async function dispatchAdminDonorSms(params: {
  supabase: SupabaseClient
  adminId: string
  donorIds: string[]
  message: string
}): Promise<BulkSmsDispatchResult> {
  const uniqueDonorIds = Array.from(new Set(params.donorIds))
  if (uniqueDonorIds.length === 0) {
    return { ok: false, error: 'Select at least one eligible donor.' }
  }

  const envStatus = validateSmsProviderEnv()
  if (!envStatus.ok) {
    return {
      ok: false,
      error: `SMS provider (${envStatus.providerId}) is not configured on the server.`,
    }
  }

  const recentSmsCount = await getAdminHourlySentCount(params.supabase, params.adminId)
  if (recentSmsCount + uniqueDonorIds.length > SMS_ADMIN_RATE_LIMIT_PER_HOUR) {
    return {
      ok: false,
      error: `Hourly SMS limit (${SMS_ADMIN_RATE_LIMIT_PER_HOUR} messages/hour) would be exceeded (${recentSmsCount} sent in the past hour).`,
    }
  }

  const [{ data: profiles, error: donorError }, { data: cardRows }, { data: consentRows }] =
    await Promise.all([
      params.supabase
        .from('profiles')
        .select(
          'id, role, contact_number, consent, sms_opt_out, verification_status, verification_grace_until',
        )
        .in('id', uniqueDonorIds),
      params.supabase
        .from('donor_cards')
        .select('donor_id, status, expires_on, verified_until')
        .in('donor_id', uniqueDonorIds)
        .is('superseded_at', null),
      params.supabase
        .from('consent_records')
        .select('user_id')
        .in('user_id', uniqueDonorIds)
        .eq('policy_version', CONSENT_POLICY_VERSION),
    ])

  if (donorError || !profiles) {
    if (donorError) console.error('[dispatchAdminDonorSms] Donor query failed:', donorError.message)
    return { ok: false, error: 'Could not load selected donor records.' }
  }

  const profileMap = new Map(profiles.map((row) => [row.id as string, row]))
  const invalidIds = uniqueDonorIds.filter((id) => {
    const row = profileMap.get(id)
    // Reject missing/unknown IDs and any non-donor role (preserving compatibility with mocks that omit role when pre-filtered).
    return !row || (row.role != null && row.role !== 'donor')
  })

  if (invalidIds.length > 0) {
    console.warn('[dispatchAdminDonorSms] Rejected non-donor or unknown recipient IDs', {
      adminId: params.adminId,
      invalidCount: invalidIds.length,
    })
    return {
      ok: false,
      error:
        'One or more selected recipient IDs are not registered donor accounts. Request rejected.',
    }
  }

  const consentedSet = new Set((consentRows ?? []).map((row) => row.user_id))
  const cardByDonor = new Map(
    (cardRows ?? []).map((row) => [row.donor_id as string, row]),
  )
  const fullMessage = `${params.message}${SMS_OPT_OUT_FOOTER}`
  const providerId = envStatus.providerId
  const batchId = crypto.randomUUID()

  let sentCount = 0
  let skippedOptOut = 0
  let skippedNoConsent = 0
  let skippedUnverified = 0
  let invalidNumberCount = 0
  let failedCount = 0
  let lastFailureReason = ''

  type EligibleTarget = { donorId: string; phoneNumber: string }
  const eligibleTargets: EligibleTarget[] = []

  for (const id of uniqueDonorIds) {
    const donor = profileMap.get(id)!
    if (!donor.consent || !consentedSet.has(donor.id)) {
      skippedNoConsent += 1
      await insertSmsLog(params.supabase, {
        adminId: params.adminId,
        recipientDonorId: donor.id,
        smsType: 'custom',
        status: 'skipped_no_consent',
        provider: providerId,
      })
      continue
    }

    if (donor.sms_opt_out) {
      skippedOptOut += 1
      await insertSmsLog(params.supabase, {
        adminId: params.adminId,
        recipientDonorId: donor.id,
        smsType: 'custom',
        status: 'skipped_opt_out',
        provider: providerId,
      })
      continue
    }

    const verification = getDonorVerification(
      donor,
      cardByDonor.get(donor.id) ?? null,
    )
    if (!verification.isVerified) {
      skippedUnverified += 1
      await insertSmsLog(params.supabase, {
        adminId: params.adminId,
        recipientDonorId: donor.id,
        smsType: 'custom',
        status: 'skipped_unverified',
        provider: providerId,
      })
      continue
    }

    const phoneNumber = donor.contact_number
      ? normalizeSmsPhoneNumber(donor.contact_number)
      : null

    if (!phoneNumber) {
      invalidNumberCount += 1
      failedCount += 1
      lastFailureReason = 'SMS could not be delivered: recipient number invalid.'
      await insertSmsLog(params.supabase, {
        adminId: params.adminId,
        recipientDonorId: donor.id,
        smsType: 'custom',
        status: 'failed',
        provider: providerId,
        deliveryStatus: 'failed',
        errorCategory: 'invalid_number',
      })
      continue
    }

    eligibleTargets.push({ donorId: donor.id, phoneNumber })
  }

  // Send in small batches with limited concurrency; a partial failure never aborts remaining batches.
  for (let i = 0; i < eligibleTargets.length; i += BULK_SMS_BATCH_CONCURRENCY) {
    const chunk = eligibleTargets.slice(i, i + BULK_SMS_BATCH_CONCURRENCY)
    const outcomes = await Promise.all(
      chunk.map(async ({ donorId, phoneNumber }) => {
        const result = await sendSmsWithRetry({
          to: phoneNumber,
          body: fullMessage,
          idempotencyKey: `bulk_${batchId}_${donorId}`,
        })
        return { donorId, result }
      }),
    )

    for (const { donorId, result } of outcomes) {
      if (result.ok) {
        sentCount += 1
        await insertSmsLog(params.supabase, {
          adminId: params.adminId,
          recipientDonorId: donorId,
          smsType: 'custom',
          status: 'sent',
          provider: result.provider,
          providerMessageId: result.providerMessageId,
          deliveryStatus: result.deliveryStatus,
          attemptCount: result.attemptCount,
        })
      } else {
        failedCount += 1
        if (result.errorMessage) {
          lastFailureReason = result.errorMessage
        }
        await insertSmsLog(params.supabase, {
          adminId: params.adminId,
          recipientDonorId: donorId,
          smsType: 'custom',
          status: 'failed',
          provider: result.provider,
          providerMessageId: result.providerMessageId,
          deliveryStatus: 'failed',
          errorCategory: result.errorCategory,
          attemptCount: result.attemptCount,
        })
      }
    }
  }

  const skippedCount = skippedNoConsent + skippedOptOut + skippedUnverified
  const skippedDetails: BulkSmsDispatchSkippedDetail[] = [
    ...(skippedUnverified > 0
      ? [{ reason: 'unverified_or_expired' as const, count: skippedUnverified }]
      : []),
    ...(skippedOptOut > 0 ? [{ reason: 'opted_out' as const, count: skippedOptOut }] : []),
    ...(skippedNoConsent > 0 ? [{ reason: 'no_consent' as const, count: skippedNoConsent }] : []),
    ...(invalidNumberCount > 0
      ? [{ reason: 'invalid_number' as const, count: invalidNumberCount }]
      : []),
    ...(failedCount - invalidNumberCount > 0
      ? [{ reason: 'provider_failed' as const, count: failedCount - invalidNumberCount }]
      : []),
  ]

  // Log one audit entry for the bulk SMS action (no message body or phone numbers).
  const { error: auditError } = await params.supabase.from('admin_audit_log').insert({
    admin_id: params.adminId,
    action: 'send_bulk_sms',
    target_type: 'sms_bulk',
    target_id: batchId,
    old_status: `requested:${uniqueDonorIds.length}`,
    new_status: `sent:${sentCount},failed:${failedCount},skipped:${skippedCount}`,
  })
  if (auditError) {
    console.error('[dispatchAdminDonorSms] Bulk audit log failed:', auditError.message)
  }

  if (sentCount === 0) {
    const detail = lastFailureReason ? ` ${lastFailureReason}` : ''
    return {
      ok: false,
      error: `No messages were sent (unverified/expired: ${skippedUnverified}, opted out: ${skippedOptOut}, unconsented: ${skippedNoConsent}, failed: ${failedCount}).${detail}`,
      sentCount,
      failedCount,
      skippedCount,
      skippedDetails,
    }
  }

  const summaryParts = [`Sent ${sentCount} SMS message(s)`]
  if (skippedUnverified > 0) summaryParts.push(`${skippedUnverified} unverified/expired skipped`)
  if (skippedOptOut > 0) summaryParts.push(`${skippedOptOut} opted out skipped`)
  if (skippedNoConsent > 0) summaryParts.push(`${skippedNoConsent} missing consent skipped`)
  if (failedCount > 0) summaryParts.push(`${failedCount} failed`)

  return {
    ok: true,
    summary: `${summaryParts.join(' · ')}.`,
    sentCount,
    failedCount,
    skippedCount,
    skippedDetails,
  }
}

export async function dispatchRequestStatusSms(params: {
  supabase: SupabaseClient
  adminId: string
  requestId: string
  requesterId: string
  requesterName: string
  patientName: string
  newStatus: string
}): Promise<{ warningMessage: string }> {
  const envStatus = validateSmsProviderEnv()
  if (!envStatus.ok) {
    return {
      warningMessage:
        'Status updated, but SMS provider is not configured on the server.',
    }
  }

  const [recentSmsCount, { data: profile }] = await Promise.all([
    getAdminHourlySentCount(params.supabase, params.adminId),
    params.supabase
      .from('profiles')
      .select('contact_number, consent, sms_opt_out')
      .eq('id', params.requesterId)
      .maybeSingle(),
  ])

  const providerId = envStatus.providerId

  if (recentSmsCount >= SMS_ADMIN_RATE_LIMIT_PER_HOUR) {
    await insertSmsLog(params.supabase, {
      adminId: params.adminId,
      recipientDonorId: params.requesterId,
      smsType: 'request_status',
      status: 'rate_limited',
      provider: providerId,
      errorCategory: 'rate_limited',
    })
    return { warningMessage: 'Status updated, but hourly SMS rate limit was reached.' }
  }

  if (!profile?.consent) {
    await insertSmsLog(params.supabase, {
      adminId: params.adminId,
      recipientDonorId: params.requesterId,
      smsType: 'request_status',
      status: 'skipped_no_consent',
      provider: providerId,
    })
    return { warningMessage: '' }
  }

  if (profile.sms_opt_out) {
    await insertSmsLog(params.supabase, {
      adminId: params.adminId,
      recipientDonorId: params.requesterId,
      smsType: 'request_status',
      status: 'skipped_opt_out',
      provider: providerId,
    })
    return { warningMessage: '' }
  }

  if (!profile.contact_number) {
    return {
      warningMessage:
        'Status updated, but no requester mobile number is saved for SMS notification.',
    }
  }

  const phoneNumber = normalizeSmsPhoneNumber(profile.contact_number)
  if (!phoneNumber) {
    await insertSmsLog(params.supabase, {
      adminId: params.adminId,
      recipientDonorId: params.requesterId,
      smsType: 'request_status',
      status: 'failed',
      provider: providerId,
      deliveryStatus: 'failed',
      errorCategory: 'invalid_number',
    })
    return {
      warningMessage:
        'Status updated, but the result SMS could not be delivered: saved mobile number is invalid.',
    }
  }

  const message = `Hello ${params.requesterName}, your blood request for ${params.patientName} is now ${params.newStatus}. Please contact the BloodLink administrator for details.`
  const smsResult = await sendSmsWithRetry({
    to: phoneNumber,
    body: message,
    idempotencyKey: `req_${params.requestId}_${params.newStatus}`,
  })

  await insertSmsLog(params.supabase, {
    adminId: params.adminId,
    recipientDonorId: params.requesterId,
    smsType: 'request_status',
    status: smsResult.ok ? 'sent' : 'failed',
    provider: smsResult.provider,
    providerMessageId: smsResult.providerMessageId,
    deliveryStatus: smsResult.deliveryStatus,
    errorCategory: smsResult.ok ? null : (smsResult.errorCategory ?? 'unknown'),
    attemptCount: smsResult.attemptCount,
  })

  if (!smsResult.ok) {
    return {
      warningMessage: `Status updated, but result SMS failed: ${smsResult.errorMessage ?? 'provider error'}`,
    }
  }

  return { warningMessage: '' }
}
