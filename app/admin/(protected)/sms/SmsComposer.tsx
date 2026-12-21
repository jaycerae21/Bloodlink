'use client'

import { CheckCircle2, Search, Send, X } from 'lucide-react'
import { useActionState, useEffect, useMemo, useRef, useState } from 'react'
import { barangays } from '@/app/barangays'
import { sendDonorSms, type BulkSmsActionState } from '@/app/auth/actions'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Loader, LoadingStatus } from '@/components/ui/Loader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import {
  BLOOD_TYPES,
  SMS_MAX_MESSAGE_LENGTH,
  SMS_MAX_RECIPIENTS_PER_SEND,
  SMS_OPT_OUT_FOOTER,
  UNKNOWN_BLOOD_TYPE_LABEL,
  formatBloodTypeLabel,
  isUnknownBloodType,
} from '@/lib/constants'
import { buildDonorSearchPlan, matchesDonorSearch } from '@/lib/donor-search'
import { assessUniSmsMessage, calculateSmsSegments } from '@/lib/sms/segments'

export type SmsIneligibleReason =
  | 'no_consent'
  | 'opted_out'
  | 'not_verified'
  | 'expired'
  | 'no_number'

export type SmsRecipientDonor = {
  id: string
  full_name: string | null
  contact_number: string | null
  barangay: string | null
  blood_type: string | null
  eligible: boolean
  ineligibleReason: SmsIneligibleReason | null
}

const INELIGIBLE_LABELS: Record<SmsIneligibleReason, string> = {
  no_consent: 'No consent',
  opted_out: 'Opted out',
  not_verified: 'Not verified',
  expired: 'Expired',
  no_number: 'No number',
}

const SKIP_DETAIL_LABELS: Record<string, string> = {
  no_consent: 'missing consent',
  opted_out: 'opted out',
  unverified_or_expired: 'unverified/expired',
  invalid_number: 'invalid number',
  provider_failed: 'provider failure',
}

const PAGE_SIZE = 10
const initialActionState: BulkSmsActionState = { ok: false }

