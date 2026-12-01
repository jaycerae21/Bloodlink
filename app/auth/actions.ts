'use server'

import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { hospitals } from '@/app/hospitals'
import { requestUrgencyOptions } from '@/app/request-urgency'

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string
  const fullName = formData.get('full_name') as string
  const contactNumber = formData.get('contact_number') as string
  const barangay = formData.get('barangay') as string

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        contact_number: contactNumber,
        barangay: barangay,
        role: 'donor', // laging donor ang default sa signup, admin gagawin manually
      },
    },
  })

  if (error) {
    redirect(`/signup?error=${encodeURIComponent(error.message)}`)
  }

  redirect('/login')
}

export async function login(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath('/', 'layout')

  if (data.user?.user_metadata?.role === 'admin') {
    redirect('/admin')
  }

  if (data.user?.user_metadata?.consent !== true) {
    redirect('/onboarding')
  }

  redirect('/dashboard')
}

export async function completeOnboarding(formData: FormData) {
  const supabase = await createClient()
  const { data, error: userError } = await supabase.auth.getUser()

  if (userError || !data.user) {
    redirect('/login')
  }

  if (formData.get('consent') !== 'on') {
    redirect('/onboarding?error=You must accept the privacy consent to continue.')
  }

  const fullName = (formData.get('full_name') as string) || 'Donor'
  const contactNumber = (formData.get('contact_number') as string) || ''
  const barangay = (formData.get('barangay') as string) || ''
  const bloodType = (formData.get('blood_type') as string) || 'Unknown'
  const availability = (formData.get('availability') as string) || 'Not set'
  const donationCountInput = String(formData.get('previous_donation_count') ?? '').trim()
  const previousDonationCount = Number(donationCountInput)
  const medicalConditionStatus = String(formData.get('medical_condition_status') ?? '')
  const medicalConditionDetails = String(formData.get('medical_condition_details') ?? '').trim()
  const validMedicalConditionStatuses = ['yes', 'no', 'prefer_not_to_say']

  if (!/^\d+$/.test(donationCountInput) || !Number.isSafeInteger(previousDonationCount) || previousDonationCount < 0) {
    redirect('/onboarding?error=Enter a valid non-negative number of previous blood donations.')
  }

  if (!validMedicalConditionStatuses.includes(medicalConditionStatus)) {
    redirect('/onboarding?error=Select an answer for the medical condition question.')
  }

  if (medicalConditionDetails.length > 1000) {
    redirect('/onboarding?error=Keep the medical condition note to 1,000 characters or fewer.')
  }

  const { error: updateError } = await supabase.auth.updateUser({
    data: { full_name: fullName, contact_number: contactNumber, barangay, blood_type: bloodType, availability, consent: true },
  })

  if (updateError) {
    redirect(`/onboarding?error=${encodeURIComponent(updateError.message)}`)
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: data.user.id,
      email: data.user.email,
      full_name: fullName,
      contact_number: contactNumber,
      barangay,
      blood_type: bloodType,
      availability,
      previous_donation_count: previousDonationCount,
      medical_condition_status: medicalConditionStatus,
      medical_condition_details: medicalConditionStatus === 'yes' ? medicalConditionDetails || null : null,
      role: 'donor',
      consent: true,
    },
    { onConflict: 'id' },
  )

  if (profileError) {
    redirect(`/onboarding?error=${encodeURIComponent(profileError.message)}`)
  }

  revalidatePath('/dashboard')
  revalidatePath('/admin')
  revalidatePath('/admin/donors')
  revalidatePath('/admin/map')
  revalidatePath('/admin/sms')
  redirect('/dashboard')
}

export async function adminLogin(formData: FormData) {
  const supabase = await createClient()

  const email = formData.get('email') as string
  const password = formData.get('password') as string

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    redirect(`/admin/login?error=${encodeURIComponent(error.message)}`)
  }

  if (data.user?.user_metadata?.role !== 'admin') {
    await supabase.auth.signOut()
    redirect(`/admin/login?error=${encodeURIComponent('This account is not an admin account.')}`)
  }

  revalidatePath('/', 'layout')
  redirect('/admin')
}

