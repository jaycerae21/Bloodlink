'use client'

import { useEffect, useState } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'

const barangayCoverage = [
  { name: 'Agusan Canyon', lat: 8.347, lng: 124.89, tone: '#dc2626' },
  { name: 'Alae', lat: 8.412, lng: 124.886, tone: '#ef4444' },
  { name: 'Dahilayan', lat: 8.37, lng: 124.95, tone: '#f97316' },
  { name: 'Dalirig', lat: 8.39, lng: 124.93, tone: '#ef4444' },
  { name: 'Damilag', lat: 8.358, lng: 124.9, tone: '#f97316' },
  { name: 'Dicklum', lat: 8.42, lng: 124.92, tone: '#f59e0b' },
  { name: 'Guilang-guilang', lat: 8.39, lng: 124.97, tone: '#ef4444' },
  { name: 'Kalugmanan', lat: 8.326, lng: 124.86, tone: '#f97316' },
  { name: 'Lindaban', lat: 8.35, lng: 124.82, tone: '#dc2626' },
  { name: 'Kihari', lat: 8.292, lng: 124.95, tone: '#ef4444' },
  { name: 'Gabuc', lat: 8.31, lng: 124.87, tone: '#f97316' },
  { name: 'Mangima', lat: 8.392, lng: 124.79, tone: '#ef4444' },
  { name: 'Mambatangan', lat: 8.421, lng: 124.84, tone: '#dc2626' },
  { name: 'Lingion', lat: 8.338, lng: 124.78, tone: '#f59e0b' },
  { name: 'Lunocan', lat: 8.305, lng: 124.83, tone: '#ef4444' },
  { name: 'Maluko', lat: 8.355, lng: 124.75, tone: '#f97316' },
  { name: 'Mampayag', lat: 8.395, lng: 124.76, tone: '#ef4444' },
  { name: 'Minsuro', lat: 8.435, lng: 124.78, tone: '#dc2626' },
  { name: 'Mantibugao', lat: 8.318, lng: 124.9, tone: '#f97316' },
  { name: 'Tankulan (Pob.)', lat: 8.379, lng: 124.85, tone: '#b91c1c' },
  { name: 'San Miguel', lat: 8.29, lng: 124.82, tone: '#ef4444' },
  { name: 'Sankanan', lat: 8.298, lng: 124.72, tone: '#ec4899' },
  { name: 'Santiago', lat: 8.425, lng: 124.93, tone: '#f97316' },
  { name: 'Santo Niño', lat: 8.44, lng: 124.87, tone: '#ef4444' },
  { name: 'Ticala', lat: 8.323, lng: 124.77, tone: '#f59e0b' },
] as const

type Donor = {
  id: string
  full_name: string | null
  blood_type: string | null
  barangay: string | null
  availability: string | null
  donor_status: string | null
}

function MapFocus({ center }: { center: [number, number] }) {
  const map = useMap()

  useEffect(() => {
    map.flyTo(center, 13)
  }, [center, map])

  return null
}

export default function AdminMap({ donors, error }: { donors: Donor[]; error: string | null }) {
  const [selectedBarangay, setSelectedBarangay] = useState<string>('Tankulan (Pob.)')
  const selectedArea = barangayCoverage.find((area) => area.name === selectedBarangay) ?? barangayCoverage[0]
  const activeDonors = donors.filter((donor) => (donor.donor_status ?? 'active') === 'active')
  const donorsByBarangay = (barangayName: string) =>
    activeDonors.filter((donor) => donor.barangay?.trim().toLowerCase() === barangayName.toLowerCase())
  const selectedDonors = donorsByBarangay(selectedArea.name)

  const selectArea = (name: string) => {
    setSelectedBarangay(name)
    document.getElementById('selected-area-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section id="map" className="mt-8 scroll-mt-6">
      <div className="mb-4">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">Coverage map</p>
        <h2 className="mt-1 text-xl font-bold">Manolo Fortich donor coverage</h2>
        <p className="mt-1 text-sm text-gray-500">Bubble counts show active donor accounts by their selected barangay.</p>
      </div>

      {error && <p className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">Could not load donor profiles: {error}</p>}

      <div className="overflow-hidden rounded-xl border border-red-200 bg-white p-3 shadow-sm">
        <div className="h-[420px] overflow-hidden rounded-lg">
          <MapContainer center={[8.37, 124.87]} zoom={12} scrollWheelZoom className="h-full w-full">
            <MapFocus center={[selectedArea.lat, selectedArea.lng]} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {barangayCoverage.map((area) => {
              const count = donorsByBarangay(area.name).length
              const isSelected = area.name === selectedArea.name

              return (
                <CircleMarker
                  key={area.name}
                  center={[area.lat, area.lng]}
                  radius={Math.max(8, Math.min(20, 8 + count * 2))}
                  pathOptions={{
                    color: isSelected ? '#111827' : area.tone,
                    fillColor: area.tone,
                    fillOpacity: isSelected ? 1 : 0.75,
                    weight: isSelected ? 3 : 2,
                  }}
                  eventHandlers={{ click: () => selectArea(area.name) }}
                >
                  <Popup>
                    <button type="button" onClick={() => selectArea(area.name)} className="text-left">
                      <p className="font-semibold text-gray-900">{area.name}</p>
                      <p className="text-red-600">{count} active donor(s)</p>
                    </button>
                  </Popup>
                </CircleMarker>
              )
            })}
          </MapContainer>
        </div>
      </div>

      <div id="selected-area-details" className="mt-5 scroll-mt-6 rounded-xl border border-red-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-600">Selected location</p>
            <h3 className="mt-1 text-2xl font-bold">{selectedArea.name}</h3>
          </div>
          <span className="inline-flex items-center rounded-full bg-red-100 px-3 py-1 text-sm font-semibold text-red-700">
            {selectedDonors.length} active donor{selectedDonors.length === 1 ? '' : 's'}
          </span>
        </div>

        {selectedDonors.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {selectedDonors.map((donor) => (
              <div key={donor.id} className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium text-gray-900">{donor.full_name ?? 'Donor'}</p>
                  <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-700">
                    {donor.blood_type ?? 'Blood type not set'}
                  </span>
                </div>
                <p className="mt-2 text-xs text-gray-600">{donor.availability ?? 'Availability not set'}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
            No active donor accounts have selected this barangay yet.
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {barangayCoverage.map((area) => {
          const count = donorsByBarangay(area.name).length

          return (
            <button
              key={area.name}
              type="button"
              onClick={() => selectArea(area.name)}
              className={`rounded-xl border p-3 text-left shadow-sm transition ${
                area.name === selectedArea.name ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-white hover:border-red-200 hover:bg-red-50/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-gray-800">{area.name}</p>
                <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                  {count}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-red-600">{count} active donor(s)</p>
            </button>
          )
        })}
      </div>
    </section>
  )
}
