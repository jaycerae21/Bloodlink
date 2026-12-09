'use client'

import { CreditCard, X } from 'lucide-react'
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
import { DONOR_CARD_REJECTION_PRESETS } from '@/lib/constants'
import type { DonorCardSummary, EffectiveDonorCardStatus } from '@/lib/donor-cards'

type ReviewPayload = {
  donor: {
    id: string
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
  effectiveStatus: EffectiveDonorCardStatus
  signedUrl: string | null
  error?: string
}

export function DonorCardReviewDrawer({
  donorId,
  onClose,
}: {
  donorId: string
  onClose: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<ReviewPayload | null>(null)
  const [reason, setReason] = useState('')
  const [rejectMode, setRejectMode] = useState(false)

  useEffect(() => {
    let active = true

    async function loadPreview() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(
          `/admin/donors/card-preview?donorId=${encodeURIComponent(donorId)}`,
          { cache: 'no-store' },
        )
        const payload = (await res.json().catch(() => null)) as ReviewPayload | null
        if (!active) return
        if (!res.ok || !payload) {
          setError(payload?.error ?? 'Could not load donor card preview.')
          setLoading(false)
          return
        }
        setData(payload)
        setReason(payload.card?.rejection_reason ?? '')
      } catch {
        if (active) setError('Network error while loading donor card.')
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadPreview()
    return () => {
      active = false
    }
  }, [donorId])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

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
        aria-label="Donor card verification review"
        className="relative z-10 flex h-[100dvh] w-full max-w-lg flex-col border-l border-border bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <SectionLabel>Donor card verification</SectionLabel>
            <h2 className="mt-1 flex items-center gap-2 truncate text-lg font-bold tracking-tight text-foreground">
              <CreditCard className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="truncate">
                {data?.donor?.full_name ?? 'Review donor card'}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card review panel"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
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
                  <Badge variant="rejected">
                    {data.donor.blood_type ?? 'Unknown'}
                  </Badge>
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
                  This donor has not uploaded a donor card yet.
                </AlertBanner>
              ) : (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <SectionLabel tone="secondary">Uploaded card</SectionLabel>
                      <StatusBadge status={data.effectiveStatus} />
                    </div>

                    <ImagePreview
                      src={data.signedUrl}
                      alt={`Donor card uploaded by ${data.donor.full_name ?? 'donor'}`}
                    />

                    <dl className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-background p-3 text-xs">
                      <div>
                        <dt className="text-muted">Card number</dt>
                        <dd className="mt-0.5 font-mono font-semibold text-foreground">
                          {data.card.card_number || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Issued</dt>
                        <dd className="mt-0.5 font-mono text-foreground">
                          {data.card.issued_date || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Expires</dt>
                        <dd className="mt-0.5 font-mono text-foreground">
                          {data.card.expires_on || '—'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Approve Form */}
                  <div className="space-y-4 border-t border-border pt-4">
                    <form action={reviewDonorCard}>
                      <input type="hidden" name="donor_id" value={data.donor.id} />
                      <input type="hidden" name="card_id" value={data.card.id} />
                      <input type="hidden" name="decision" value="approved" />
                      <SubmitButton
                        className="w-full"
                        size="md"
                        pendingText="Approving card..."
                      >
                        Approve donor card
                      </SubmitButton>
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