export async function submitBloodRequest(formData: FormData) {
  const supabase = await createClient()
  const { data: userData, error: userError } = await supabase.auth.getUser()

  if (userError || !userData.user) {
    redirect('/login')
  }

  const hospital = formData.get('hospital')

  if (typeof hospital !== 'string' || !hospitals.some((option) => option === hospital)) {
    redirect('/dashboard?error=Please select a hospital from the list.')
  }

  const requesterBarangay = userData.user.user_metadata?.barangay

  if (typeof requesterBarangay !== 'string' || !requesterBarangay.trim()) {
    redirect('/dashboard?error=Your donor profile is missing a barangay. Please complete your profile before requesting blood.')
  }

  const urgency = formData.get('urgency')

  if (typeof urgency !== 'string' || !requestUrgencyOptions.some((option) => option.value === urgency)) {
    redirect('/dashboard?error=Please select Routine or Urgent for the request urgency.')
  }

  const { error } = await supabase.from('blood_requests').insert({
    requester_id: userData.user.id,
    requester_name: (formData.get('requester_name') as string) || 'Donor',
    requester_email: userData.user.email ?? '',
    patient_name: (formData.get('patient_name') as string) || 'Patient',
    blood_type: (formData.get('blood_type') as string) || 'O+',
    units_needed: Number(formData.get('units_needed') as string) || 1,
    urgency,
    barangay: requesterBarangay.trim(),
    hospital,
    reason: (formData.get('reason') as string) || null,
  })

  if (error) {
    redirect(`/dashboard?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath('/admin')
  redirect('/dashboard?request=success')
}

export async function updateDonorAvailability(formData: FormData) {
  const supabase = await createClient()
  const { data, error: userError } = await supabase.auth.getUser()

  if (userError || !data.user) {
    redirect('/login')
  }

  const bloodType = (formData.get('blood_type') as string) || 'Unknown'
  const availability = (formData.get('availability') as string) || 'Not set'

  const { error: updateError } = await supabase.auth.updateUser({
    data: { blood_type: bloodType, availability },
  })

  if (updateError) {
    redirect(`/dashboard?error=${encodeURIComponent(updateError.message)}`)
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ blood_type: bloodType, availability })
    .eq('id', data.user.id)

  if (profileError) {
    redirect(`/dashboard?error=${encodeURIComponent(profileError.message)}`)
  }

  revalidatePath('/dashboard')
  redirect('/dashboard?profile=updated')
}

export async function updateDonorStatus(formData: FormData) {
  const supabase = await createClient()
  const { data, error: userError } = await supabase.auth.getUser()

  if (userError || data.user?.user_metadata?.role !== 'admin') {
    redirect('/login')
  }

  const donorId = (formData.get('donor_id') as string) || ''
  const verificationStatus = (formData.get('verification_status') as string) || 'pending'
  const donorStatus = (formData.get('donor_status') as string) || 'active'
  const validVerificationStatuses = ['pending', 'approved', 'rejected']
  const validDonorStatuses = ['active', 'inactive', 'unavailable', 'deferred']

  if (!donorId || !validVerificationStatuses.includes(verificationStatus) || !validDonorStatuses.includes(donorStatus)) {
    redirect('/admin/donors?error=Invalid donor status update')
  }

  const { error } = await supabase
    .from('profiles')
    .update({ verification_status: verificationStatus, donor_status: donorStatus })
    .eq('id', donorId)

  if (error) {
    redirect(`/admin/donors?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath('/admin/donors')
  redirect('/admin/donors?updated=1')
}

function normalizeSmsPhoneNumber(phone: string) {
  const trimmedPhone = phone.trim()
  const digits = trimmedPhone.replace(/\D/g, '')

  if (/^09\d{9}$/.test(digits)) {
    return `+63${digits.slice(1)}`
  }

  if (/^9\d{9}$/.test(digits)) {
    return `+63${digits}`
  }

  if (/^639\d{9}$/.test(digits)) {
    return `+${digits}`
  }

  if (trimmedPhone.startsWith('+') && /^\+[1-9]\d{7,14}$/.test(`+${digits}`)) {
    return `+${digits}`
  }

  return null
}

function redirectToSms(donorId: string, key: 'error' | 'sent', value: string): never {
  const params = new URLSearchParams({ donor: donorId, [key]: value })
  redirect(`/admin/sms?${params.toString()}`)
}

export async function sendDonorSms(formData: FormData) {
  const supabase = await createClient()
  const { data, error: userError } = await supabase.auth.getUser()

  if (userError || data.user?.user_metadata?.role !== 'admin') {
    redirect('/login')
  }

  const donorId = String(formData.get('donor_id') ?? '').trim()
  const message = String(formData.get('message') ?? '').trim()

  if (!donorId || !message || message.length > 1000) {
    redirectToSms(donorId, 'error', 'Choose a donor and enter a message of 1,000 characters or fewer.')
  }

  const { data: donor, error: donorError } = await supabase
    .from('profiles')
    .select('contact_number')
    .eq('id', donorId)
    .eq('role', 'donor')
    .eq('consent', true)
    .maybeSingle()

  if (donorError) {
    redirectToSms(donorId, 'error', 'Could not load the donor contact number.')
  }

  if (!donor?.contact_number) {
    redirectToSms(donorId, 'error', 'This donor does not have a saved contact number.')
  }

  const phoneNumber = normalizeSmsPhoneNumber(donor.contact_number)

  if (!phoneNumber) {
    redirectToSms(donorId, 'error', 'The donor’s saved contact number is not valid for SMS.')
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_FROM_NUMBER

  if (!accountSid || !authToken || !fromNumber) {
    redirectToSms(donorId, 'error', 'SMS sending is not configured. Set the Twilio account, token, and sender number on the server.')
  }

  let response: Response

  try {
    response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: phoneNumber, From: fromNumber, Body: message }),
    })
  } catch {
    redirectToSms(donorId, 'error', 'Could not connect to the SMS provider. Please try again.')
  }

  if (!response.ok) {
    redirectToSms(donorId, 'error', `The SMS provider rejected the message (HTTP ${response.status}). Check the account, sender number, and recipient.`)
  }

  revalidatePath('/admin/sms')
  redirectToSms(donorId, 'sent', 'The SMS provider accepted the message for delivery.')
}

