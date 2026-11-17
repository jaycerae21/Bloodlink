'use client'

import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet'
import { useState } from 'react'
import { submitBloodRequest, updateDonorAvailability } from '@/app/auth/actions'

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
}

const barangayCoverage = [
  { name: 'Agusan Canyon', lat: 8.347, lng: 124.89, count: 46, tone: '#dc2626' },
  { name: 'Alae', lat: 8.412, lng: 124.886, count: 62, tone: '#ef4444' },
  { name: 'Dahilayan', lat: 8.37, lng: 124.95, count: 51, tone: '#f97316' },
  { name: 'Dalirig', lat: 8.39, lng: 124.93, count: 58, tone: '#ef4444' },
  { name: 'Damilag', lat: 8.358, lng: 124.9, count: 44, tone: '#f97316' },
  { name: 'Dicklum', lat: 8.42, lng: 124.92, count: 67, tone: '#f59e0b' },
  { name: 'Guilang-guilang', lat: 8.39, lng: 124.97, count: 54, tone: '#ef4444' },
  { name: 'Kalugmanan', lat: 8.326, lng: 124.86, count: 39, tone: '#f97316' },
  { name: 'Lindaban', lat: 8.35, lng: 124.82, count: 48, tone: '#dc2626' },
  { name: 'Kihari', lat: 8.292, lng: 124.95, count: 36, tone: '#ef4444' },
  { name: 'Gabuc', lat: 8.31, lng: 124.87, count: 27, tone: '#f97316' },
  { name: 'Mangima', lat: 8.392, lng: 124.79, count: 59, tone: '#ef4444' },
  { name: 'Mambatangan', lat: 8.421, lng: 124.84, count: 63, tone: '#dc2626' },
  { name: 'Lingion', lat: 8.338, lng: 124.78, count: 41, tone: '#f59e0b' },
  { name: 'Lunocan', lat: 8.305, lng: 124.83, count: 32, tone: '#ef4444' },
  { name: 'Maluko', lat: 8.355, lng: 124.75, count: 40, tone: '#f97316' },
  { name: 'Mampayag', lat: 8.395, lng: 124.76, count: 49, tone: '#ef4444' },
  { name: 'Minsuro', lat: 8.435, lng: 124.78, count: 55, tone: '#dc2626' },
  { name: 'Mantibugao', lat: 8.318, lng: 124.9, count: 33, tone: '#f97316' },
  { name: 'Tankulan (Pob.)', lat: 8.379, lng: 124.85, count: 73, tone: '#b91c1c' },
  { name: 'San Miguel', lat: 8.29, lng: 124.82, count: 44, tone: '#ef4444' },
  { name: 'Sankanan', lat: 8.298, lng: 124.72, count: 31, tone: '#ec4899' },
  { name: 'Santiago', lat: 8.425, lng: 124.93, count: 52, tone: '#f97316' },
  { name: 'Santo Niño', lat: 8.44, lng: 124.87, count: 64, tone: '#ef4444' },
  { name: 'Ticala', lat: 8.323, lng: 124.77, count: 43, tone: '#f59e0b' },
] as const

export default function DonorDashboard({
  email,
  profile,
}: {
  email: string
  profile: DonorProfile
}) {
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
                <p className="text-sm text-gray-600">Blood type</p>
                <p className="mt-2 text-2xl font-bold text-red-700">O+</p>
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
                <span className="mb-1 block text-sm font-medium text-gray-700">Blood type</span>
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
                <span className="mb-1 block text-sm font-medium text-gray-700">Blood type</span>
                <select
                  name="blood_type"
                  defaultValue={profile.blood_type}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2.5 outline-none focus:border-red-500"
                >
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
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                    <option value="critical">Critical</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Hospital</span>
                  <input name="hospital" required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
                </label>
                <label className="block md:col-span-2">
                  <span className="mb-1 block text-sm font-medium text-gray-700">Barangay / location</span>
                  <input name="barangay" defaultValue={profile.barangay} required className="w-full rounded-xl border border-gray-300 px-3 py-2.5" />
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
                Manolo Fortich coverage
              </h2>
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gradient-to-br from-red-50 via-white to-gray-50 p-3 sm:p-4">
              <div className="h-[420px] overflow-hidden rounded-2xl border border-red-200 bg-white">
                <MapContainer
                  center={[8.37, 124.87]}
                  zoom={12}
                  scrollWheelZoom
                  className="h-full w-full"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />

                  {barangayCoverage.map((area) => (
                    <CircleMarker
                      key={area.name}
                      center={[area.lat, area.lng]}
                      radius={Math.max(8, Math.min(18, area.count / 4))}
                      pathOptions={{
                        color: area.tone,
                        fillColor: area.tone,
                        fillOpacity: 0.75,
                        weight: 2,
                      }}
                    >
                      <Popup>
                        <div className="min-w-[140px] text-sm text-gray-700">
                          <p className="font-semibold text-gray-900">{area.name}</p>
                          <p className="mt-1 text-red-600">{area.count} active donor(s)</p>
                        </div>
                      </Popup>
                    </CircleMarker>
                  ))}
                </MapContainer>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { label: 'High priority', color: 'bg-red-700' },
                { label: 'Active area', color: 'bg-red-500' },
                { label: 'Regional cluster', color: 'bg-orange-500' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                  <span className="text-xs font-medium text-gray-700">{item.label}</span>
                </div>
              ))}
            </div>

          </div>
        )}

      </section>
    </div>
  )
}
