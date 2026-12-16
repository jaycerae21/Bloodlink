'use client'

import { Send } from 'lucide-react'
import { useState } from 'react'
import { sendDonorSms } from '@/app/auth/actions'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Textarea } from '@/components/ui/Textarea'
import {
  SMS_MAX_MESSAGE_LENGTH,
  SMS_MAX_RECIPIENTS_PER_SEND,
  SMS_OPT_OUT_FOOTER,
  formatBloodTypeLabel,
} from '@/lib/constants'
import { assessUniSmsMessage, calculateSmsSegments } from '@/lib/sms/segments'

type Donor = {
  id: string
  full_name: string | null
  contact_number: string
  barangay?: string | null
  blood_type?: string | null
}

export default function SmsComposer({
  donors,
  selectedDonorId: initialDonorId,
  providerLabel = 'Provider dispatch',
}: {
  donors: Donor[]
  selectedDonorId?: string
  providerLabel?: string
}) {
  const initialSelected =
    initialDonorId && donors.some((donor) => donor.id === initialDonorId)
      ? [initialDonorId]
      : donors[0]?.id
        ? [donors[0].id]
        : []

  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelected)
  const [message, setMessage] = useState(
    'Hello, this is the BloodLink admin. We would like to contact you about a blood donation request.',
  )
  const fullPayload = `${message}${SMS_OPT_OUT_FOOTER}`
  const segmentInfo = calculateSmsSegments(fullPayload)
  const uniSmsAssessment = assessUniSmsMessage(fullPayload)

  const toggleDonor = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id)
      }
      if (prev.length >= SMS_MAX_RECIPIENTS_PER_SEND) {
        return prev
      }
      return [...prev, id]
    })
  }

  return (
    <Card className="animate-fade-up" padding="lg">
      <form action={sendDonorSms} className="space-y-5">
        <CardHeader>
          <div>
            <SectionLabel tone="secondary">{providerLabel}</SectionLabel>
            <CardTitle className="mt-1">Compose donor message</CardTitle>
          </div>
          <Badge variant={selectedIds.length >= SMS_MAX_RECIPIENTS_PER_SEND ? 'urgent' : 'neutral'}>
            {selectedIds.length}/{SMS_MAX_RECIPIENTS_PER_SEND} selected
          </Badge>
        </CardHeader>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Select recipients (max {SMS_MAX_RECIPIENTS_PER_SEND})
          </p>
          <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-background p-2.5">
            {donors.map((donor) => {
              const checked = selectedIds.includes(donor.id)
              const disabled =
                !checked && selectedIds.length >= SMS_MAX_RECIPIENTS_PER_SEND
              return (
                <label
                  key={donor.id}
                  className={`flex min-h-[44px] cursor-pointer flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm transition-colors ${
                    checked
                      ? 'border-primary bg-primary/[0.04]'
                      : 'border-transparent hover:bg-surface'
                  } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      name="donor_ids"
                      value={donor.id}
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleDonor(donor.id)}
                      className="h-4 w-4 shrink-0 rounded accent-primary"
                    />
                    <span className="truncate font-medium text-foreground">
                      {donor.full_name ?? 'Donor'}
                    </span>
                    {donor.blood_type && (
                      <span className="font-mono text-xs font-semibold text-primary">
                        {formatBloodTypeLabel(donor.blood_type)}
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    {donor.contact_number}
                  </span>
                </label>
              )
            })}
          </div>
        </div>

        <div>
          <Textarea
            name="message"
            label="Message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
            rows={5}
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted">
            Philippine numbers starting with 09 are formatted to +63 automatically.
          </p>
          <SubmitButton disabled={selectedIds.length === 0} pendingText="Sending SMS...">
            <Send className="h-4 w-4" aria-hidden="true" />
            Send SMS ({selectedIds.length})
          </SubmitButton>
        </div>
      </form>
    </Card>
  )
}
