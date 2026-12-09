'use client'

import { Menu } from 'lucide-react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Loader, LoadingStatus } from '@/components/ui/Loader'
import { Logo } from '@/components/ui/Logo'
import {
  NavigationPendingProvider,
  useNavigationPending,
} from '@/components/ui/NavigationPendingContext'
import {
  Sidebar,
  type SidebarNavItem,
  type SidebarUserInfo,
} from '@/components/ui/Sidebar'

type AppShellProps = {
  homeHref: string
  areaTitle: string
  navLabel: string
  items: SidebarNavItem[]
  user: SidebarUserInfo
  children: React.ReactNode
}

function GlobalNavIndicator({ mobile = false }: { mobile?: boolean }) {
  const ctx = useNavigationPending()
  const show = Boolean(ctx?.showHeaderIndicator)
  const active = Boolean(ctx?.isAnyPending)

  if (mobile) {
    return (
      <>
        <LoadingStatus active={active} message="Loading page" />
        {show && (
          <span
            aria-hidden="true"
            className="pointer-events-none inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-2 py-1 text-[11px] font-semibold text-foreground"
          >
            <Loader size="sm" />
            <span className="hidden sm:inline">Loading</span>
          </span>
        )}
      </>
    )
  }

  if (!show) return null

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed right-6 top-3.5 z-30 hidden items-center gap-2 rounded-full border border-border bg-surface/95 px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm backdrop-blur-xs md:inline-flex"
    >
      <Loader size="sm" />
      <span>Loading</span>
    </div>
  )
}

export function AppShell({
  homeHref,
  areaTitle,
  navLabel,
  items,
  user,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)

  return (
    <NavigationPendingProvider>
      <div className="min-h-[100dvh] bg-background text-foreground">
        <Sidebar
          homeHref={homeHref}
          areaTitle={areaTitle}
          navLabel={navLabel}
          items={items}
          user={user}
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
          returnFocusRef={menuButtonRef}
        />

        {/* Desktop global navigation pill (outside content/skeleton area, below sidebar expand z-40) */}
        <GlobalNavIndicator />

        {/* Mobile Compact Sticky Top Bar (< md) */}
        <header
          data-shell-topbar="true"
          className="sticky top-0 z-30 border-b border-border bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur-xs md:hidden"
        >
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link href={homeHref} className="inline-flex shrink-0 items-center">
                <Logo variant="icon" size="sm" priority />
              </Link>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-foreground">
                  {areaTitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <GlobalNavIndicator mobile />
              <Badge variant={user.roleVariant ?? 'neutral'}>{user.roleLabel}</Badge>
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                aria-controls="mobile-nav-drawer"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-secondary"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area — offset by collapsed rail width on md+ so sidebar expansion overlays */}
        <div className="min-w-0 md:pl-[var(--rail-collapsed)] print:pl-0">
          <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </NavigationPendingProvider>
  )
}
