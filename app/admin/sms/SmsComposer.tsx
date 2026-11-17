'use client'

import { sendDonorSms } from '@/app/auth/actions'
import { useState } from 'react'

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
    <form action={sendDonorSms} className="mt-5 max-w-2xl space-y-4 rounded-xl bg-white p-5 shadow-sm">
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Choose a donor</span>
        <select
          name="donor_id"
          value={selectedDonorId}
          onChange={(event) => setSelectedDonorId(event.target.value)}
          required
          className="w-full rounded-lg border border-gray-300 px-3 py-2"
        >
          {donors.map((donor) => (
            <option key={donor.id} value={donor.id}>
              {donor.full_name ?? 'Donor'} — {donor.contact_number}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">Message</span>
        <textarea
          name="message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          required
          rows={5}
          maxLength={1000}
          className="w-full rounded-lg border border-gray-300 px-3 py-2"
        />
        <span className="mt-1 block text-right text-xs text-gray-500">{message.length}/1000</span>
      </label>

      <button
        type="submit"
        disabled={!donors.length}
        className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Send SMS
      </button>
      <p className="text-xs text-gray-500">
        The message will be sent to the donor’s saved number through the configured SMS provider.
      </p>
    </form>
  )
}
