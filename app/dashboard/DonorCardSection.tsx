'use client'

import {
  CreditCard,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { deleteDonorCard } from '@/app/auth/actions'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Button, SubmitButton } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { FileDropzone } from '@/components/ui/FileDropzone'
import { ImagePreview } from '@/components/ui/ImagePreview'
import { Input } from '@/components/ui/Input'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { StatusBadge } from '@/components/ui/StatusBadge'
import {
  getEffectiveDonorCardStatus,
  type DonorCardSummary,
} from '@/lib/donor-cards'

type DonorCardSectionProps = {
  card: DonorCardSummary | null
  signedUrl: string | null
  onCardSaved?: (card: DonorCardSummary, signedUrl: string | null) => void
  mode?: 'profile' | 'inline-request'
}

export function DonorCardSection({
  card,
  signedUrl,
  onCardSaved,
  mode = 'profile',
}: DonorCardSectionProps) {
  const router = useRouter()
  const effectiveStatus = getEffectiveDonorCardStatus(card)
  const isInlineRequest = mode === 'inline-request'

  const [replacing, setReplacing] = useState(!card)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [cardNumber, setCardNumber] = useState(card?.card_number ?? '')
  const [issuedDate, setIssuedDate] = useState(card?.issued_date ?? '')
  const [expiresOn, setExpiresOn] = useState(card?.expires_on ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const handleUpload = async (event?: React.FormEvent) => {
    event?.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (!selectedFile) {
      setError('Please select or capture a photo of your donor card first.')
      return
    }

    setSubmitting(true)
    try {
      const body = new FormData()
      body.append('card_image', selectedFile)
      if (cardNumber.trim()) body.append('card_number', cardNumber.trim())
      if (issuedDate.trim()) body.append('issued_date', issuedDate.trim())
      if (expiresOn.trim()) body.append('expires_on', expiresOn.trim())

      const response = await fetch('/dashboard/donor-card', {
        method: 'POST',
        body,
      })

      const json = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; card?: DonorCardSummary; signedUrl?: string | null }
        | null

      if (!response.ok || !json?.ok || !json.card) {
        setError(json?.error ?? 'Could not upload your donor card. Please try again.')
        setSubmitting(false)
        return
      }

      setSelectedFile(null)
      setReplacing(false)
      setSuccessMsg('Donor card saved cleanly and queued for admin review.')
      onCardSaved?.(json.card, json.signedUrl ?? null)
      router.refresh()
    } catch {
      setError('Network error while uploading donor card. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const uploaderBlock = (
    <div className="space-y-4">
      <FileDropzone
        selectedFile={selectedFile}
        onFileChange={setSelectedFile}
        disabled={submitting}
        label={card ? 'New donor card image' : 'Donor card photo'}
      />

      <div className="grid gap-3 md:grid-cols-3">
        <Input
          name="card_number"
          label="Card number (optional)"
          placeholder="e.g. PRC-123456"
          value={cardNumber}
          onChange={(e) => setCardNumber(e.target.value)}
          disabled={submitting}
          maxLength={64}
        />
        <Input
          name="issued_date"
          type="date"
          label="Issue date (optional)"
          value={issuedDate}
          onChange={(e) => setIssuedDate(e.target.value)}
          disabled={submitting}
        />
        <Input
          name="expires_on"
          type="date"
          label="Expiry date (optional)"
          value={expiresOn}
          onChange={(e) => setExpiresOn(e.target.value)}
          disabled={submitting}
        />
      </div>

      {/* Consent Notice (Placeholder copy for DPO/lawyer review) */}
      <div className="rounded-lg border border-border bg-background p-3.5 text-xs text-muted">
        <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>Privacy notice (PLACEHOLDER for DPO/legal review)</span>
        </p>
        <p className="mt-1 leading-relaxed">
          Your donor card is used only to verify you as a donor. It&apos;s stored privately and visible only to you and authorized administrators.
        </p>
      </div>

      {error && <AlertBanner variant="error">{error}</AlertBanner>}
      {successMsg && <AlertBanner variant="success">{successMsg}</AlertBanner>}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type={isInlineRequest ? 'button' : 'submit'}
          onClick={isInlineRequest ? () => void handleUpload() : undefined}
          loading={submitting}
          disabled={submitting || !selectedFile}
          size="md"
        >
          {submitting
            ? 'Uploading card...'
            : isInlineRequest
              ? 'Save donor card & continue request'
              : card
                ? 'Save replacement card'
                : 'Upload donor card'}
        </Button>
        {card && replacing && (
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={submitting}
            onClick={() => {
              setReplacing(false)
              setSelectedFile(null)
              setError(null)
            }}
          >
            Cancel
          </Button>
        )}
      </div>
    </div>
  )

  if (isInlineRequest) {
    return (
      <div className="space-y-4 rounded-lg border border-primary/25 bg-primary/[0.03] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <SectionLabel>One-time donor verification</SectionLabel>
            <h3 className="mt-1 text-base font-bold tracking-tight text-foreground">
              Add your donor card (one time)
            </h3>
            <p className="mt-1 text-xs text-muted">
              Save your donor card to your profile now — your request details below stay untouched, and you will not need to upload again for future requests.
            </p>
          </div>
          <StatusBadge status={effectiveStatus} />
        </div>

        {uploaderBlock}
      </div>
    )
  }

  return (
    <Card id="donor-card" className="animate-fade-up space-y-5 scroll-mt-24" padding="lg">
      <CardHeader>
        <div>
          <SectionLabel tone="secondary">Donor verification</SectionLabel>
          <CardTitle className="mt-1 flex items-center gap-2 text-2xl">
            <CreditCard className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>Donor card</span>
          </CardTitle>
          <p className="mt-1 text-xs text-muted">
            Only you can view and replace your card. Administrators see it only during verification review.
          </p>
        </div>
        <StatusBadge status={effectiveStatus} />
      </CardHeader>

      {effectiveStatus === 'expired' && (
        <AlertBanner variant="error">
          Expired, please upload a new card. Expired cards are treated as unverified for new blood requests.
        </AlertBanner>
      )}

      {effectiveStatus === 'rejected' && (
        <AlertBanner variant="error">
          Your donor card was rejected
          {card?.rejection_reason ? `: ${card.rejection_reason}` : '.'} Please upload a clearer replacement photo.
        </AlertBanner>
      )}

      {card && !replacing && (
        <div className="grid gap-5 md:grid-cols-12">
          <div className="md:col-span-6">
            <ImagePreview
              src={signedUrl}
              alt="Your uploaded donor card"
            />
          </div>

          <div className="flex flex-col justify-between gap-4 md:col-span-6">
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-muted">Card status</dt>
                <dd className="mt-1">
                  <StatusBadge status={effectiveStatus} />
                </dd>
              </div>
              <div>
                <dt className="text-muted">Card number</dt>
                <dd className="mt-1 font-mono font-semibold text-foreground">
                  {card.card_number || 'Not entered'}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Issue date</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {card.issued_date || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Expiry date</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {card.expires_on || '—'}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<RefreshCw />}
                onClick={() => {
                  setReplacing(true)
                  setConfirmDelete(false)
                  setSuccessMsg(null)
                }}
              >
                Replace card
              </Button>

              {!confirmDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<Trash2 />}
                  onClick={() => setConfirmDelete(true)}
                  className="text-critical hover:bg-critical/10"
                >
                  Remove card
                </Button>
              ) : (
                <form action={deleteDonorCard} className="flex flex-wrap items-center gap-2">
                  <SubmitButton variant="critical" size="sm" pendingText="Removing...">
                    Confirm remove
                  </SubmitButton>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {replacing && <form onSubmit={handleUpload}>{uploaderBlock}</form>}
    </Card>
  )
}
