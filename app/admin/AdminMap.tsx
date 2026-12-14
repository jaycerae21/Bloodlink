'use client'

import { ArrowUpRight, MapPin, Search, Users, X } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { AlertBanner } from '@/components/ui/AlertBanner'
import { Badge } from '@/components/ui/Badge'
import { buttonStyles } from '@/components/ui/button-styles'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { SkeletonMap } from '@/components/ui/Skeleton'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/lib/cn'
import { formatBloodTypeLabel } from '@/lib/constants'

const AdminLeafletMap = dynamic(
  () => import('@/app/admin/AdminLeafletMap'),
  {
    ssr: false,
    loading: () => (
      <SkeletonMap
        heightClass="h-[60dvh] min-h-[320px] max-h-[480px] lg:h-[520px] lg:max-h-none"
        label="Loading barangay coverage map..."
      />
    ),
  },
)

const barangayCoverage = [
  { name: 'Agusan Canyon', lat: 8.347, lng: 124.89 },
  { name: 'Alae', lat: 8.412, lng: 124.886 },
  { name: 'Dahilayan', lat: 8.37, lng: 124.95 },
  { name: 'Dalirig', lat: 8.39, lng: 124.93 },
  { name: 'Damilag', lat: 8.358, lng: 124.9 },
  { name: 'Diclum', lat: 8.42, lng: 124.92 },
  { name: 'Guilang-guilang', lat: 8.39, lng: 124.97 },
  { name: 'Kalugmanan', lat: 8.326, lng: 124.86 },
  { name: 'Lindaban', lat: 8.35, lng: 124.82 },
  { name: 'Lingion', lat: 8.338, lng: 124.78 },
  { name: 'Lunocan', lat: 8.305, lng: 124.83 },
  { name: 'Maluko', lat: 8.355, lng: 124.75 },
  { name: 'Mambatangan', lat: 8.421, lng: 124.84 },
  { name: 'Mampayag', lat: 8.395, lng: 124.76 },
  { name: 'Mantibugao', lat: 8.318, lng: 124.9 },
  { name: 'Minsuro', lat: 8.435, lng: 124.78 },
  { name: 'San Miguel', lat: 8.29, lng: 124.82 },
  { name: 'Sankanan', lat: 8.298, lng: 124.72 },
  { name: 'Santiago', lat: 8.425, lng: 124.93 },
  { name: 'Sto. Niño', lat: 8.44, lng: 124.87 },
  { name: 'Tankulan', lat: 8.379, lng: 124.85 },
  { name: 'Ticala', lat: 8.323, lng: 124.77 },
] as const

type Donor = {
  id: string
  full_name: string | null
  blood_type: string | null
  barangay: string | null
  availability: string | null
  donor_status: string | null
}

