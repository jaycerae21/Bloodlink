'use client'

import { Card } from '@/components/ui/Card'
import { HOW_IT_WORKS_STEPS } from '@/components/landing/landing-content'
import { useRevealOnce } from '@/components/landing/useRevealOnce'
import { cn } from '@/lib/cn'

export function HowItWorksSequence() {
  const { ref, revealed, reducedMotion } = useRevealOnce<HTMLDivElement>()

  return (
    <div ref={ref} className="relative mt-8">
      {/* Horizontal connecting line (desktop/tablet md+) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[16.66%] right-[16.66%] top-6 hidden h-px overflow-hidden bg-border md:block"
      >
        <div
          className={cn(
            'h-full w-full origin-left bg-primary transition-transform duration-700 ease-out motion-reduce:transition-none',
            revealed ? 'scale-x-100' : 'scale-x-0',
          )}
        />
      </div>

      {/* Vertical connecting line (mobile < md) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 left-6 top-6 w-px overflow-hidden bg-border md:hidden"
      >
        <div
          className={cn(
            'h-full w-full origin-top bg-primary transition-transform duration-700 ease-out motion-reduce:transition-none',
            revealed ? 'scale-y-100' : 'scale-y-0',
          )}
        />
      </div>

      <ol className="relative grid gap-6 md:grid-cols-3 md:gap-8">
        {HOW_IT_WORKS_STEPS.map((item, idx) => (
          <li
            key={item.step}
            className={cn(
              'relative pl-14 md:pl-0 md:pt-0 transition-transform duration-500 ease-out motion-reduce:transition-none',
              revealed ? 'translate-y-0' : 'translate-y-2',
            )}
            style={
              reducedMotion
                ? undefined
                : { transitionDelay: `${idx * 55}ms` }
            }
          >
            {/* Step badge anchored to connecting line */}
            <div className="absolute left-0 top-0 z-10 flex h-12 w-12 items-center justify-center rounded-lg border border-primary/25 bg-surface text-base font-bold tabular-nums text-primary shadow-xs md:static md:mb-5">
              {item.step}
            </div>

            <Card className="h-full bg-surface" interactive>
              <h3 className="text-base font-semibold tracking-tight text-foreground">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted text-pretty">
                {item.body}
              </p>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  )
}
