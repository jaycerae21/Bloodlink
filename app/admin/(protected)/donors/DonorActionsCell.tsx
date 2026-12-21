'use client'

import { CreditCard, Eye, MessageSquare, SlidersHorizontal, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { DonorCardReviewDrawer } from '@/app/admin/(protected)/donors/DonorCardReviewDrawer'
import { updateDonorStatus } from '@/app/auth/actions'
import { Button, SubmitButton } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/button-styles'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import type { DonorVerificationStatus } from '@/lib/donor-cards'

type DonorActionsCellProps = {
  donorId: string
  donorName: string
  accountRole?: 'donor' | 'non_donor'
  verificationStatus: DonorVerificationStatus
  donorStatus: string
  hasActiveCard: boolean
  hasContact: boolean
  smsOptOut: boolean
  variant?: 'table' | 'card'
}

type PopoverCoords = {
  top: number
  right: number
}

export function DonorActionsCell({
  donorId,
  donorName,
  accountRole = 'donor',
  verificationStatus,
  donorStatus,
  hasActiveCard,
  hasContact,
  smsOptOut,
  variant = 'table',
}: DonorActionsCellProps) {
  const isNonDonor = accountRole === 'non_donor'
  const [manageOpen, setManageOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [popoverCoords, setPopoverCoords] = useState<PopoverCoords | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popoverRef = useRef<HTMLDivElement | null>(null)

  const toggleManage = () => {
    if (manageOpen) {
      setManageOpen(false)
      return
    }
    if (variant === 'table' && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      const estimatedHeight = 250
      const opensUp =
        window.innerHeight - rect.bottom < estimatedHeight &&
        rect.top > estimatedHeight
      const top = opensUp
        ? Math.max(12, rect.top - estimatedHeight)
        : Math.min(window.innerHeight - estimatedHeight - 12, rect.bottom + 6)
      const right = Math.max(12, window.innerWidth - rect.right)
      setPopoverCoords({ top, right })
    }
    setManageOpen(true)
  }

  useEffect(() => {
    if (!manageOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setManageOpen(false)
        triggerRef.current?.focus()
      }
    }

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        containerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return
      }
      setManageOpen(false)
    }

    const onScrollOrResize = () => {
      if (variant === 'table') {
        setManageOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onMouseDown)
    if (variant === 'table') {
      window.addEventListener('scroll', onScrollOrResize, true)
      window.addEventListener('resize', onScrollOrResize)
    }

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onMouseDown)
      if (variant === 'table') {
        window.removeEventListener('scroll', onScrollOrResize, true)
        window.removeEventListener('resize', onScrollOrResize)
      }
    }
  }, [manageOpen, variant])

  const popoverBody = (
    <>
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2">
        <div className="min-w-0 text-left">
          <SectionLabel>Update status</SectionLabel>
          <p className="truncate text-xs font-semibold text-foreground">
            {donorName}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setManageOpen(false)
            triggerRef.current?.focus()
          }}
          aria-label="Close status manager"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form action={updateDonorStatus} className="space-y-3 text-left">
        <input type="hidden" name="donor_id" value={donorId} />
        <Select
          compact
          label="Donor status"
          defaultValue={donorStatus}
          name="donor_status"
          aria-label={`Status for ${donorName}`}
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="unavailable">Unavailable</option>
          <option value="deferred">Deferred</option>
        </Select>
        <p className="text-[11px] leading-snug text-muted">
          To approve or reject verification, review the donor&apos;s uploaded card.
        </p>
        <SubmitButton size="sm" className="w-full" pendingText="Saving...">
          Save donor status
        </SubmitButton>
      </form>
    </>
  )

  return (
    <div ref={containerRef} className="relative">
      <div className="flex flex-wrap items-center gap-2">
        {!isNonDonor && (
          <Button
            ref={triggerRef}
            type="button"
            variant={manageOpen ? 'primary' : 'outline'}
            size="sm"
            leftIcon={<SlidersHorizontal />}
            aria-expanded={manageOpen}
            aria-haspopup="dialog"
            onClick={toggleManage}
            className={variant === 'card' ? 'flex-1' : undefined}
          >
            Manage
          </Button>
        )}

        <Button
          type="button"
          variant={verificationStatus === 'pending' ? 'primary' : 'outline'}
          size="sm"
          leftIcon={<CreditCard />}
          onClick={() => setReviewOpen(true)}
          aria-label={`Review ${isNonDonor ? 'valid ID' : 'verification card'} for ${donorName}`}
          title={
            hasActiveCard
              ? `Review ${isNonDonor ? 'valid ID' : 'donor card'} for ${donorName}`
              : `No ${isNonDonor ? 'valid ID' : 'donor card'} uploaded yet`
          }
          className={variant === 'card' ? 'flex-1' : undefined}
        >
          {verificationStatus === 'pending'
            ? isNonDonor
              ? 'Review ID'
              : 'Review card'
            : isNonDonor
              ? 'Valid ID'
              : 'Card'}
        </Button>

        <Link
          href={`/admin/donors/${encodeURIComponent(donorId)}`}
          className={buttonStyles({
            variant: 'outline',
            size: 'sm',
            className: variant === 'card' ? 'flex-1' : undefined,
          })}
          aria-label={`View profile details for ${donorName}`}
          title={`View details for ${donorName}`}
        >
          <Eye aria-hidden="true" />
          <span>View</span>
        </Link>

        {!isNonDonor &&
          (hasContact && !smsOptOut ? (
            <Link
              href={`/admin/sms?donor=${encodeURIComponent(donorId)}`}
              className={buttonStyles({
                variant: 'secondary',
                size: 'sm',
                className: 'px-2.5',
              })}
              aria-label={`Send SMS to ${donorName}`}
              title={`Send SMS to ${donorName}`}
            >
              <MessageSquare aria-hidden="true" />
              <span className="sr-only">Send SMS</span>
            </Link>
          ) : (
            <span
              title={smsOptOut ? 'Donor opted out of SMS' : 'No contact number saved'}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center rounded-lg border border-border bg-surface-muted px-2.5 text-[11px] font-medium text-muted"
            >
              {smsOptOut ? 'Opted out' : 'No SMS'}
            </span>
          ))}
      </div>

      {manageOpen && variant === 'table' && popoverCoords && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={`Manage status for ${donorName}`}
          style={{ top: popoverCoords.top, right: popoverCoords.right }}
          className="fixed z-30 w-64 rounded-lg border border-border bg-surface p-4 shadow-lg"
        >
          {popoverBody}
        </div>
      )}

      {manageOpen && variant === 'card' && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={`Manage status for ${donorName}`}
          className="mt-3 w-full rounded-lg border border-border bg-background p-4"
        >
          {popoverBody}
        </div>
      )}

      {reviewOpen && (
        <DonorCardReviewDrawer
          donorId={donorId}
          onClose={() => setReviewOpen(false)}
        />
      )}
    </div>
  )
}