export default function SmsComposer({
  donors,
  selectedDonorId: initialDonorId,
  providerLabel = 'Provider dispatch',
}: {
  donors: SmsRecipientDonor[]
  selectedDonorId?: string
  providerLabel?: string
}) {
  const [state, formAction, isPending] = useActionState(
    sendDonorSms,
    initialActionState,
  )

  const initialEligible =
    initialDonorId &&
    donors.some((donor) => donor.id === initialDonorId && donor.eligible)
      ? [initialDonorId]
      : []

  const [selectedIds, setSelectedIds] = useState<string[]>(initialEligible)
  const [selectAllMatching, setSelectAllMatching] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [bloodTypeFilter, setBloodTypeFilter] = useState('all')
  const [barangayFilter, setBarangayFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [filterNotice, setFilterNotice] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [message, setMessage] = useState(
    'Hello, this is the BloodLink admin. We would like to contact you about a blood donation request.',
  )

  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null)
  const formRef = useRef<HTMLFormElement | null>(null)

  const matchingDonors = useMemo(() => {
    const plan = buildDonorSearchPlan(searchQuery)
    return donors.filter((donor) => {
      if (bloodTypeFilter !== 'all') {
        if (bloodTypeFilter === 'Unknown') {
          if (!isUnknownBloodType(donor.blood_type)) return false
        } else if (
          (donor.blood_type ?? '').trim().toUpperCase() !== bloodTypeFilter.toUpperCase()
        ) {
          return false
        }
      }

      if (barangayFilter !== 'all') {
        if (
          (donor.barangay ?? '').trim().toLowerCase() !==
          barangayFilter.trim().toLowerCase()
        ) {
          return false
        }
      }

      return matchesDonorSearch(donor, plan)
    })
  }, [donors, searchQuery, bloodTypeFilter, barangayFilter])

  const eligibleMatching = useMemo(
    () => matchingDonors.filter((d) => d.eligible),
    [matchingDonors],
  )
  const ineligibleMatchingCount = matchingDonors.length - eligibleMatching.length

  const totalPages = Math.max(1, Math.ceil(matchingDonors.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedDonors = useMemo(
    () =>
      matchingDonors.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [matchingDonors, safePage],
  )
  const pageEligibleIds = useMemo(
    () => pagedDonors.filter((d) => d.eligible).map((d) => d.id),
    [pagedDonors],
  )

  const eligibleMatchingIdSet = useMemo(
    () => new Set(eligibleMatching.map((d) => d.id)),
    [eligibleMatching],
  )

  // Effective selected count (cross-page "select all matching" vs explicit row selections)
  const effectiveSelectedCount = selectAllMatching
    ? eligibleMatching.length
    : selectedIds.length

  const exceedsRecipientCap = effectiveSelectedCount > SMS_MAX_RECIPIENTS_PER_SEND

  const allPageSelected =
    pageEligibleIds.length > 0 &&
    pageEligibleIds.every((id) => selectAllMatching || selectedIds.includes(id))
  const somePageSelected =
    pageEligibleIds.some((id) => selectAllMatching || selectedIds.includes(id)) &&
    !allPageSelected

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = somePageSelected
    }
  }, [somePageSelected])

  const reevaluateSelectionForFilters = (
    nextQuery: string,
    nextBloodType: string,
    nextBarangay: string,
  ) => {
    const plan = buildDonorSearchPlan(nextQuery)
    const nextEligibleSet = new Set(
      donors
        .filter((donor) => {
          if (!donor.eligible) return false
          if (nextBloodType !== 'all') {
            if (nextBloodType === 'Unknown') {
              if (!isUnknownBloodType(donor.blood_type)) return false
            } else if (
              (donor.blood_type ?? '').trim().toUpperCase() !==
              nextBloodType.toUpperCase()
            ) {
              return false
            }
          }
          if (nextBarangay !== 'all') {
            if (
              (donor.barangay ?? '').trim().toLowerCase() !==
              nextBarangay.trim().toLowerCase()
            ) {
              return false
            }
          }
          return matchesDonorSearch(donor, plan)
        })
        .map((d) => d.id),
    )

    setPage(1)
    setConfirmOpen(false)

    if (selectAllMatching) {
      setSelectAllMatching(false)
      setSelectedIds([])
      setFilterNotice(
        'Filter changed: cross-page "Select all matching" was cleared so you can confirm the updated list.',
      )
      return
    }

    setSelectedIds((prev) => {
      const kept = prev.filter((id) => nextEligibleSet.has(id))
      const dropped = prev.length - kept.length
      if (dropped > 0) {
        setFilterNotice(
          `Dropped ${dropped} selected donor${dropped === 1 ? '' : 's'} that no longer match the active filters.`,
        )
      } else {
        setFilterNotice(null)
      }
      return kept
    })
  }

  const toggleDonor = (id: string) => {
    if (!eligibleMatchingIdSet.has(id)) return
    setConfirmOpen(false)
    setFilterNotice(null)

    if (selectAllMatching) {
      // Drop out of cross-page mode into explicit selection minus the unchecked ID
      const remaining = eligibleMatching.map((d) => d.id).filter((x) => x !== id)
      setSelectAllMatching(false)
      setSelectedIds(remaining)
      return
    }

    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleToggleSelectAllPage = () => {
    setConfirmOpen(false)
    setFilterNotice(null)
    if (pageEligibleIds.length === 0) return

    if (selectAllMatching) {
      // Unchecking page when in cross-page mode exits cross-page mode and unselects current page
      setSelectAllMatching(false)
      setSelectedIds(
        eligibleMatching
          .map((d) => d.id)
          .filter((id) => !pageEligibleIds.includes(id)),
      )
      return
    }

    if (allPageSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !pageEligibleIds.includes(id)),
      )
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...pageEligibleIds])),
      )
    }
  }

  const handleSelectAllMatching = () => {
    setConfirmOpen(false)
    setFilterNotice(null)
    setSelectAllMatching(true)
    setSelectedIds([])
  }

  const handleClearSelection = () => {
    setConfirmOpen(false)
    setFilterNotice(null)
    setSelectAllMatching(false)
    setSelectedIds([])
  }

  const handleResetFilters = () => {
    setSearchQuery('')
    setBloodTypeFilter('all')
    setBarangayFilter('all')
    reevaluateSelectionForFilters('', 'all', 'all')
  }

  const fullPayload = `${message}${SMS_OPT_OUT_FOOTER}`
  const segmentInfo = calculateSmsSegments(fullPayload)
  const uniSmsAssessment = assessUniSmsMessage(fullPayload)

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    bloodTypeFilter !== 'all' ||
    barangayFilter !== 'all'

  const canAttemptSend =
    effectiveSelectedCount > 0 &&
    !exceedsRecipientCap &&
    message.trim().length > 0 &&
    !isPending

  return (
    <Card className="animate-fade-up" padding="lg">
      <form ref={formRef} action={formAction} className="space-y-5">
        {/* Hidden fields for cross-page "Select all matching" or explicit IDs */}
        <input
          type="hidden"
          name="select_all_matching"
          value={selectAllMatching ? 'true' : 'false'}
        />
        <input type="hidden" name="filter_q" value={searchQuery} />
        <input type="hidden" name="filter_blood_type" value={bloodTypeFilter} />
        <input type="hidden" name="filter_barangay" value={barangayFilter} />
        {!selectAllMatching &&
          selectedIds.map((id) => (
            <input key={id} type="hidden" name="donor_ids" value={id} />
          ))}

        <CardHeader>
          <div>
            <SectionLabel tone="secondary">{providerLabel}</SectionLabel>
            <CardTitle className="mt-1">Compose bulk donor SMS</CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                exceedsRecipientCap
                  ? 'urgent'
                  : effectiveSelectedCount > 0
                    ? 'available'
                    : 'neutral'
              }
            >
              {effectiveSelectedCount} selected of {eligibleMatching.length} matching
            </Badge>
          </div>
        </CardHeader>

        {/* Combinable Search + Blood Type + Barangay Filters */}
        <div className="space-y-3 rounded-lg border border-border bg-background p-3.5">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label
                htmlFor="sms-recipient-search"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-muted"
              >
                Search donors
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="sms-recipient-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value
                    setSearchQuery(val)
                    reevaluateSelectionForFilters(val, bloodTypeFilter, barangayFilter)
                  }}
                  placeholder="Name, initials, or number..."
                  className="min-h-[44px] w-full rounded-lg border border-border-strong bg-surface py-2 pl-9 pr-8 text-base text-foreground placeholder:text-muted-subtle focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 sm:min-h-[38px] sm:text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear donor search"
                    onClick={() => {
                      setSearchQuery('')
                      reevaluateSelectionForFilters('', bloodTypeFilter, barangayFilter)
                    }}
                    className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="sm:col-span-3">
              <Select
                compact
                label="Blood type"
                value={bloodTypeFilter}
                onChange={(e) => {
                  const val = e.target.value
                  setBloodTypeFilter(val)
                  reevaluateSelectionForFilters(searchQuery, val, barangayFilter)
                }}
              >
                <option value="all">All blood types</option>
                {BLOOD_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
                <option value="Unknown">{UNKNOWN_BLOOD_TYPE_LABEL}</option>
              </Select>
            </div>

            <div className="sm:col-span-4">
              <Select
                compact
                label="Barangay"
                value={barangayFilter}
                onChange={(e) => {
                  const val = e.target.value
                  setBarangayFilter(val)
                  reevaluateSelectionForFilters(searchQuery, bloodTypeFilter, val)
                }}
              >
                <option value="all">All 22 barangays</option>
                {barangays.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-foreground">
                {eligibleMatching.length} eligible matching
              </span>
              {ineligibleMatchingCount > 0 && (
                <span className="text-muted">
                  · {ineligibleMatchingCount} ineligible excluded
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[36px] rounded-md px-2 text-xs font-medium text-secondary hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              )}
              {effectiveSelectedCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="min-h-[36px] rounded-md px-2 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Clear selection
                </button>
              )}
            </div>
          </div>
        </div>

        <div aria-live="polite" className="space-y-2">
          {filterNotice && (
            <AlertBanner variant="info">{filterNotice}</AlertBanner>
          )}
          {exceedsRecipientCap && (
            <AlertBanner variant="error">
              You can message at most {SMS_MAX_RECIPIENTS_PER_SEND} donors per send. Currently{' '}
              {effectiveSelectedCount} selected — refine your filters or deselect{' '}
              {effectiveSelectedCount - SMS_MAX_RECIPIENTS_PER_SEND} donor
              {effectiveSelectedCount - SMS_MAX_RECIPIENTS_PER_SEND === 1 ? '' : 's'}.
            </AlertBanner>
          )}
        </div>

        {/* Recipient List with Header Select All + Cross-page Select All Matching */}
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3.5 py-2.5 text-xs">
            <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 font-semibold text-foreground">
              <input
                ref={selectAllCheckboxRef}
                type="checkbox"
                checked={allPageSelected}
                disabled={pageEligibleIds.length === 0}
                onChange={handleToggleSelectAllPage}
                aria-label="Select all eligible donors on this page"
                className="h-4 w-4 shrink-0 rounded accent-primary"
              />
              <span>
                Select all{totalPages > 1 ? ' on page' : ''} ({pageEligibleIds.length} eligible)
              </span>
            </label>

            {totalPages > 1 && eligibleMatching.length > pageEligibleIds.length && (
              <div className="flex items-center gap-2">
                {selectAllMatching ? (
                  <Badge variant="available">
                    All {eligibleMatching.length} matching selected
                  </Badge>
                ) : (
                  <button
                    type="button"
                    onClick={handleSelectAllMatching}
                    className="min-h-[36px] rounded-md px-2 font-semibold text-secondary hover:underline cursor-pointer"
                  >
                    Select all {eligibleMatching.length} matching donors
                  </button>
                )}
              </div>
            )}
          </div>

          {pagedDonors.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted">
              No donors match the active filters.
            </p>
          ) : (
            <div className="max-h-72 divide-y divide-border overflow-y-auto p-2 space-y-1">
              {pagedDonors.map((donor) => {
                const checked =
                  donor.eligible &&
                  (selectAllMatching || selectedIds.includes(donor.id))
                const reasonLabel = donor.ineligibleReason
                  ? INELIGIBLE_LABELS[donor.ineligibleReason]
                  : null

                return (
                  <label
                    key={donor.id}
                    aria-disabled={!donor.eligible || undefined}
                    className={`flex min-h-[44px] flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${
                      !donor.eligible
                        ? 'cursor-not-allowed border-transparent bg-surface-muted/60 opacity-65'
                        : checked
                          ? 'cursor-pointer border-primary bg-primary/[0.04]'
                          : 'cursor-pointer border-transparent hover:bg-surface'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!donor.eligible}
                        onChange={() => toggleDonor(donor.id)}
                        className="h-4 w-4 shrink-0 rounded accent-primary disabled:cursor-not-allowed"
                      />
                      <span className="truncate font-medium text-foreground">
                        {donor.full_name ?? 'Donor'}
                      </span>
                      {donor.blood_type && (
                        <Badge variant="rejected" className="shrink-0">
                          {formatBloodTypeLabel(donor.blood_type)}
                        </Badge>
                      )}
                      {donor.barangay && (
                        <span className="hidden truncate text-xs text-muted sm:inline">
                          · {donor.barangay}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-2">
                      {reasonLabel && (
                        <Badge variant="neutral">{reasonLabel}</Badge>
                      )}
                      <span className="font-mono text-xs text-muted">
                        {donor.contact_number ?? 'No number'}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-3.5 py-2 text-xs text-muted">
              <span>
                Page {safePage} of {totalPages} ({matchingDonors.length} total matching)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Result Summary Card */}
        {(state.summary || state.error) && (
          <div aria-live="polite">
            {state.error ? (
              <AlertBanner variant="error">{state.error}</AlertBanner>
            ) : (
              <div className="rounded-lg border border-success-border bg-success/15 p-4 text-xs text-success-ink">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{state.summary}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 font-mono">
                  <span>Sent: {state.sentCount ?? 0}</span>
                  <span>Failed: {state.failedCount ?? 0}</span>
                  <span>Skipped: {state.skippedCount ?? 0}</span>
                </div>
                {state.skippedDetails && state.skippedDetails.length > 0 && (
                  <p className="mt-1.5 text-[11px]">
                    Breakdown:{' '}
                    {state.skippedDetails
                      .map((d) => `${d.count} ${SKIP_DETAIL_LABELS[d.reason] ?? d.reason}`)
                      .join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Sticky on narrow screens: message composer + confirmation + send */}
        <div className="sticky bottom-0 z-20 -mx-2 space-y-4 rounded-lg border border-border bg-surface/95 p-3 shadow-md backdrop-blur-xs sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
          <div>
            <Textarea
              name="message"
              label="Message"
              value={message}
              onChange={(event) => {
                setMessage(event.target.value)
                setConfirmOpen(false)
              }}
              required
              rows={4}
              maxLength={SMS_MAX_MESSAGE_LENGTH}
            />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>Appended automatically:{SMS_OPT_OUT_FOOTER}</span>
              <span className="font-mono">
                {message.length}/{SMS_MAX_MESSAGE_LENGTH} · {segmentInfo.encoding.toUpperCase()} ({segmentInfo.segments}{' '}
                {segmentInfo.segments === 1 ? 'segment' : 'segments'})
              </span>
            </div>
            {(uniSmsAssessment.hasRestrictedSymbols ||
              uniSmsAssessment.hasUnsupportedNonGsm ||
              uniSmsAssessment.exceedsMaxChars) && (
              <p className="mt-1.5 text-xs text-pending-ink">
                {uniSmsAssessment.hasUnsupportedNonGsm
                  ? 'UniSMS does not support emojis or non-GSM characters (they may be stripped/converted) and caps restricted messages at 335 total chars. '
                  : uniSmsAssessment.hasRestrictedSymbols
                    ? 'Special symbols (^ { } [ ] ~ \\ |) reduce UniSMS segment capacity to 70/67 chars (max 335 total chars). '
                    : ''}
                {uniSmsAssessment.exceedsMaxChars
                  ? `Full message with footer is ${uniSmsAssessment.charCount} chars (exceeds UniSMS ${uniSmsAssessment.maxChars}-char limit).`
                  : ''}
              </p>
            )}
          </div>

          {confirmOpen && canAttemptSend ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/[0.04] p-3">
              <p className="text-sm font-semibold text-foreground">
                Send to {effectiveSelectedCount} donor
                {effectiveSelectedCount === 1 ? '' : 's'}?
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={isPending}
                  disabled={isPending}
                >
                  {isPending ? 'Sending SMS...' : 'Confirm & send'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setConfirmOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <p className="text-xs text-muted">
                Philippine numbers starting with 09 are formatted to +63 automatically.
              </p>
              <Button
                type="button"
                disabled={!canAttemptSend}
                loading={isPending}
                onClick={() => setConfirmOpen(true)}
                leftIcon={isPending ? <Loader size="xs" /> : <Send className="h-4 w-4" />}
              >
                {isPending
                  ? 'Sending SMS...'
                  : `Send SMS (${effectiveSelectedCount})`}
              </Button>
            </div>
          )}

          <LoadingStatus active={isPending} message="Sending SMS to selected donors" />
        </div>
      </form>
    </Card>
  )
}