export async function updateBloodRequestStatus(formData: FormData) {
  const supabase = await createClient()
  const { data, error: userError } = await supabase.auth.getUser()

  if (userError || data.user?.user_metadata?.role !== 'admin') {
    redirect('/login')
  }

  const requestId = formData.get('request_id') as string
  const status = formData.get('status') as string
  const allowedStatuses = ['pending', 'approved', 'rejected', 'fulfilled']

  if (!requestId || !allowedStatuses.includes(status)) {
    redirect('/admin?error=Invalid request status')
  }

  const { data: request, error: requestError } = await supabase
    .from('blood_requests')
    .select('requester_id, requester_name, patient_name, status')
    .eq('id', requestId)
    .single()

  if (requestError || !request) {
    redirect(`/admin?error=${encodeURIComponent(requestError?.message ?? 'Blood request not found')}`)
  }

  const { error } = await supabase
    .from('blood_requests')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', requestId)

  if (error) {
    redirect(`/admin?error=${encodeURIComponent(error.message)}`)
  }

  const shouldNotify = request.status !== status && ['approved', 'rejected', 'fulfilled'].includes(status)
  let smsError = ''

  if (shouldNotify && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('contact_number')
      .eq('id', request.requester_id)
      .single()

    if (profile?.contact_number) {
      const phoneNumber = normalizeSmsPhoneNumber(profile.contact_number)

      if (!phoneNumber) {
        smsError = 'Status updated, but the result SMS could not be sent because the saved number is invalid.'
      } else {
        const message = `Hello ${request.requester_name}, your blood request for ${request.patient_name} is now ${status}. Please contact the Blood Donor System administrator for details.`
        const response = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64')}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({ To: phoneNumber, From: process.env.TWILIO_FROM_NUMBER, Body: message }),
          },
        )

        if (!response.ok) {
          smsError = 'Status updated, but the result SMS could not be sent.'
        }
      }
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/requests')
  revalidatePath('/admin/requests/history')
  redirect(`/admin/requests/history?updated=success${smsError ? `&error=${encodeURIComponent(smsError)}` : ''}`)
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}