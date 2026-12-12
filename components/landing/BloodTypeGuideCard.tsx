'use client'

import { useState } from 'react'
import {
  BLOOD_COMPATIBILITY_GUIDE,
  BLOOD_GUIDE_DISCLAIMER,
  type BloodType,
} from '@/components/landing/landing-content'
import { Card } from '@/components/ui/Card'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { BLOOD_TYPES } from '@/lib/constants'
import { cn } from '@/lib/cn'

export function BloodTypeGuideCard() {
  const [selected, setSelected] = useState<BloodType>('O+')
  const entry = BLOOD_COMPATIBILITY_GUIDE[selected]

  return (
    <Card className="bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionLabel tone="secondary">Blood type guide</SectionLabel>
        <span className="text-xs font-medium text-muted">ABO / Rh red-cell reference</span>
      </div>

      <h3 className="mt-2 text-lg font-bold tracking-tight text-foreground">
        Select a blood type to preview general compatibility
      </h3>

      <div
        role="group"
        aria-label="Select blood type"
        className="mt-4 flex flex-wrap gap-2"
      >
        {BLOOD_TYPES.map((bt) => {
          const isSelected = selected === bt
          return (
            <button
              key={bt}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelected(bt)}
              className={cn(
                'inline-flex min-h-[44px] min-w-[48px] items-center justify-center rounded-lg border px-3 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary cursor-pointer',
                isSelected
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-background text-foreground hover:border-primary/50 hover:bg-surface-muted',
              )}
            >
              {bt}
            </button>
          )
        })}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            {selected} can donate red cells to
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {entry.donateTo.map((t) => (
              <span
                key={t}
                className="rounded-md border border-primary/25 bg-surface px-2.5 py-1 text-xs font-semibold tabular-nums text-primary"
              >
                {t}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            {selected} can receive red cells from
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {entry.receiveFrom.map((t) => (
              <span
                key={t}
                className="rounded-md border border-secondary/30 bg-surface px-2.5 py-1 text-xs font-semibold tabular-nums text-secondary"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-4 text-xs font-medium text-muted">
        {BLOOD_GUIDE_DISCLAIMER}
      </p>
    </Card>
  )
}
