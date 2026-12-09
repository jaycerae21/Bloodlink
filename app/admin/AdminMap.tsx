'use client'

import { AlertCircle, MapPin, Users } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { SkeletonMap } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'

const AdminLeafletMap = dynamic(
  () => import('@/app/admin/AdminLeafletMap'),
  {
    ssr: false,
    loading: () => (
      <SkeletonMap
        heightClass="h-[420px]"
        label="Loading barangay coverage map..."
      />
    ),
  },
)

const barangayCoverage = [
  { name: 'Agusan Canyon', lat: 8.347, lng: 124.89, tone: '#B22222' },
  { name: 'Alae', lat: 8.412, lng: 124.886, tone: '#FF4500' },
  { name: 'Dahilayan', lat: 8.37, lng: 124.95, tone: '#4682B4' },
  { name: 'Dalirig', lat: 8.39, lng: 124.93, tone: '#B22222' },
  { name: 'Damilag', lat: 8.358, lng: 124.9, tone: '#FF4500' },
  { name: 'Diclum', lat: 8.42, lng: 124.92, tone: '#4682B4' },
  { name: 'Guilang-guilang', lat: 8.39, lng: 124.97, tone: '#B22222' },
  { name: 'Kalugmanan', lat: 8.326, lng: 124.86, tone: '#FF4500' },
  { name: 'Lindaban', lat: 8.35, lng: 124.82, tone: '#B22222' },
  { name: 'Lingion', lat: 8.338, lng: 124.78, tone: '#4682B4' },
  { name: 'Lunocan', lat: 8.305, lng: 124.83, tone: '#B22222' },
  { name: 'Maluko', lat: 8.355, lng: 124.75, tone: '#FF4500' },
  { name: 'Mambatangan', lat: 8.421, lng: 124.84, tone: '#B22222' },
  { name: 'Mampayag', lat: 8.395, lng: 124.76, tone: '#4682B4' },
  { name: 'Mantibugao', lat: 8.318, lng: 124.9, tone: '#FF4500' },
  { name: 'Minsuro', lat: 8.435, lng: 124.78, tone: '#B22222' },
  { name: 'San Miguel', lat: 8.29, lng: 124.82, tone: '#4682B4' },
  { name: 'Sankanan', lat: 8.298, lng: 124.72, tone: '#FF4500' },
  { name: 'Santiago', lat: 8.425, lng: 124.93, tone: '#B22222' },
  { name: 'Sto. Niño', lat: 8.44, lng: 124.87, tone: '#4682B4' },
  { name: 'Tankulan', lat: 8.379, lng: 124.85, tone: '#B22222' },
  { name: 'Ticala', lat: 8.323, lng: 124.77, tone: '#4682B4' },
] as const

type Donor = {
  id: string
  full_name: string | null
  blood_type: string | null
  barangay: string | null
  availability: string | null
  donor_status: string | null
}

export default function AdminMap({ donors, error }: { donors: Donor[]; error: string | null }) {
  const [selectedBarangay, setSelectedBarangay] = useState<string>('Tankulan')
  const selectedArea =
    barangayCoverage.find((area) => area.name === selectedBarangay) ?? barangayCoverage[0]
  const activeDonors = donors.filter((donor) => (donor.donor_status ?? 'active') === 'active')
  const donorsByBarangay = (barangayName: string) =>
    activeDonors.filter(
      (donor) => donor.barangay?.trim().toLowerCase() === barangayName.toLowerCase(),
    )
  const selectedDonors = donorsByBarangay(selectedArea.name)

  const areasWithCounts = barangayCoverage.map((area) => ({
    ...area,
    count: donorsByBarangay(area.name).length,
  }))

  const selectArea = (name: string) => {
    setSelectedBarangay(name)
    document.getElementById('selected-area-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section id="map" className="space-y-6 scroll-mt-6">
      <div className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <SectionLabel>Coverage map</SectionLabel>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-foreground">
            Manolo Fortich donor coverage
          </h1>
          <p className="mt-1 text-sm text-muted">
            Bubble sizes reflect active donor accounts per barangay. Click any marker or card below to inspect donors.
          </p>
        </div>
        <Badge variant="available">{activeDonors.length} total active donors</Badge>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-critical/30 bg-critical/5 px-4 py-3 text-sm text-critical"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Could not load donor profiles: {error}</span>
        </div>
      )}

      {/* Map Bento Card */}
      <Card padding="sm" className="animate-fade-up">
        <AdminLeafletMap
          areas={areasWithCounts}
          selectedName={selectedArea.name}
          selectedCenter={[selectedArea.lat, selectedArea.lng]}
          onSelectArea={selectArea}
        />
      </Card>

      {/* Selected Location Detail Card */}
      <Card
        id="selected-area-details"
        className="animate-fade-up scroll-mt-24"
        style={{ animationDelay: '60ms' }}
      >
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SectionLabel tone="secondary">Selected barangay</SectionLabel>
            <h2 className="mt-1 flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
              <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
              {selectedArea.name}
            </h2>
          </div>
          <Badge variant={selectedDonors.length > 0 ? 'available' : 'neutral'}>
            {selectedDonors.length} active donor{selectedDonors.length === 1 ? '' : 's'}
          </Badge>
        </div>

        <div className="pt-4">
          {selectedDonors.length ? (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {selectedDonors.map((donor) => (
                <div
                  key={donor.id}
                  className="rounded-lg border border-border bg-background p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-foreground">
                      {donor.full_name ?? 'Donor'}
                    </p>
                    <Badge variant="rejected">{donor.blood_type ?? 'Unknown'}</Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {donor.availability ?? 'Availability not set'}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title={`No active donors in ${selectedArea.name}`}
              description="No active donor accounts have selected this barangay yet."
            />
          )}
        </div>
      </Card>

      {/* 22-Barangay Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {areasWithCounts.map((area) => {
          const isSelected = area.name === selectedArea.name

          return (
            <button
              key={area.name}
              type="button"
              onClick={() => selectArea(area.name)}
              className={cn(
                'rounded-lg border p-3.5 text-left transition-all duration-150 cursor-pointer',
                isSelected
                  ? 'border-primary bg-primary/[0.04] ring-1 ring-primary'
                  : 'border-border bg-surface hover:border-border-strong',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">{area.name}</p>
                <Badge variant={area.count > 0 ? 'available' : 'neutral'}>
                  {area.count}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-muted">
                {area.count} active donor{area.count === 1 ? '' : 's'}
              </p>
            </button>
          )
        })}
      </div>
    </section>
  )
}
