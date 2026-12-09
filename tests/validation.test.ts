import { describe, expect, it } from 'vitest'
import {
  SMS_MAX_MESSAGE_LENGTH,
  SMS_MAX_RECIPIENTS_PER_SEND,
} from '@/lib/constants'
import {
  bloodRequestSchema,
  dataRequestSchema,
  donorStatusSchema,
  onboardingSchema,
  sendSmsSchema,
  signupSchema,
} from '@/lib/validation'

describe('zod validation schemas', () => {
  it('validates signup with valid Manolo Fortich barangay and PH phone', () => {
    const result = signupSchema.safeParse({
      email: 'donor@example.com',
      password: 'password123',
      full_name: 'Juan Dela Cruz',
      contact_number: '09171234567',
      barangay: 'Tankulan',
    })
    expect(result.success).toBe(true)
  })

  it('rejects signup with invalid barangay or short password', () => {
    const badBarangay = signupSchema.safeParse({
      email: 'donor@example.com',
      password: 'password123',
      full_name: 'Juan Dela Cruz',
      contact_number: '09171234567',
      barangay: 'NotARealBarangay',
    })
    expect(badBarangay.success).toBe(false)

    const shortPw = signupSchema.safeParse({
      email: 'donor@example.com',
      password: '123',
      full_name: 'Juan Dela Cruz',
      contact_number: '09171234567',
      barangay: 'Tankulan',
    })
    expect(shortPw.success).toBe(false)
  })

  it('requires explicit consent on onboarding', () => {
    const missingConsent = onboardingSchema.safeParse({
      full_name: 'Juan Dela Cruz',
      contact_number: '09171234567',
      barangay: 'Alae',
      blood_type: 'O+',
      availability: 'Weekends',
      previous_donation_count: '2',
      medical_condition_status: 'no',
      medical_condition_details: '',
      consent: null,
    })
    expect(missingConsent.success).toBe(false)
  })

  it('enforces units bounds (1..10) and valid hospital on blood requests', () => {
    const valid = bloodRequestSchema.safeParse({
      requester_name: 'Juan Dela Cruz',
      patient_name: 'Maria Santos',
      blood_type: 'O+',
      units_needed: '2',
      urgency: 'urgent',
      hospital: 'Phillips Memorial Hospital',
      reason: 'Surgery',
    })
    expect(valid.success).toBe(true)

    const tooManyUnits = bloodRequestSchema.safeParse({
      requester_name: 'Juan Dela Cruz',
      patient_name: 'Maria Santos',
      blood_type: 'O+',
      units_needed: '99',
      urgency: 'normal',
      hospital: 'Phillips Memorial Hospital',
    })
    expect(tooManyUnits.success).toBe(false)

    const invalidHospital = bloodRequestSchema.safeParse({
      requester_name: 'Juan Dela Cruz',
      patient_name: 'Maria Santos',
      blood_type: 'O+',
      units_needed: '1',
      urgency: 'normal',
      hospital: 'Random Clinic',
    })
    expect(invalidHospital.success).toBe(false)
  })

  it('caps SMS recipient count and message length', () => {
    const uuid = '11111111-1111-4111-8111-111111111111'
    const tooManyRecipients = sendSmsSchema.safeParse({
      donor_ids: Array.from({ length: SMS_MAX_RECIPIENTS_PER_SEND + 1 }, () => uuid),
      message: 'Hello',
    })
    expect(tooManyRecipients.success).toBe(false)

    const tooLongMessage = sendSmsSchema.safeParse({
      donor_ids: [uuid],
      message: 'a'.repeat(SMS_MAX_MESSAGE_LENGTH + 1),
    })
    expect(tooLongMessage.success).toBe(false)
  })

  it('validates donor status and data request schemas', () => {
    expect(
      donorStatusSchema.safeParse({
        donor_id: '11111111-1111-4111-8111-111111111111',
        verification_status: 'approved',
        donor_status: 'active',
      }).success,
    ).toBe(true)

    expect(
      dataRequestSchema.safeParse({
        request_type: 'export',
      }).success,
    ).toBe(true)
  })
})
