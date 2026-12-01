'use client'

import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet'
import { useState } from 'react'
import { submitBloodRequest, updateDonorAvailability } from '@/app/auth/actions'
import { hospitals } from '@/app/hospitals'
import { requestUrgencyOptions } from '@/app/request-urgency'

const navItems = [
  { id: 'overview', label: 'Overview' },
  { id: 'profile', label: 'Profile' },
  { id: 'availability', label: 'Availability' },
  { id: 'request', label: 'Request blood' },
  { id: 'map', label: 'Map of Manolo' },
] as const

type TabId = (typeof navItems)[number]['id']

export type DonorProfile = {
  full_name: string
  contact_number: string
  barangay: string
  blood_type: string
  availability: string
  consent: boolean
  previous_donation_count: number | null
  medical_condition_status: 'yes' | 'no' | 'prefer_not_to_say' | null
  medical_condition_details: string | null
}

type DonorDashboardProps = {
  email: string
  profile: DonorProfile
  profileLoadError: string | null
}

export default function DonorDashboard({
  email,
  profile,
  profileLoadError,
}: DonorDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabId>('profile')

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="rounded-2xl border border-red-100 bg-white p-4 shadow-sm">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-red-600">
          Donor tools
        </p>

        <nav className="space-y-2">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                activeTab === item.id
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="mt-6 rounded-xl bg-gray-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
            Account
          </p>
          <p className="mt-2 text-sm font-medium text-gray-700">{email}</p>
          <p className="mt-1 text-xs text-gray-500">Donor status: active</p>
        </div>
      </aside>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">
                Overview
              </p>
              <h2 className="mt-2 text-2xl font-bold text-gray-900">
                Welcome back, donor
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl bg-red-50 p-4">
                <p className="text-sm text-gray-600">Blood type (self-reported)</p>
                <p className="mt-2 text-2xl font-bold text-red-700">{profile.blood_type}</p>
              </div>
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="text-sm text-gray-600">Availability</p>
                <p className="mt-2 text-lg font-bold text-gray-900">Weekends</p>
              </div>
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="text-sm text-gray-600">Nearby requests</p>
                <p className="mt-2 text-lg font-bold text-gray-900">3 active</p>
              </div>
            </div>

            <div className="rounded-xl border border-dashed border-red-200 bg-red-50 p-5">
              <p className="text-sm font-semibold text-red-700">Suggested next step</p>
              <p className="mt-2 text-sm text-gray-700">
                Update your availability and blood type so emergency requests match your profile faster.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="space-y-5">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">
                Donor profile
              </p>
              <h2 className="mt-2 text-2xl font-bold text-gray-900">
                Complete your donor details
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Full name</span>
                <input
                  value={profile.full_name}
                  readOnly
                  className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2.5 outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Blood type (self-reported)</span>
                <input
                  value={profile.blood_type}
                  readOnly
                  className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2.5 outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Barangay</span>
                <input
                  value={profile.barangay}
                  readOnly
                  className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2.5 outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Contact number</span>
                <input
                  value={profile.contact_number}
                  readOnly
                  className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2.5 outline-none"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Availability</span>
              <input
                value={profile.availability}
                readOnly
                className="w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2.5 outline-none"
              />
            </label>

            <section className="rounded-xl border border-gray-200 p-4">
              <h3 className="text-lg font-semibold text-gray-900">Donation history and health</h3>
              {profileLoadError ? (
                <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  Could not load your donation history and health details: {profileLoadError}
                </p>
              ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="text-sm text-gray-600">Previous blood donations</p>
                    <p className="mt-1 font-medium text-gray-900">
                      {profile.previous_donation_count ?? 'Not recorded'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="text-sm text-gray-600">Medical condition disclosure</p>
                    <p className="mt-1 font-medium text-gray-900">
                      {profile.medical_condition_status === 'yes'
                        ? 'Yes'
                        : profile.medical_condition_status === 'no'
                          ? 'No'
                          : profile.medical_condition_status === 'prefer_not_to_say'
                            ? 'Prefer not to say'
                            : 'Not recorded'}
                    </p>
                  </div>
                  {profile.medical_condition_status === 'yes' && (
                    <div className="rounded-lg bg-gray-50 p-3 md:col-span-2">
                      <p className="text-sm text-gray-600">Additional note</p>
                      <p className="mt-1 whitespace-pre-wrap text-gray-900">
                        {profile.medical_condition_details || 'No additional details provided.'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>

            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
              Profile information synced from your onboarding details.
            </div>
          </div>
        )}

        {activeTab === 'availability' && (
          <form action={updateDonorAvailability} className="space-y-5">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">
                Availability
              </p>
              <h2 className="mt-2 text-2xl font-bold text-gray-900">
                Set your donation schedule
              </h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                <label
                  key={day}
                  className="flex items-center gap-2 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2"
                >
                  <input type="checkbox" defaultChecked={day === 'Sat' || day === 'Sun'} />
                  <span className="text-sm text-gray-700">{day}</span>
                </label>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Blood type (self-reported)</span>
                <select
                  name="blood_type"
                  defaultValue={profile.blood_type}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2.5 outline-none focus:border-red-500"
                >
                  <option value="Unknown">I don&apos;t know / not sure</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700">Current status</span>
                <select
                  name="availability"
                  defaultValue={profile.availability}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2.5 outline-none focus:border-red-500"
                >
                  <option>Weekends</option>
                  <option>Weekdays</option>
                  <option>Any time</option>
                  <option>Only emergencies</option>
                  <option>Not available</option>
                </select>
              </label>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-red-600 px-4 py-2.5 font-medium text-white hover:bg-red-700"
            >
              Update availability
            </button>
          </form>
        )}

        {activeTab === 'request' && (
          <div className="space-y-5">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">
                Request blood
              </p>
              <h2 className="mt-2 text-2xl font-bold text-gray-900">
                Send a request to the admin team
              </h2>
            </div>

            <form action={submitBloodRequest} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Your name</span>
                  <input name="requester_name" defaultValue={profile.full_name} required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Patient name</span>
                  <input name="patient_name" required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Blood type needed</span>
                  <select name="blood_type" defaultValue="O+" className="w-full rounded-xl border border-gray-300 px-3 py-2.5">
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Units needed</span>
                  <input name="units_needed" type="number" min="1" defaultValue="1" required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Urgency</span>
                  <select name="urgency" defaultValue="normal" className="w-full rounded-xl border border-gray-300 px-3 py-2.5">
                    {requestUrgencyOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Hospital</span>
                  <select name="hospital" defaultValue="" required className="w-full rounded-xl border border-gray-300 px-3 py-2.5">
                    <option value="" disabled>Select a hospital</option>
                    {hospitals.map((hospital) => <option key={hospital} value={hospital}>{hospital}</option>)}
                  </select>
                </label>
                <label className="block md:col-span-2">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Reason or notes</span>
                  <textarea name="reason" rows={3} className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
                </label>
              </div>
              <button type="submit" className="rounded-xl bg-red-600 px-4 py-2.5 font-medium text-white hover:bg-red-700">
                Submit blood request
              </button>
            </form>
          </div>
        )}

        {activeTab === 'map' && (
          <div className="space-y-5">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">
                Map view
              </p>
              <h2 className="mt-2 text-2xl font-bold text-gray-900">
                MHO and Tankulan Covered Court
              </h2>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gradient-to-br from-red-50 via-white to-gray-50 p-3 sm:p-4">
              <div className="h-[420px] overflow-hidden rounded-2xl border border-red-200 bg-white">
                <MapContainer
                  center={[8.370485, 124.86287]}
                  zoom={14}
                  scrollWheelZoom
                  className="h-full w-full"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />

                  <CircleMarker
                    center={[8.3717309, 124.8565153]}
                    radius={10}
                    pathOptions={{ color: '#b91c1c', fillColor: '#dc2626', fillOpacity: 0.9 }}
                  >
                    <Popup>
                      <div className="text-sm text-gray-700">
                        <p className="font-semibold text-gray-900">Municipal Health Office (MHO)</p>
                        <p className="mt-1">At/near Manolo Fortich Municipal Hall, Sayre Highway, Tankulan.</p>
                      </div>
                    </Popup>
                  </CircleMarker>

                  <CircleMarker
                    center={[8.369239, 124.869224]}
                    radius={10}
                    pathOptions={{ color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.9 }}
                  >
                    <Popup>
                      <div className="text-sm text-gray-700">
                        <p className="font-semibold text-gray-900">Barangay Tankulan Covered Court</p>
                        <p className="mt-1">Blood donation venue</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                </MapContainer>
              </div>
            </div>
          </div>
        )}

      </section>
    </div>
  )
}
