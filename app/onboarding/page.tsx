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
            <label className="block"><span className="mb-1 block text-sm font-medium">Blood type</span><select name="blood_type" defaultValue="O+" className="w-full rounded-xl border border-gray-300 px-3 py-2.5">{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => <option key={type}>{type}</option>)}</select></label>
          </div>

          <label className="block"><span className="mb-1 block text-sm font-medium">Availability</span><select name="availability" defaultValue="Weekends" className="w-full rounded-xl border border-gray-300 px-3 py-2.5"><option>Weekends</option><option>Weekdays</option><option>Any time</option><option>Only emergencies</option></select></label>

          <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
            <h2 className="text-lg font-bold text-red-700">RA 10173 - Data Privacy Act of 2012</h2>
            <p className="mt-3 text-sm leading-6 text-gray-700">We collect your name, contact details, location, blood type, and availability to coordinate blood donation and emergency response. Your information will be handled securely and used only for this donor system's legitimate coordination purposes.</p>
            <label className="mt-4 flex items-start gap-3 text-sm text-gray-700"><input name="consent" type="checkbox" required className="mt-1 h-4 w-4" /><span>I have read this notice and consent to the collection and use of my information under RA 10173.</span></label>
          </div>

          <button type="submit" className="w-full rounded-xl bg-red-600 px-4 py-3 font-medium text-white hover:bg-red-700">Accept and continue to dashboard</button>
        </form>
      </div>
    </main>
  )
}
