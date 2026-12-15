import Image from 'next/image'
import { barangays } from '@/app/barangays'
import { DONATION_SITES } from '@/app/donation-sites'
import { hospitals } from '@/app/hospitals'
import { CountUpNumber } from '@/components/landing/CountUpNumber'
import { Card } from '@/components/ui/Card'
import { SectionLabel } from '@/components/ui/SectionLabel'

export function HeroBento() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:col-span-5">
      {/* Brand Artwork Tile (separate clipped tile, zero text overlaid) */}
      <div
        className="animate-fade-up col-span-2 relative aspect-[16/9] min-h-[196px] overflow-hidden rounded-lg border border-border bg-brand-art shadow-xs sm:min-h-[216px]"
        aria-hidden="true"
      >
        <Image
          src="/auth-grid-bg.png"
          alt=""
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 42vw"
          className="pointer-events-none select-none object-cover object-[100%_34%]"
        />
      </div>

      {/* Coverage Tile (solid #B22222) */}
      <Card
        interactive
        className="animate-fade-up border-primary bg-primary text-white"
        style={{ animationDelay: '50ms' }}
      >
        <SectionLabel tone="white">Coverage</SectionLabel>
        <p className="mt-2.5 font-display text-4xl font-extrabold tabular-nums tracking-[-0.03em]">
          <CountUpNumber target={barangays.length} />
        </p>
        <p className="mt-1 text-xs font-medium text-white">Barangays covered</p>
      </Card>

      {/* Privacy Tile (#00CED1 surface with dark #062E2F ink for WCAG AAA contrast) */}
      <Card
        interactive
        className="animate-fade-up border-success-border bg-success text-success-ink"
        style={{ animationDelay: '100ms' }}
      >
        <SectionLabel className="text-success-ink">Privacy</SectionLabel>
        <p className="mt-2.5 font-display text-2xl font-extrabold tracking-[-0.025em]">RA 10173</p>
        <p className="mt-1 text-xs font-medium text-success-ink">Explicit donor consent</p>
      </Card>

      {/* Facilities & Venues Tile (counts from constants, tabular numerals) */}
      <Card
        interactive
        className="animate-fade-up col-span-2 bg-surface"
        style={{ animationDelay: '150ms' }}
      >
        <div className="grid grid-cols-2 gap-4">
          <div>
            <SectionLabel tone="secondary">Hospitals</SectionLabel>
            <p className="mt-2 font-display text-2xl font-extrabold tabular-nums tracking-[-0.025em] text-foreground">
              <CountUpNumber target={hospitals.length} />
            </p>
            <p className="mt-0.5 text-xs text-muted">Partner facilities</p>
          </div>
          <div className="border-l border-border pl-4">
            <SectionLabel>Venues</SectionLabel>
            <p className="mt-2 font-display text-2xl font-extrabold tabular-nums tracking-[-0.025em] text-foreground">
              <CountUpNumber target={DONATION_SITES.length} />
            </p>
            <p className="mt-0.5 text-xs text-muted">Donation sites</p>
          </div>
        </div>
      </Card>
    </div>
  )
}