export default function AdminMap({
  donors,
  error,
}: {
  donors: Donor[]
  error: string | null
}) {
  const [selectedBarangay, setSelectedBarangay] = useState<string>('Tankulan')
  const [focusTick, setFocusTick] = useState<number>(0)
  const [panelQuery, setPanelQuery] = useState<string>('')

  const activeDonors = useMemo(
    () => donors.filter((donor) => (donor.donor_status ?? 'active') === 'active'),
    [donors],
  )

  const areasWithCounts = useMemo(() => {
    return barangayCoverage.map((area) => {
      const matched = activeDonors.filter(
        (donor) => donor.barangay?.trim().toLowerCase() === area.name.toLowerCase(),
      )
      const btCounts = new Map<string, number>()
      for (const donor of matched) {
        const bt = formatBloodTypeLabel(donor.blood_type)
        btCounts.set(bt, (btCounts.get(bt) ?? 0) + 1)
      }
      const bloodTypes = Array.from(btCounts.entries()).map(([bloodType, count]) => ({
        bloodType,
        count,
      }))
      return {
        ...area,
        count: matched.length,
        bloodTypes,
        donors: matched,
      }
    })
  }, [activeDonors])

  const selectedArea =
    areasWithCounts.find((area) => area.name === selectedBarangay) ??
    areasWithCounts[0]

  const filteredSelectedDonors = useMemo(() => {
    const q = panelQuery.trim().toLowerCase()
    if (!q) return selectedArea.donors
    return selectedArea.donors.filter((donor) => {
      const name = (donor.full_name ?? '').toLowerCase()
      const bloodType = formatBloodTypeLabel(donor.blood_type).toLowerCase()
      const rawBloodType = (donor.blood_type ?? '').toLowerCase()
      const avail = (donor.availability ?? '').toLowerCase()
      return (
        name.includes(q) ||
        bloodType.includes(q) ||
        rawBloodType.includes(q) ||
        avail.includes(q)
      )
    })
  }, [selectedArea.donors, panelQuery])

  const filteredAreas = useMemo(() => {
    const q = panelQuery.trim().toLowerCase()
    if (!q) return areasWithCounts
    return areasWithCounts.filter(
      (area) =>
        area.name.toLowerCase().includes(q) ||
        area.donors.some(
          (d) =>
            (d.full_name ?? '').toLowerCase().includes(q) ||
            formatBloodTypeLabel(d.blood_type).toLowerCase().includes(q) ||
            (d.blood_type ?? '').toLowerCase().includes(q),
        ),
    )
  }, [areasWithCounts, panelQuery])

  const selectArea = (name: string) => {
    setSelectedBarangay(name)
    setFocusTick((tick) => tick + 1)
  }

  return (
    <section id="map" className="space-y-6 scroll-mt-6">
      <PageHeader
        eyebrow="Coverage map"
        title="Manolo Fortich donor coverage"
        description="Inspect verified active donor counts per barangay. Click any marker, dropdown option, or barangay tile to pan and sync."
        actions={
          <StatusBadge
            status="active"
            label={`${activeDonors.length} verified active`}
          />
        }
      />

      {error && (
        <AlertBanner variant="error">
          Could not load donor profiles: {error}
        </AlertBanner>
      )}

      {/* Bento Grid: Map + Selected Barangay Side Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Map + Legend */}
        <Card padding="sm" className="animate-fade-up space-y-3 lg:col-span-8">
          <AdminLeafletMap
            areas={areasWithCounts}
            selectedName={selectedArea.name}
            selectedCenter={[selectedArea.lat, selectedArea.lng]}
            focusTick={focusTick}
            onSelectArea={selectArea}
          />

          {/* Clear Color & Radius Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted">
              Donor count scale
            </span>
            <div className="flex flex-wrap items-center gap-4 text-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full border border-secondary bg-secondary/35" />
                <span>0</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded-full bg-secondary" />
                <span>1–2</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-4 w-4 rounded-full bg-accent" />
                <span>3–5</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-5 w-5 rounded-full bg-primary" />
                <span>6+</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-4 w-4 rounded-full border-2 border-foreground bg-surface" />
                <span>Selected</span>
              </span>
            </div>
          </div>
        </Card>

        {/* Synced Side Panel */}
        <Card
          id="selected-area-details"
          padding="md"
          className="animate-fade-up flex flex-col gap-4 lg:col-span-4 lg:h-[600px]"
          style={{ animationDelay: '60ms' }}
        >
          <CardHeader className="pb-3">
            <div className="min-w-0">
              <SectionLabel tone="secondary">Selected barangay</SectionLabel>
              <h2 className="mt-1 flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
                <MapPin className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{selectedArea.name}</span>
              </h2>
            </div>
            <Badge variant={selectedArea.count > 0 ? 'available' : 'neutral'}>
              <span className="font-mono tabular-nums">{selectedArea.count}</span> active
            </Badge>
          </CardHeader>

          <div className="space-y-3">
            <Select
              compact
              label="Jump to barangay"
              value={selectedArea.name}
              onChange={(event) => selectArea(event.target.value)}
            >
              {areasWithCounts.map((area) => (
                <option key={area.name} value={area.name}>
                  {area.name} ({area.count})
                </option>
              ))}
            </Select>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={panelQuery}
                onChange={(event) => setPanelQuery(event.target.value)}
                placeholder="Filter donors or barangay..."
                aria-label="Filter active donors or barangays"
                className="min-h-[44px] w-full rounded-lg border border-border-strong bg-surface py-2 pl-9 pr-9 text-base text-foreground placeholder:text-muted-subtle transition-[border-color,box-shadow] focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 sm:min-h-[38px] sm:text-sm [&::-webkit-search-cancel-button]:hidden"
              />
              {panelQuery && (
                <button
                  type="button"
                  onClick={() => setPanelQuery('')}
                  aria-label="Clear map filter"
                  className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {filteredSelectedDonors.length > 0 ? (
              <div className="space-y-2">
                {filteredSelectedDonors.map((donor) => (
                  <div
                    key={donor.id}
                    className="rounded-lg border border-border bg-background p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {donor.full_name ?? 'Donor'}
                      </p>
                      <Badge variant="rejected" className="shrink-0">
                        {formatBloodTypeLabel(donor.blood_type)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {donor.availability ?? 'Availability not set'}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Users className="h-5 w-5" aria-hidden="true" />}
                title={
                  panelQuery
                    ? `No matching donors in ${selectedArea.name}`
                    : `No active donors in ${selectedArea.name}`
                }
                description={
                  panelQuery
                    ? 'Clear the filter or choose another barangay.'
                    : 'No active donor accounts have registered this barangay yet.'
                }
              />
            )}
          </div>

          <div className="border-t border-border pt-3">
            <Link
              href={`/admin/donors?q=${encodeURIComponent(selectedArea.name)}`}
              className={buttonStyles({
                variant: 'outline',
                size: 'sm',
                className: 'w-full',
              })}
            >
              <span>View in Donors directory</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </div>

      {/* 22-Barangay Quick-Pick Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <SectionLabel>All 22 barangays</SectionLabel>
          <span className="font-mono text-xs text-muted">
            Showing {filteredAreas.length} of {areasWithCounts.length}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredAreas.map((area) => {
            const isSelected = area.name === selectedArea.name

            return (
              <button
                key={area.name}
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectArea(area.name)}
                className={cn(
                  'min-h-[44px] rounded-lg border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer',
                  isSelected
                    ? 'border-primary bg-primary/[0.04] ring-1 ring-primary'
                    : 'border-border bg-surface hover:border-border-strong',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {area.name}
                  </p>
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
      </div>
    </section>
  )
}
