'use client'

import { Calendar, RotateCcw } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'
import { requestUrgencyOptions } from '@/app/request-urgency'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Loader, LoadingStatus } from '@/components/ui/Loader'
import { useReportPending } from '@/components/ui/NavigationPendingContext'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { Select } from '@/components/ui/Select'
import { useDelayedPending } from '@/hooks/useDelayedPending'
import { cn } from '@/lib/cn'
import {
  BLOOD_REQUEST_STATUSES,
  BLOOD_TYPES,
} from '@/lib/constants'
import type { DatePreset } from '@/lib/reports'

type DateRangeFilterProps = {
  preset: DatePreset
  fromDate: string
  toDate: string
  bloodType: string
  barangay: string
  hospital: string
  urgency: string
  status: string
  barangays: readonly string[]
  hospitals: readonly string[]
}

const PRESET_OPTIONS: { value: DatePreset; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom' },
]

export function DateRangeFilter({
  preset,
  fromDate,
  toDate,
  bloodType,
  barangay,
  hospital,
  urgency,
  status,
  barangays,
  hospitals,
}: DateRangeFilterProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const showLoader = useDelayedPending(isPending)

  useReportPending(isPending)

  const applyParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString())
    next.delete('page')
    for (const [key, val] of Object.entries(updates)) {
      if (val === null || val === '') {
        next.delete(key)
      } else {
        next.set(key, val)
      }
    }
    const qs = next.toString()
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    })
  }

  const hasCustomFilters =
    preset !== '30d' ||
    Boolean(bloodType || barangay || hospital || urgency || status)

  return (
    <Card className="no-print space-y-4" padding="md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
          <SectionLabel>Date range &amp; filters</SectionLabel>
          {showLoader && <Loader size="xs" />}
          <LoadingStatus active={isPending} message="Updating report filters" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-muted">
            {fromDate} to {toDate}
          </span>
          {hasCustomFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw />}
              onClick={() =>
                startTransition(() => {
                  router.replace(pathname, { scroll: false })
                })
              }
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Date preset buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {PRESET_OPTIONS.map((opt) => {
          const active = preset === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                applyParams(
                  opt.value === 'custom'
                    ? { preset: 'custom', from: fromDate, to: toDate }
                    : { preset: opt.value, from: null, to: null },
                )
              }
              aria-pressed={active}
              className={cn(
                'inline-flex min-h-[44px] items-center rounded-lg border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] transition-colors focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer sm:min-h-[36px]',
                active
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-surface text-foreground hover:border-border-strong hover:bg-surface-muted',
              )}
            >
              {opt.label}
            </button>
          )
        })}

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-2">
            <label className="flex items-center gap-1.5 text-xs text-muted">
              <span>From</span>
              <input
                type="date"
                value={fromDate}
                max={toDate}
                onChange={(event) =>
                  applyParams({
                    preset: 'custom',
                    from: event.target.value,
                    to: toDate,
                  })
                }
                className="min-h-[44px] rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-base text-foreground focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 sm:min-h-[36px] sm:text-xs"
              />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-muted">
              <span>To</span>
              <input
                type="date"
                value={toDate}
                min={fromDate}
                onChange={(event) =>
                  applyParams({
                    preset: 'custom',
                    from: fromDate,
                    to: event.target.value,
                  })
                }
                className="min-h-[44px] rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-base text-foreground focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 sm:min-h-[36px] sm:text-xs"
              />
            </label>
          </div>
        )}
      </div>

      {/* Optional dimension filters */}
      <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-5">
        <Select
          compact
          label="Blood type"
          value={bloodType}
          onChange={(e) => applyParams({ bloodType: e.target.value })}
        >
          <option value="">All blood types</option>
          {BLOOD_TYPES.map((bt) => (
            <option key={bt} value={bt}>
              {bt}
            </option>
          ))}
        </Select>

        <Select
          compact
          label="Barangay"
          value={barangay}
          onChange={(e) => applyParams({ barangay: e.target.value })}
        >
          <option value="">All barangays</option>
          {barangays.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </Select>

        <Select
          compact
          label="Hospital"
          value={hospital}
          onChange={(e) => applyParams({ hospital: e.target.value })}
        >
          <option value="">All hospitals</option>
          {hospitals.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </Select>

        <Select
          compact
          label="Urgency"
          value={urgency}
          onChange={(e) => applyParams({ urgency: e.target.value })}
        >
          <option value="">All urgency levels</option>
          {requestUrgencyOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>

        <Select
          compact
          label="Status"
          value={status}
          onChange={(e) => applyParams({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          {BLOOD_REQUEST_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.charAt(0).toUpperCase() + st.slice(1)}
            </option>
          ))}
        </Select>
      </div>
    </Card>
  )
}
