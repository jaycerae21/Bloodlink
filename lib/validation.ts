import { z } from 'zod'
import { barangays } from '@/app/barangays'
import { hospitals } from '@/app/hospitals'
import { requestUrgencyOptions } from '@/app/request-urgency'
import {
  AVAILABILITY_OPTIONS,
  BLOOD_REQUEST_STATUSES,
  BLOOD_TYPES,
  DONOR_STATUSES,
  MAX_UNITS_NEEDED,
  MEDICAL_CONDITION_STATUSES,
  PROFILE_BLOOD_TYPES,
  SMS_MAX_MESSAGE_LENGTH,
  SMS_MAX_RECIPIENTS_PER_SEND,
  VERIFICATION_STATUSES,
} from '@/lib/constants'
import { isValidSmsPhoneNumber } from '@/lib/phone'

const urgencyValues = requestUrgencyOptions.map((o) => o.value) as [
  (typeof requestUrgencyOptions)[number]['value'],
  ...(typeof requestUrgencyOptions)[number]['value'][],
]

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z.string().min(1, 'Password is required.').max(200),
})

export const signupSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(200, 'Password is too long.'),
  full_name: z
    .string()
    .trim()
    .min(2, 'Enter your full name.')
    .max(120, 'Full name must be 120 characters or fewer.'),
  contact_number: z
    .string()
    .trim()
    .refine(isValidSmsPhoneNumber, 'Enter a valid Philippine mobile number (e.g. 09XXXXXXXXX).'),
  barangay: z.enum(barangays, {
    error: 'Please select a valid Manolo Fortich barangay.',
  }),
  account_type: z.enum(['donor', 'non_donor']).optional().default('donor'),
})

export const nonDonorOnboardingSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Enter your full name.')
    .max(120, 'Full name must be 120 characters or fewer.'),
  contact_number: z
    .string()
    .trim()
    .refine(isValidSmsPhoneNumber, 'Enter a valid Philippine mobile number (e.g. 09XXXXXXXXX).'),
  barangay: z.enum(barangays, {
    error: 'Please select a valid Manolo Fortich barangay.',
  }),
  consent: z.literal('on', {
    error: 'Please accept the terms/RA to continue',
  }),
})

export const onboardingSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Enter your full name.')
    .max(120, 'Full name must be 120 characters or fewer.'),
  contact_number: z
    .string()
    .trim()
    .refine(isValidSmsPhoneNumber, 'Enter a valid Philippine mobile number (e.g. 09XXXXXXXXX).'),
  barangay: z.enum(barangays, {
    error: 'Please select a valid Manolo Fortich barangay.',
  }),
  blood_type: z.enum(PROFILE_BLOOD_TYPES, {
    error: 'Please select a valid blood type option.',
  }),
  availability: z.enum(AVAILABILITY_OPTIONS, {
    error: 'Please select a valid availability option.',
  }),
  previous_donation_count: z.coerce
    .number()
    .int('Enter a whole number of previous donations.')
    .min(0, 'Previous donations cannot be negative.')
    .max(500, 'Enter a realistic number of previous donations.'),
  medical_condition_status: z.enum(MEDICAL_CONDITION_STATUSES, {
    error: 'Select an answer for the medical condition question.',
  }),
  medical_condition_details: z
    .string()
    .trim()
    .max(1000, 'Keep the medical condition note to 1,000 characters or fewer.')
    .optional()
    .default(''),
  consent: z.literal('on', {
    error: 'Please accept the terms/RA to continue',
  }),
})

export const bloodRequestSchema = z.object({
  requester_name: z
    .string()
    .trim()
    .min(2, 'Enter your name.')
    .max(120, 'Requester name is too long.'),
  patient_name: z
    .string()
    .trim()
    .min(2, 'Enter the patient name.')
    .max(120, 'Patient name is too long.'),
  blood_type: z.enum(BLOOD_TYPES, {
    error: 'Select a valid blood type.',
  }),
  units_needed: z.coerce
    .number()
    .int('Units needed must be a whole number.')
    .min(1, 'At least 1 unit is required.')
    .max(MAX_UNITS_NEEDED, `Maximum ${MAX_UNITS_NEEDED} units per request.`),
  urgency: z.enum(urgencyValues, {
    error: 'Please select Routine or Urgent for the request urgency.',
  }),
  hospital: z.enum(hospitals, {
    error: 'Please select a hospital from the list.',
  }),
  reason: z
    .string()
    .trim()
    .max(1000, 'Reason must be 1,000 characters or fewer.')
    .optional()
    .default(''),
})

