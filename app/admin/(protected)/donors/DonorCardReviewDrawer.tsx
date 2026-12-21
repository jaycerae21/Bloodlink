'use client'

import { ArrowRight, CreditCard, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { reviewDonorCard } from '@/app/auth/actions'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { Button, SubmitButton } from '@/components/ui/Button'
import { ImagePreview } from '@/components/ui/ImagePreview'
import { Input } from '@/components/ui/Input'
import { Loader } from '@/components/ui/Loader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useToast } from '@/components/ui/Toast'
import { DONOR_CARD_REJECTION_PRESETS, formatBloodTypeLabel } from '@/lib/constants'
import { formatManilaDate } from '@/lib/date'
import type {
  DonorCardSummary,
  DonorVerificationResult,
} from '@/lib/donor-cards'

type ReviewPayload = {
  donor: {
    id: string
    role?: 'donor' | 'non_donor' | string | null
    full_name: string | null
    email: string | null
    contact_number: string | null
    barangay: string | null
    blood_type: string | null
    availability: string | null
    verification_status: string | null
    donor_status: string | null
  }
  card: DonorCardSummary | null
  verification: DonorVerificationResult
  signedUrl: string | null
  nextPendingDonorId: string | null
  pendingQueueCount: number
  error?: string
}

export function DonorCardReviewDrawer({
  donorId,
  onClose,
}: {
  donorId: string
  onClose: () => void
}) {
  const { showToast } = useToast()
  const [prevPropDonorId, setPrevPropDonorId] = useState(donorId)
  const [activeDonorId, setActiveDonorId] = useState(donorId)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<ReviewPayload | null>(null)
  const [cardNumber, setCardNumber] = useState('')
  const [expiresOn, setExpiresOn] = useState('')
  const [reason, setReason] = useState('')
  const [rejectMode, setRejectMode] = useState(false)

  if (donorId !== prevPropDonorId) {
    setPrevPropDonorId(donorId)
    setActiveDonorId(donorId)
  }

  useEffect(() => {
    let active = true

    async function loadPreview() {
      setLoading(true)
      setError(null)
      setRejectMode(false)
      try {
        const res = await fetch(
          `/admin/donors/card-preview?donorId=${encodeURIComponent(activeDonorId)}`,
          { cache: 'no-store' },
        )
        const payload = (await res.json().catch(() => null)) as ReviewPayload | null
        if (!active) return
        if (!res.ok || !payload) {
          const msg = payload?.error ?? 'Could not load donor card preview.'
          setError(msg)
          showToast({
            id: `card-preview-err:${activeDonorId}`,
            variant: 'error',
            title: 'Preview failed',
            message: msg,
          })
          setLoading(false)
          return
        }
        setData(payload)
        setCardNumber(payload.card?.card_number ?? '')
        setExpiresOn(payload.card?.expires_on ?? '')
        setReason(payload.card?.rejection_reason ?? '')
      } catch {
        if (active) {
          const msg = 'Network error while loading donor card.'
          setError(msg)
          showToast({
            id: `card-preview-err:${activeDonorId}`,
            variant: 'error',
            title: 'Network error',
            message: msg,
          })
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadPreview()
    return () => {
      active = false
    }
  }, [activeDonorId, showToast])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const isValidId =
    data?.donor?.role === 'non_donor' ||
    data?.card?.document_type === 'valid_id'

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-foreground/40 backdrop-blur-[1px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={isValidId ? 'Valid ID verification review' : 'Donor card verification review'}
        className="relative z-10 flex h-[100dvh] w-full max-w-lg flex-col border-l border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <SectionLabel>
              {isValidId ? 'Valid ID verification review' : 'Donor verification review'}
            </SectionLabel>
            <h2 className="mt-1 flex items-center gap-2 truncate text-lg font-bold tracking-tight text-foreground">
              <CreditCard className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">
                {data?.donor?.full_name ?? (isValidId ? 'Review valid ID' : 'Review donor card')}
              </span>
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {data?.nextPendingDonorId && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                rightIcon={<ArrowRight />}
                onClick={() => setActiveDonorId(data.nextPendingDonorId!)}
              >
                Next pending
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close card review panel"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-xs text-muted">
              <Loader size="md" />
              <span>Loading private donor card image...</span>
            </div>
          ) : error ? (
            <AlertBanner variant="error">{error}</AlertBanner>
          ) : data ? (
            <>
              {/* Donor details comparison */}
              <div className="rounded-lg border border-border bg-background p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">
                      {data.donor.full_name ?? 'Unknown donor'}
                    </p>
                    <p className="text-xs text-muted">{data.donor.email ?? ''}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isValidId ? (
                      <Badge variant="neutral">Non-donor</Badge>
                    ) : (
                      <Badge variant="rejected">
                        {formatBloodTypeLabel(data.donor.blood_type)}
                      </Badge>
                    )}
                    <StatusBadge status={data.verification.status} />
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs">
                  <div>
                    <dt className="text-muted">Barangay</dt>
                    <dd className="font-medium text-foreground">
                      {data.donor.barangay ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Contact</dt>
                    <dd className="font-mono text-foreground">
                      {data.donor.contact_number ?? '—'}
                    </dd>
                  </div>
                </dl>
              </div>

              {!data.card ? (
                <AlertBanner variant="info">
                  {data.verification.isGraceActive
                    ? `This existing donor is approved under the grace window until ${data.verification.effectiveExpiryYmd}, and has not uploaded a donor card yet.`
                    : isValidId
                      ? 'This user has not uploaded a valid ID yet.'
                      : 'This donor has not uploaded a donor card yet.'}
                </AlertBanner>
              ) : (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <SectionLabel tone="secondary">
                        {isValidId ? 'Uploaded valid ID' : 'Uploaded card'}
                      </SectionLabel>
                      <StatusBadge status={data.verification.status} />
                    </div>

                    <ImagePreview
                      src={data.signedUrl}
                      alt={
                        isValidId
                          ? `Valid ID uploaded by ${data.donor.full_name ?? 'user'}`
                          : `Donor card uploaded by ${data.donor.full_name ?? 'donor'}`
                      }
                    />

                    <dl className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-background p-3 text-xs">
                      <div>
                        <dt className="text-muted">Uploaded</dt>
                        <dd className="mt-0.5 font-mono text-foreground">
                          {formatManilaDate(data.card.created_at)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Issued</dt>
                        <dd className="mt-0.5 font-mono text-foreground">
                          {data.card.issued_date || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Valid until</dt>
                        <dd className="mt-0.5 font-mono text-foreground">
                          {data.verification.effectiveExpiryYmd || '12 mo on approval'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Confirm optional card metadata + Approve */}
                  <div className="space-y-4 border-t border-border pt-4">
                    <form action={reviewDonorCard} className="space-y-4">
                      <input type="hidden" name="donor_id" value={data.donor.id} />
                      <input type="hidden" name="card_id" value={data.card.id} />
                      <input type="hidden" name="decision" value="approved" />

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Input
                          name="card_number"
                          label={isValidId ? 'Confirmed ID number (optional)' : 'Confirmed card number (optional)'}
                          placeholder={isValidId ? 'e.g. ID number on card' : 'e.g. PRC-123456'}
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          maxLength={64}
                        />
                        <Input
                          name="expires_on"
                          type="date"
                          label="Confirmed expiry (optional)"
                          value={expiresOn}
                          onChange={(e) => setExpiresOn(e.target.value)}
                          hint="Blank grants 12 months from approval."
                        />
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <SubmitButton
                          className="flex-1"
                          size="md"
                          pendingText="Approving..."
                        >
                          Approve verification
                        </SubmitButton>
                        {data.nextPendingDonorId && (
                          <SubmitButton
                            variant="secondary"
                            size="md"
                            name="next_pending_donor_id"
                            value={data.nextPendingDonorId}
                            pendingText="Saving..."
                          >
                            Approve &amp; next
                          </SubmitButton>
                        )}
                      </div>
                    </form>

                    {!rejectMode ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        className="w-full border-critical/40 text-critical hover:border-critical hover:bg-critical/5"
                        onClick={() => setRejectMode(true)}
                      >
                        Reject with reason...
                      </Button>
                    ) : (
                      <form
                        action={reviewDonorCard}
                        className="space-y-3 rounded-lg border border-primary/25 bg-primary/[0.03] p-4"
                      >
                        <input type="hidden" name="donor_id" value={data.donor.id} />
                        <input type="hidden" name="card_id" value={data.card.id} />
                        <input type="hidden" name="decision" value="rejected" />
                        <input type="hidden" name="card_number" value={cardNumber} />
                        <input type="hidden" name="expires_on" value={expiresOn} />

                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                          Select or enter rejection reason
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {DONOR_CARD_REJECTION_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setReason(preset)}
                              className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-foreground hover:border-primary hover:text-primary cursor-pointer"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>

                        <Input
                          name="rejection_reason"
                          label="Rejection reason"
                          placeholder="Explain why the photo needs replacement"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          required
                          minLength={3}
                          maxLength={300}
                        />

                        <div className="flex flex-wrap gap-2">
                          <SubmitButton
                            variant="critical"
                            size="sm"
                            className="flex-1"
                            pendingText="Rejecting..."
                          >
                            Confirm reject
                          </SubmitButton>
                          {data.nextPendingDonorId && (
                            <SubmitButton
                              variant="outline"
                              size="sm"
                              name="next_pending_donor_id"
                              value={data.nextPendingDonorId}
                              pendingText="Rejecting..."
                            >
                              Reject &amp; next
                            </SubmitButton>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRejectMode(false)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                </>
              )}
            </>
          ) : null}
        </div>
      </aside>
    </div>
  )
}
