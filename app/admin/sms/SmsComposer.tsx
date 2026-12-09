'use client'

import { Send } from 'lucide-react'
import { useState } from 'react'
import { sendDonorSms } from '@/app/auth/actions'
import { SubmitButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'

type Donor = {
  id: string
  full_name: string | null
  contact_number: string
}

export default function SmsComposer({
  donors,
  selectedDonorId: initialDonorId,
}: {
  donors: Donor[]
  selectedDonorId?: string
}) {
  const [selectedDonorId, setSelectedDonorId] = useState(
    initialDonorId && donors.some((donor) => donor.id === initialDonorId)
      ? initialDonorId
      : donors[0]?.id ?? '',
  )
  const [message, setMessage] = useState(
    'Hello, this is the Blood Donor System admin. We would like to contact you about a blood donation request.',
  )

  return (
    <Card className="animate-fade-up max-w-2xl" padding="lg">
      <form action={sendDonorSms} className="space-y-5">
        <div className="border-b border-border pb-4">
          <SectionLabel tone="secondary">Twilio dispatch</SectionLabel>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-foreground">
            Compose donor message
          </h2>
        </div>

        <Select
          name="donor_id"
          label="Choose a donor"
          value={selectedDonorId}
          onChange={(event) => setSelectedDonorId(event.target.value)}
          required
        >
          {donors.map((donor) => (
            <option key={donor.id} value={donor.id}>
              {donor.full_name ?? 'Donor'} — {donor.contact_number}
            </option>
          ))}
        </Select>

        <div>
          <Textarea
            name="message"
            label="Message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
            rows={5}
            maxLength={1000}
          />
          <p className="mt-1.5 text-right font-mono text-xs text-muted">
            {message.length}/1000
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted">
            Philippine numbers starting with 09 are formatted to +63 automatically.
          </p>
          <SubmitButton disabled={!donors.length} pendingText="Sending SMS...">
            <Send className="h-4 w-4" aria-hidden="true" />
            Send SMS
          </SubmitButton>
        </div>
      </form>
    </Card>
  )
}