export const availabilitySchema = z.object({
  blood_type: z.enum(PROFILE_BLOOD_TYPES, {
    error: 'Select a valid blood type.',
  }),
  availability: z.enum(AVAILABILITY_OPTIONS, {
    error: 'Select a valid availability option.',
  }),
})

export const donorStatusSchema = z.object({
  donor_id: z.string().uuid('Invalid donor identifier.'),
  verification_status: z.enum(VERIFICATION_STATUSES).optional(),
  donor_status: z.enum(DONOR_STATUSES, {
    error: 'Invalid donor status.',
  }),
})

export const sendSmsSchema = z
  .object({
    donor_ids: z
      .array(z.string().uuid('Invalid donor identifier.'))
      .max(
        SMS_MAX_RECIPIENTS_PER_SEND,
        `You can message at most ${SMS_MAX_RECIPIENTS_PER_SEND} donors per send.`,
      ),
    select_all_matching: z.enum(['true', 'false']).optional().default('false'),
    filter_q: z.string().trim().max(80).optional().default(''),
    filter_blood_type: z.string().trim().max(20).optional().default(''),
    filter_barangay: z.string().trim().max(80).optional().default(''),
    message: z
      .string()
      .trim()
      .min(1, 'Enter an SMS message.')
      .max(
        SMS_MAX_MESSAGE_LENGTH,
        `Enter a message of ${SMS_MAX_MESSAGE_LENGTH} characters or fewer.`,
      ),
  })
  .refine(
    (data) => data.select_all_matching === 'true' || data.donor_ids.length >= 1,
    {
      message: 'Select at least one donor.',
      path: ['donor_ids'],
    },
  )

export const requestStatusSchema = z.object({
  request_id: z.string().uuid('Invalid request identifier.'),
  status: z.enum(BLOOD_REQUEST_STATUSES, {
    error: 'Invalid request status.',
  }),
})

export const dataRequestSchema = z.object({
  request_type: z.enum(['export', 'deletion']),
  reason: z.string().trim().max(500, 'Keep notes to 500 characters or fewer.').optional().default(''),
})

export const smsOptOutSchema = z.object({
  sms_opt_out: z.enum(['true', 'false']).transform((val) => val === 'true'),
})

const optionalYmdSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: 'Enter a valid date (YYYY-MM-DD).',
  })
  .optional()
  .default('')

export const donorCardMetaSchema = z
  .object({
    card_number: z
      .string()
      .trim()
      .max(64, 'Card number must be 64 characters or fewer.')
      .optional()
      .default(''),
    issued_date: optionalYmdSchema,
    expires_on: optionalYmdSchema,
  })
  .refine(
    (data) =>
      !data.issued_date ||
      !data.expires_on ||
      data.expires_on >= data.issued_date,
    {
      message: 'Expiry date must be on or after the issue date.',
      path: ['expires_on'],
    },
  )

export const donorCardReviewSchema = z
  .object({
    donor_id: z.string().uuid('Invalid donor identifier.'),
    card_id: z.string().uuid('Invalid donor card identifier.'),
    decision: z.enum(['approved', 'rejected'], {
      error: 'Select Approve or Reject.',
    }),
    card_number: z
      .string()
      .trim()
      .max(64, 'Card number must be 64 characters or fewer.')
      .optional()
      .default(''),
    expires_on: optionalYmdSchema,
    rejection_reason: z
      .string()
      .trim()
      .max(300, 'Keep rejection reason to 300 characters or fewer.')
      .optional()
      .default(''),
  })
  .refine(
    (data) => data.decision !== 'rejected' || data.rejection_reason.length >= 3,
    {
      message: 'Please provide a rejection reason when rejecting a donor card.',
      path: ['rejection_reason'],
    },
  )
