import { completeOnboarding } from '@/app/auth/actions'
import { barangays } from '@/app/barangays'

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams

  return (
    <main className="min-h-screen bg-red-50 px-4 py-10 text-gray-900">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm ring-1 ring-red-100">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-red-600">Privacy and donor setup</p>
        <h1 className="mt-3 text-3xl font-bold">Before you enter the dashboard</h1>
        <p className="mt-2 text-gray-600">Please review how your information will be used under RA 10173, then complete your donor details.</p>

        {params.error && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{params.error}</p>}

        <form action={completeOnboarding} className="mt-8 space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <label className="block"><span className="mb-1 block text-sm font-medium">Full name</span><input name="full_name" required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" /></label>
            <label className="block"><span className="mb-1 block text-sm font-medium">Contact number</span><input name="contact_number" type="tel" required placeholder="09XXXXXXXXX" className="w-full rounded-xl border border-gray-300 px-3 py-2.5" /></label>
            <label className="block"><span className="mb-1 block text-sm font-medium">Barangay</span><select name="barangay" defaultValue="" required className="w-full rounded-xl border border-gray-300 px-3 py-2.5"><option value="" disabled>Select your barangay</option>{barangays.map((barangay) => <option key={barangay} value={barangay}>{barangay}</option>)}</select></label>
            <label className="block"><span className="mb-1 block text-sm font-medium">Blood type (if known)</span><select name="blood_type" defaultValue="Unknown" className="w-full rounded-xl border border-gray-300 px-3 py-2.5"><option value="Unknown">I don&apos;t know / not sure</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => <option key={type}>{type}</option>)}</select><span className="mt-1 block text-xs text-gray-500">If you are unsure, choose “I don&apos;t know / not sure.” Blood type should be confirmed by medical staff.</span></label>
          </div>

          <label className="block"><span className="mb-1 block text-sm font-medium">Availability</span><select name="availability" defaultValue="Weekends" className="w-full rounded-xl border border-gray-300 px-3 py-2.5"><option>Weekends</option><option>Weekdays</option><option>Any time</option><option>Only emergencies</option></select></label>

          <section className="rounded-2xl border border-gray-200 p-5">
            <h2 className="text-lg font-bold text-gray-900">Donation history and health</h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium">How many times have you donated blood?</span>
                <input name="previous_donation_count" type="number" min="0" step="1" defaultValue="0" required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Do you have a medical condition you would like to disclose for donor coordination?</span>
                <select name="medical_condition_status" defaultValue="" required className="w-full rounded-xl border border-gray-300 px-3 py-2.5">
                  <option value="" disabled>Select an answer</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                  <option value="prefer_not_to_say">Prefer not to say</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">If yes, share a brief note (optional)</span>
                <textarea name="medical_condition_details" maxLength={1000} rows={3} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
                <span className="mt-1 block text-xs text-gray-500">Share only information relevant to donation coordination. This is not a medical assessment.</span>
              </label>
            </div>
          </section>

          <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
            <h2 className="text-lg font-bold text-red-700">RA 10173 - Data Privacy Act of 2012</h2>
            <p className="mt-3 text-sm leading-6 text-gray-700">We collect your name, contact details, barangay, blood type if known, availability, donation history, and any health information you choose to disclose to coordinate blood donation and emergency response. Health information is sensitive personal information and will be used only for donor coordination. You may choose not to disclose a medical condition.</p>
            <label className="mt-4 flex items-start gap-3 text-sm text-gray-700"><input name="consent" type="checkbox" required className="mt-1 h-4 w-4" /><span>I have read this notice and consent to the collection and use of my information under RA 10173.</span></label>
          </div>

          <button type="submit" className="w-full rounded-xl bg-red-600 px-4 py-3 font-medium text-white hover:bg-red-700">Accept and continue to dashboard</button>
        </form>
      </div>
    </main>
  )
}
