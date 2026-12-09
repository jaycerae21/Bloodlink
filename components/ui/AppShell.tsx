'use client'

import { Menu } from 'lucide-react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { CenteredScreenLoader } from '@/components/ui/Loader'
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

function GlobalCenteredLoader() {
  const ctx = useNavigationPending()
  return (
    <CenteredScreenLoader
      visible={Boolean(ctx?.showGlobalLoader)}
      active={Boolean(ctx?.isAnyPending)}
      message="Loading"
      withSidebarOffset
    />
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

        {/* Screen-centered transparent navigation loader (above skeletons, below sidebar overlay/drawers) */}
        <GlobalCenteredLoader />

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
