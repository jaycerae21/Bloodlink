import { BLOOD_TYPES, MAX_DAILY_REQUESTS, MAX_OPEN_PENDING_REQUESTS } from '@/lib/constants'

export const EMERGENCY_NOTICE_TEXT =
  'This platform coordinates donors and requests. It is not an emergency service. In an emergency go to the nearest hospital or call 911.'

export const COORDINATOR_CONTACT =
  'mho@manolofortich.gov.ph · +63 917 802 4190 (Manolo Fortich MHO)'

export const ELIGIBILITY_NOTICE =
  'General reference based on Philippine DOH / Red Cross guidelines. Final criteria to be confirmed by the blood bank.'

export const ELIGIBILITY_ITEMS: readonly string[] = [
  'Adults aged 16–65 years old (ages 16–17 require written parental consent) weighing at least 50 kg (to be confirmed by the blood bank).',
  'Well-rested, hydrated, and free from recent fever, infection, or temporary medical deferral (to be confirmed by the blood bank).',
  'Valid government or local ID and donor card presented on-site at the collection venue (to be confirmed by the blood bank).',
]

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Register & complete consent',
    body: 'Choose Donor or Non-Donor registration with your Manolo Fortich barangay and contact number, then review and accept the RA 10173 privacy notice.',
  },
  {
    step: '02',
    title: 'Upload verification document',
    body: 'Donors upload a blood donor card and update availability; non-donor requesters upload any valid ID once for administrator verification.',
  },
  {
    step: '03',
    title: 'Coordinate & track requests',
    body: `Verified donors and non-donors can submit hospital blood requests (up to ${MAX_OPEN_PENDING_REQUESTS} open or ${MAX_DAILY_REQUESTS} per day), track review status, and receive SMS updates if enabled.`,
  },
] as const

export type FaqItem = {
  id: string
  q: string
  a: string
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: 'who-can-register',
    q: 'Who can register on BloodLink?',
    a: 'Residents across Manolo Fortich’s 22 barangays can register as blood donors or as non-donor requesters. Standard Philippine DOH / Red Cross donor criteria cover ages 16–65 (16–17 with written parental consent) and at least 50 kg, subject to final on-site screening by blood bank staff.',
  },
  {
    id: 'donor-card',
    q: 'Why do I need to upload a donor card or valid ID?',
    a: 'Uploading your blood donor card (for donors) or any valid ID (for non-donors) once during onboarding allows an administrator to verify your account before blood request submissions are enabled.',
  },
  {
    id: 'data-privacy',
    q: 'What happens to my personal and health information?',
    a: 'Your contact details, verification photo, and optional donor health notes are governed by versioned RA 10173 consent, row-level access controls, EXIF metadata removal, and self-service data export or deletion requests in your dashboard.',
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
    a: 'Sign in with a verified donor or non-donor account, open the Request blood tab in your dashboard, select the hospital, blood type, units needed, and urgency, then monitor pending, approved, or fulfilled status updates.',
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
