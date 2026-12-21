'use client'

import { ShieldCheck } from 'lucide-react'
import { useActionState, useEffect, useId, useRef, useState } from 'react'
import {
  completeOnboarding,
  type OnboardingActionState,
} from '@/app/auth/actions'
import { barangays } from '@/app/barangays'
import { SubmitButton } from '@/components/ui/Button'
import { FormPendingBanner } from '@/components/ui/FormPendingBanner'
import { Input } from '@/components/ui/Input'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import {
  AVAILABILITY_OPTIONS,
  BLOOD_TYPES,
  UNKNOWN_BLOOD_TYPE_HINT,
  UNKNOWN_BLOOD_TYPE_LABEL,
} from '@/lib/constants'

type OnboardingStep1FormProps = {
  accountRole?: 'donor' | 'non_donor'
  defaultFullName: string
  defaultContact: string
  defaultBarangay: string
  defaultBloodType: string
  defaultAvailability: string
  defaultPreviousDonationCount: number
  initialError?: string
}

const initialState: OnboardingActionState = { ok: false }
const CONSENT_REQUIRED_MESSAGE = 'Please accept the terms/RA to continue'

export function OnboardingStep1Form({
  accountRole = 'donor',
  defaultFullName,
  defaultContact,
  defaultBarangay,
  defaultBloodType,
  defaultAvailability,
  defaultPreviousDonationCount,
  initialError,
}: OnboardingStep1FormProps) {
  const isNonDonor = accountRole === 'non_donor'
  const [state, formAction] = useActionState(
    completeOnboarding,
    initialState,
  )
  const { showToast } = useToast()
  const formRef = useRef<HTMLFormElement | null>(null)
  const consentCheckboxRef = useRef<HTMLInputElement | null>(null)
  const consentErrorId = useId()
  const errSeqRef = useRef(0)

  // Controlled state preserves every typed value if validation or DB save fails.
  const [fullName, setFullName] = useState(defaultFullName)
  const [contactNumber, setContactNumber] = useState(defaultContact)
  const [barangay, setBarangay] = useState(defaultBarangay)
  const [bloodType, setBloodType] = useState(defaultBloodType)
  const [availability, setAvailability] = useState(defaultAvailability)
  const [previousDonationCount, setPreviousDonationCount] = useState(
    String(defaultPreviousDonationCount),
  )
  const [medicalConditionStatus, setMedicalConditionStatus] = useState('')
  const [medicalConditionDetails, setMedicalConditionDetails] = useState('')
  const [consentChecked, setConsentChecked] = useState(false)
  const [clientConsentError, setClientConsentError] = useState<string | null>(null)

  const displayError = state.error ?? initialError
  const consentError =
    clientConsentError ??
    (!consentChecked && displayError === CONSENT_REQUIRED_MESSAGE
      ? CONSENT_REQUIRED_MESSAGE
      : null)

  const focusAndScrollConsent = () => {
    const el = consentCheckboxRef.current
    if (!el) return
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (!displayError) return
    if (displayError === CONSENT_REQUIRED_MESSAGE) {
      focusAndScrollConsent()
    }
    showToast({
      id: `onboarding-step1-err-${++errSeqRef.current}`,
      variant: 'error',
      title: 'Could not save details',
      message: displayError,
      action: {
        label: 'Try again',
        onClick: () => formRef.current?.requestSubmit(),
      },
    })
  }, [state, initialError, displayError, showToast])

  const handleConsentFailure = (event: React.SyntheticEvent) => {
    event.preventDefault()
    setClientConsentError(CONSENT_REQUIRED_MESSAGE)
    focusAndScrollConsent()
  }

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (!consentChecked) {
      handleConsentFailure(event)
      return
    }
    setClientConsentError(null)
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={handleFormSubmit}
      className="mt-6 space-y-6"
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Input
          name="full_name"
          label="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
          placeholder="Juan Dela Cruz"
          required
        />
        <Input
          name="contact_number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          label="Contact number"
          value={contactNumber}
          onChange={(e) => setContactNumber(e.target.value)}
          placeholder="09XXXXXXXXX"
          required
        />
        <div className={isNonDonor ? 'md:col-span-2' : undefined}>
          <Select
            name="barangay"
            label="Barangay"
            value={barangay}
            onChange={(e) => setBarangay(e.target.value)}
            required
          >
            <option value="" disabled>
              Select your barangay
            </option>
            {barangays.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>
        {!isNonDonor && (
          <Select
            name="blood_type"
            label="Blood type (if known)"
            value={bloodType}
            onChange={(e) => setBloodType(e.target.value)}
            hint={UNKNOWN_BLOOD_TYPE_HINT}
          >
            <option value="Unknown">{UNKNOWN_BLOOD_TYPE_LABEL}</option>
            {BLOOD_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
        )}
      </div>

      {!isNonDonor && (
        <>
          <Select
            name="availability"
            label="Availability"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
          >
            {AVAILABILITY_OPTIONS.filter((opt) => opt !== 'Not available').map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </Select>

          <section className="rounded-lg border border-border bg-background p-5">
            <SectionLabel tone="secondary">Health background</SectionLabel>
            <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-foreground">
              Donation history and health
            </h2>
            <div className="mt-4 space-y-4">
              <Input
                name="previous_donation_count"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={previousDonationCount}
                onChange={(e) => setPreviousDonationCount(e.target.value)}
                label="How many times have you donated blood?"
                required
              />
              <Select
                name="medical_condition_status"
                label="Do you have a medical condition you would like to disclose for donor coordination?"
                value={medicalConditionStatus}
                onChange={(e) => setMedicalConditionStatus(e.target.value)}
                required
              >
                <option value="" disabled>
                  Select an answer
                </option>
                <option value="yes">Yes</option>
                <option value="no">No</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </Select>
              <Textarea
                name="medical_condition_details"
                label="If yes, share a brief note (optional)"
                value={medicalConditionDetails}
                onChange={(e) => setMedicalConditionDetails(e.target.value)}
                maxLength={1000}
                rows={3}
                hint="Share only information relevant to donation coordination. This is not a medical assessment."
              />
            </div>
          </section>
        </>
      )}

      <div className="rounded-lg border border-primary/25 bg-primary/[0.04] p-5">
        <div className="flex items-center gap-2 text-primary">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-base font-bold tracking-tight">
            RA 10173 - Data Privacy Act of 2012
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-foreground/85">
          We collect your name, contact details, barangay, blood type if known, availability, donation history, and any health information you choose to disclose to coordinate blood donation and emergency response. Health information is sensitive personal information and will be used only for donor coordination. You may choose not to disclose a medical condition.
        </p>
        <label className="mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 text-sm font-medium text-foreground">
          <input
            ref={consentCheckboxRef}
            name="consent"
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => {
              const checked = e.target.checked
              setConsentChecked(checked)
              if (checked) setClientConsentError(null)
            }}
            onInvalid={handleConsentFailure}
            required
            aria-required="true"
            aria-invalid={consentError ? 'true' : undefined}
            aria-describedby={consentError ? consentErrorId : undefined}
            className="mt-1 h-4 w-4 shrink-0 rounded border-border-strong accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
          />
          <span>
            I have read this notice and consent to the collection and use of my information under RA 10173.
          </span>
        </label>
        {consentError && (
          <p
            id={consentErrorId}
            role="alert"
            className="mt-2 text-xs font-semibold text-primary"
          >
            {consentError}
          </p>
        )}
      </div>

      <div>
        <SubmitButton
          className="w-full"
          size="lg"
          pendingText="Saving profile..."
        >
          {isNonDonor
            ? 'Continue to valid ID verification'
            : 'Continue to donor card verification'}
        </SubmitButton>
        <FormPendingBanner
          message={
            isNonDonor
              ? 'Saving your requester profile...'
              : 'Saving your donor profile...'
          }
        />
      </div>
    </form>
  )
}
