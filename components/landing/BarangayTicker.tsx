'use client'

import { barangays } from '@/app/barangays'
import { usePrefersReducedMotion } from '@/components/landing/useRevealOnce'

export function BarangayTicker() {
  const reducedMotion = usePrefersReducedMotion()

  return (
    <section
      aria-label={`Serving all ${barangays.length} barangays in Manolo Fortich`}
      className="border-y border-border bg-surface py-5"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            Serving all {barangays.length} barangays
          </p>
          <p className="text-xs text-muted">Manolo Fortich, Bukidnon</p>
        </div>

        {reducedMotion ? (
          <div className="flex flex-wrap gap-2">
            {barangays.map((name) => (
              <span
                key={name}
                className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground"
              >
                {name}
              </span>
            ))}
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Covered barangays list"
            className="barangay-ticker-viewport relative overflow-hidden rounded-lg border border-border bg-background py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
          >
            <p className="sr-only">{barangays.join(', ')}</p>
            <div aria-hidden="true" className="barangay-ticker-track flex w-max items-center gap-3">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex shrink-0 items-center gap-3 pr-3">
                  {barangays.map((name) => (
                    <span
                      key={`${dup}-${name}`}
                      className="inline-flex shrink-0 items-center gap-2 rounded-md border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      {name}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
