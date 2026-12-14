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
  getDonorVerification,
  type DonorCardSummary,
} from '@/lib/donor-cards'

type DonorCardSectionProps = {
  card: DonorCardSummary | null
  signedUrl: string | null
  profileVerificationStatus?: string | null
  profileGraceUntil?: string | null
  onCardSaved?: (card: DonorCardSummary, signedUrl: string | null) => void
  mode?: 'profile' | 'onboarding'
}

export function DonorCardSection({
  card,
  signedUrl,
  profileVerificationStatus,
  profileGraceUntil,
  onCardSaved,
  mode = 'profile',
}: DonorCardSectionProps) {
  const router = useRouter()
  const isOnboarding = mode === 'onboarding'
  const verification = getDonorVerification(
    {
      verification_status: profileVerificationStatus,
      verification_grace_until: profileGraceUntil,
    },
    card,
  )

  const [replacing, setReplacing] = useState(!card || isOnboarding)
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
      onCardSaved?.(json.card, json.signedUrl ?? null)

      if (isOnboarding) {
        router.push('/dashboard?card=uploaded')
        router.refresh()
        return
      }

      setReplacing(false)
      setSuccessMsg('Donor card saved cleanly and queued for administrator verification.')
      router.refresh()
    } catch {
      setError('Network error while uploading donor card. Please try again.')
    } finally {
      if (!isOnboarding) {
        setSubmitting(false)
      }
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

      {/* Consent Notice (PLACEHOLDER wording for DPO/lawyer review) */}
      <div className="rounded-lg border border-border bg-background p-3.5 text-xs text-muted">
        <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>Privacy notice (PLACEHOLDER for DPO/legal review)</span>
        </p>
        <p className="mt-1 leading-relaxed">
          Your donor card is used only to verify you as a donor. It&apos;s stored privately and visible only to you and authorized administrators.
        </p>
      </div>

      {error && (
        <AlertBanner variant="error">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            {selectedFile && (
              <Button
                type="submit"
                variant="outline"
                size="sm"
                loading={submitting}
                disabled={submitting}
              >
                Try again
              </Button>
            )}
          </div>
        </AlertBanner>
      )}
      {successMsg && <AlertBanner variant="success">{successMsg}</AlertBanner>}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          loading={submitting}
          disabled={submitting || !selectedFile}
          size={isOnboarding ? 'lg' : 'md'}
          className={isOnboarding ? 'w-full' : undefined}
        >
          {submitting
            ? 'Uploading donor card...'
            : isOnboarding
              ? 'Submit card & continue to dashboard'
              : card
                ? 'Save replacement card'
                : 'Upload donor card'}
        </Button>
        {!isOnboarding && card && replacing && (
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

  if (isOnboarding) {
    return (
      <form onSubmit={handleUpload} className="space-y-5">
        {uploaderBlock}
      </form>
    )
  }

  return (
    <Card id="donor-verification" className="animate-fade-up space-y-5 scroll-mt-24" padding="lg">
      <CardHeader>
        <div>
          <SectionLabel tone="secondary">Donor verification</SectionLabel>
          <CardTitle className="mt-1 flex items-center gap-2 text-2xl">
            <CreditCard className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>Verification &amp; donor card</span>
          </CardTitle>
          <p className="mt-1 text-xs text-muted">
            Only you can view, replace, or remove your card. Administrators inspect it solely during verification review.
          </p>
        </div>
        <StatusBadge status={verification.status} />
      </CardHeader>

      {verification.status === 'pending' && (
        <AlertBanner variant="info">
          Verification pending: an administrator is reviewing your donor card. You will gain full request access as soon as it is approved.
        </AlertBanner>
      )}

      {verification.status === 'expired' && (
        <AlertBanner variant="error">
          Your donor card expired, please upload a new one. Blood request access is paused until your new card is reviewed.
        </AlertBanner>
      )}

      {verification.status === 'expiring_soon' && (
        <AlertBanner variant="info">
          Your donor verification expires in {verification.daysRemaining} day
          {verification.daysRemaining === 1 ? '' : 's'} ({verification.effectiveExpiryYmd}). Renew now to keep uninterrupted request access.
        </AlertBanner>
      )}

      {verification.isGraceActive && !card && (
        <AlertBanner variant="info">
          Existing donor grace period active until{' '}
          <span className="font-mono font-semibold">
            {verification.effectiveExpiryYmd}
          </span>
          . Upload a photo of your donor card before this deadline to remain verified.
        </AlertBanner>
      )}

      {verification.status === 'rejected' && (
        <AlertBanner variant="error">
          Your donor card was rejected
          {verification.rejectionReason ? `: ${verification.rejectionReason}` : '.'}{' '}
          Please upload a clearer replacement photo.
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
                <dt className="text-muted">Verification</dt>
                <dd className="mt-1">
                  <StatusBadge status={verification.status} />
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
                <dt className="text-muted">
                  {card.expires_on ? 'Card expires' : 'Re-verify by'}
                </dt>
                <dd className="mt-1 font-mono text-foreground">
                  {verification.effectiveExpiryYmd || '—'}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant={
                  verification.status === 'expiring_soon' ||
                  verification.status === 'expired' ||
                  verification.status === 'rejected'
                    ? 'primary'
                    : 'outline'
                }
                size="sm"
                leftIcon={<RefreshCw />}
                onClick={() => {
                  setReplacing(true)
                  setConfirmDelete(false)
                  setSuccessMsg(null)
                }}
              >
                {verification.status === 'expiring_soon'
                  ? 'Renew now'
                  : verification.status === 'rejected' || verification.status === 'expired'
                    ? 'Upload a new card'
                    : 'Replace card'}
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
                <div className="w-full rounded-lg border border-critical/25 bg-critical/[0.04] p-3 text-xs">
                  <p className="font-medium text-foreground">
                    Remove your donor card? This deletes the file and returns your account to unverified/limited access until you upload a new card.
                  </p>
                  <form action={deleteDonorCard} className="mt-2.5 flex flex-wrap items-center gap-2">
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
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {replacing && <form onSubmit={handleUpload}>{uploaderBlock}</form>}
    </Card>
  )
}
