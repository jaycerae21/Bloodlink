import { BLOOD_TYPES, MAX_DAILY_REQUESTS, MAX_OPEN_PENDING_REQUESTS } from '@/lib/constants'

export const EMERGENCY_NOTICE_TEXT =
  'This platform coordinates donors and requests. It is not an emergency service. In an emergency go to the nearest hospital or call 911.'

export const CONTACT_PLACEHOLDER = '[PLACEHOLDER: coordinator email / hotline]'

export const ELIGIBILITY_NOTICE =
  'General reference only. Final criteria to be confirmed by the blood bank.'

export const ELIGIBILITY_ITEMS: readonly string[] = [
  'Generally healthy adults meeting standard blood bank age and weight criteria (to be confirmed by the blood bank).',
  'Well-rested, hydrated, and free from recent fever, infection, or temporary medical deferral (to be confirmed by the blood bank).',
  'Valid government or local ID and donor card presented on-site at the collection venue (to be confirmed by the blood bank).',
]

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Register & complete consent',
    body: 'Create your donor profile with your Manolo Fortich barangay and contact number, then review and accept the RA 10173 privacy notice.',
  },
  {
    step: '02',
    title: 'Upload donor card & availability',
    body: 'Submit a clear photo of your blood donor card once for administrator review, and keep your availability schedule and self-reported blood type current.',
  },
  {
    step: '03',
    title: 'Coordinate & track requests',
    body: `Eligible donors can submit hospital blood requests (up to ${MAX_OPEN_PENDING_REQUESTS} open or ${MAX_DAILY_REQUESTS} per day), track review status in the dashboard, and receive SMS updates if enabled.`,
  },
] as const

export type FaqItem = {
  id: string
  q: string
  a: string
  isPlaceholder?: boolean
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: 'who-can-register',
    q: 'Who can register on BloodLink?',
    a: 'Residents and donors across Manolo Fortich’s barangays can create an account. [PLACEHOLDER: Confirm minimum age, residency, and walk-in registration policy with the local coordinator and blood bank.]',
    isPlaceholder: true,
  },
  {
    id: 'donor-card',
    q: 'Why do I need to upload a blood donor card?',
    a: 'Uploading your donor card photo once during onboarding lets an administrator verify your registration status before blood request submissions are enabled.',
  },
  {
    id: 'data-privacy',
    q: 'What happens to my personal and health information?',
    a: 'Your contact details, barangay, and optional medical notes are governed by versioned RA 10173 consent, row-level access controls, and self-service data export or deletion requests in your dashboard.',
  },
  {
    id: 'emergency-service',
    q: 'Is BloodLink an emergency dispatch service?',
    a: 'No. This platform coordinates donors and hospital requests. In a life-threatening emergency, go directly to the nearest hospital emergency department or call 911.',
  },
  {
    id: 'how-contacted',
    q: 'How will coordinators contact me when blood is needed?',
    a: 'When SMS outreach is enabled and you have not opted out, administrators may send SMS updates or donor outreach messages to your registered number. You can opt out anytime in your profile.',
  },
  {
    id: 'request-blood',
    q: 'How do I submit and track a hospital blood request?',
    a: 'Sign in with a verified donor account, open the Request tab in your dashboard, select the hospital, blood type, units needed, and urgency, then monitor pending, approved, or fulfilled status updates.',
  },
] as const

export type BloodType = (typeof BLOOD_TYPES)[number]

/**
 * Standard red-cell ABO/Rh compatibility reference (WHO / Red Cross general guidance).
 * Final screening and cross-matching are always performed by hospital/blood bank staff.
 */
export const BLOOD_COMPATIBILITY_GUIDE: Record<
  BloodType,
  {
    donateTo: readonly BloodType[]
    receiveFrom: readonly BloodType[]
  }
> = {
  'O-': {
    donateTo: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    receiveFrom: ['O-'],
  },
  'O+': {
    donateTo: ['O+', 'A+', 'B+', 'AB+'],
    receiveFrom: ['O-', 'O+'],
  },
  'A-': {
    donateTo: ['A-', 'A+', 'AB-', 'AB+'],
    receiveFrom: ['O-', 'A-'],
  },
  'A+': {
    donateTo: ['A+', 'AB+'],
    receiveFrom: ['O-', 'O+', 'A-', 'A+'],
  },
  'B-': {
    donateTo: ['B-', 'B+', 'AB-', 'AB+'],
    receiveFrom: ['O-', 'B-'],
  },
  'B+': {
    donateTo: ['B+', 'AB+'],
    receiveFrom: ['O-', 'O+', 'B-', 'B+'],
  },
  'AB-': {
    donateTo: ['AB-', 'AB+'],
    receiveFrom: ['O-', 'A-', 'B-', 'AB-'],
  },
  'AB+': {
    donateTo: ['AB+'],
    receiveFrom: ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  },
}

export const BLOOD_GUIDE_DISCLAIMER =
  'General information. Final screening is done by the blood bank.'
