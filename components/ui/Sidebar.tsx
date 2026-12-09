'use client'

import {
  BarChart3,
  CalendarClock,
  ClipboardList,
  History,
  LayoutGrid,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { useFormStatus } from 'react-dom'
import { logout } from '@/app/auth/actions'
import { Badge } from '@/components/ui/Badge'
import { Loader, LoadingStatus } from '@/components/ui/Loader'
import { Logo } from '@/components/ui/Logo'
import { NavLink } from '@/components/ui/NavLink'
import { useDelayedPending } from '@/hooks/useDelayedPending'
import { cn } from '@/lib/cn'

export type SidebarIconName =
  | 'overview'
  | 'requests'
  | 'history'
  | 'reports'
  | 'donors'
  | 'sms'
  | 'map'
  | 'mfa'
  | 'profile'
  | 'availability'
  | 'request'
  | 'my_requests'

export type SidebarNavItem = {
  id: string
  href: string
  label: string
  icon: SidebarIconName
  exact?: boolean
  badgeCount?: number
}

export type SidebarUserInfo = {
  name: string
  email: string
  roleLabel: string
  roleVariant?: 'secondary' | 'available' | 'neutral'
}

type SidebarProps = {
  homeHref: string
  areaTitle: string
  navLabel: string
  items: SidebarNavItem[]
  user: SidebarUserInfo
  mobileOpen: boolean
  onMobileClose: () => void
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>
}

const iconMap: Record<SidebarIconName, React.ComponentType<{ className?: string }>> = {
  overview: LayoutGrid,
  requests: ClipboardList,
  history: History,
  reports: BarChart3,
  donors: Users,
  sms: MessageSquare,
  map: Map,
  mfa: ShieldCheck,
  profile: UserCheck,
  availability: CalendarClock,
  request: Send,
  my_requests: ClipboardList,
}

function subscribeFineHover(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function getFineHoverSnapshot() {
  if (typeof window === 'undefined' || !window.matchMedia) return true
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

function isItemActive(
  item: SidebarNavItem,
  pathname: string,
  searchParamsString: string,
): boolean {
  const [itemPath, itemQuery] = item.href.split('?')

  if (itemQuery) {
    if (pathname !== itemPath) return false
    const targetParams = new URLSearchParams(itemQuery)
    const currentParams = new URLSearchParams(searchParamsString)
    for (const [k, v] of targetParams.entries()) {
      if (currentParams.get(k) !== v) return false
    }
    return true
  }

  if (item.exact) {
    if (pathname !== itemPath) return false
    if (itemPath === '/dashboard') {
      const currentTab = new URLSearchParams(searchParamsString).get('tab')
      return !currentTab || currentTab === 'overview'
    }
    return true
  }

  return pathname === itemPath || pathname.startsWith(`${itemPath}/`)
}

function SidebarNavList({
  items,
  expanded,
  showTooltips,
  onNavigate,
}: {
  items: SidebarNavItem[]
  expanded: boolean
  showTooltips: boolean
  onNavigate?: () => void
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const searchString = searchParams.toString()

  return (
    <ul className="space-y-1 px-2">
      {items.map((item) => {
        const Icon = iconMap[item.icon]
        const active = isItemActive(item, pathname, searchString)

        return (
          <li key={item.id} className="relative">
            <NavLink
              href={item.href}
              label={item.label}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              aria-label={!expanded ? item.label : undefined}
              className={cn(
                'group/item relative flex min-h-[44px] items-center rounded-lg border-l-[3px] px-2.5 py-2 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
                active
                  ? 'border-primary bg-primary/10 font-semibold text-primary'
                  : 'border-transparent font-medium text-foreground hover:bg-surface-muted',
              )}
            >
              {({ showLoader }) => (
                <>
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                    {showLoader ? (
                      <Loader size="xs" />
                    ) : (
                      <Icon
                        className={cn(
                          'h-5 w-5 shrink-0 transition-colors',
                          active
                            ? 'text-primary'
                            : 'text-muted group-hover/item:text-foreground',
                        )}
                        aria-hidden="true"
                      />
                    )}
                  </span>

                  <span
                    className={cn(
                      'ml-3 flex min-w-0 flex-1 items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-[opacity,transform] duration-200 ease-out',
                      expanded
                        ? 'translate-x-0 opacity-100'
                        : 'pointer-events-none w-0 -translate-x-1 opacity-0',
                    )}
                  >
                    <span className="truncate">{item.label}</span>
                    {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                      <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                        {item.badgeCount}
                      </span>
                    )}
                  </span>

                  {/* Tooltip when collapsed on desktop */}
                  {showTooltips && !expanded && (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
                    >
                      {item.label}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}

function SidebarLogoutButton({
  variant,
  expanded,
  showTooltip,
}: {
  variant: 'rail' | 'drawer'
  expanded?: boolean
  showTooltip?: boolean
}) {
  const { pending } = useFormStatus()
  const showLoader = useDelayedPending(pending, 120, 400)

  if (variant === 'drawer') {
    return (
      <>
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending || undefined}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-secondary disabled:opacity-60 cursor-pointer"
        >
          {showLoader ? (
            <Loader size="xs" />
          ) : (
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{pending ? 'Logging out...' : 'Log out'}</span>
        </button>
        <LoadingStatus active={pending} message="Logging out" />
      </>
    )
  }

  return (
    <>
      <button
        type="submit"
        disabled={pending}
        aria-label="Log out"
        aria-busy={pending || undefined}
        className="group/item relative flex min-h-[44px] w-full items-center rounded-lg px-2.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-60 cursor-pointer"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center">
          {showLoader ? (
            <Loader size="xs" />
          ) : (
            <LogOut className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          )}
        </span>
        <span
          className={cn(
            'ml-3 overflow-hidden whitespace-nowrap transition-[opacity,transform] duration-200 ease-out',
            expanded
              ? 'translate-x-0 opacity-100'
              : 'pointer-events-none w-0 -translate-x-1 opacity-0',
          )}
        >
          {pending ? 'Logging out...' : 'Log out'}
        </span>

        {showTooltip && !expanded && (
          <span
            role="tooltip"
            className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
          >
            Log out
          </span>
        )}
      </button>
      <LoadingStatus active={pending} message="Logging out" />
    </>
  )
}

export function Sidebar({
  homeHref,
  areaTitle,
  navLabel,
  items,
  user,
  mobileOpen,
  onMobileClose,
  returnFocusRef,
}: SidebarProps) {
  const hasFineHover = useSyncExternalStore(
    subscribeFineHover,
    getFineHoverSnapshot,
    () => true,
  )

  const [hovered, setHovered] = useState(false)
  const [focusedWithin, setFocusedWithin] = useState(false)
  const [touchExpanded, setTouchExpanded] = useState(false)

  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const desktopAsideRef = useRef<HTMLElement | null>(null)
  const mobileDrawerRef = useRef<HTMLElement | null>(null)
  const touchStartXRef = useRef<number | null>(null)

  const desktopExpanded = hasFineHover ? hovered || focusedWithin : touchExpanded

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }, [])

  const handleMouseEnter = () => {
    if (!hasFineHover) return
    clearHoverTimer()
    hoverTimerRef.current = setTimeout(() => {
      setHovered(true)
    }, 100)
  }

  const handleMouseLeave = () => {
    clearHoverTimer()
    setHovered(false)
  }

  const handleFocusCapture = () => {
    if (hasFineHover) setFocusedWithin(true)
  }

  const handleBlurCapture = (event: React.FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget as Node | null
    if (!desktopAsideRef.current?.contains(nextTarget)) {
      setFocusedWithin(false)
    }
  }

  useEffect(() => clearHoverTimer, [clearHoverTimer])

  // Escape closes mobile drawer and tablet touch overlay
  useEffect(() => {
    if (!mobileOpen && !touchExpanded) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (mobileOpen) {
          onMobileClose()
          returnFocusRef?.current?.focus()
        }
        if (touchExpanded) {
          setTouchExpanded(false)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen, touchExpanded, onMobileClose, returnFocusRef])

  // Body scroll lock & focus trapping for mobile drawer
  useEffect(() => {
    if (!mobileOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const drawerEl = mobileDrawerRef.current
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

    const focusTimer = setTimeout(() => {
      const firstFocusable = drawerEl?.querySelector<HTMLElement>(focusableSelector)
      firstFocusable?.focus()
    }, 20)

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !drawerEl) return
      const focusables = Array.from(
        drawerEl.querySelectorAll<HTMLElement>(focusableSelector),
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', trapFocus)
    return () => {
      clearTimeout(focusTimer)
      window.removeEventListener('keydown', trapFocus)
      document.body.style.overflow = previousOverflow
    }
  }, [mobileOpen])

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    touchStartXRef.current = event.touches[0].clientX
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    if (touchStartXRef.current === null) return
    const dx = event.changedTouches[0].clientX - touchStartXRef.current
    touchStartXRef.current = null
    if (dx < -56) {
      onMobileClose()
      returnFocusRef?.current?.focus()
    }
  }

  return (
    <>
      {/* Tablet touch backdrop when rail is expanded via tap */}
      {!hasFineHover && touchExpanded && (
        <div
          aria-hidden="true"
          onClick={() => setTouchExpanded(false)}
          className="fixed inset-0 z-30 hidden bg-foreground/25 backdrop-blur-[1px] md:block"
        />
      )}

      {/* Desktop & Tablet Fixed Collapsible Rail */}
      <aside
        ref={desktopAsideRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        aria-label={areaTitle}
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden h-[100dvh] flex-col border-r border-border bg-surface transition-[width,box-shadow] duration-200 ease-out md:flex',
          desktopExpanded
            ? 'w-[240px] shadow-[6px_0_24px_rgba(17,17,17,0.08)]'
            : 'w-[64px]',
        )}
      >
        {/* Top Logo + Touch Rail Toggle */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-3.5">
          <Link
            href={homeHref}
            aria-label={`BloodLink ${areaTitle}`}
            className="flex min-h-[44px] min-w-[36px] items-center overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
          >
            {desktopExpanded ? (
              <Logo variant="full" size="sm" priority />
            ) : (
              <Logo variant="icon" size="sm" priority />
            )}
          </Link>

          {!hasFineHover && (
            <button
              type="button"
              onClick={() => setTouchExpanded((prev) => !prev)}
              aria-label={touchExpanded ? 'Collapse navigation' : 'Expand navigation'}
              aria-expanded={touchExpanded}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-secondary"
            >
              {touchExpanded ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Middle Scrollable Nav */}
        <nav
          aria-label={navLabel}
          className="no-scrollbar flex-1 overflow-y-auto overflow-x-visible py-3"
        >
          <Suspense fallback={null}>
            <SidebarNavList
              items={items}
              expanded={desktopExpanded}
              showTooltips={hasFineHover}
              onNavigate={() => setTouchExpanded(false)}
            />
          </Suspense>
        </nav>

        {/* Pinned Footer (User + Logout Form) */}
        <div className="shrink-0 border-t border-border bg-surface p-2.5">
          <div
            className={cn(
              'overflow-hidden px-1.5 transition-all duration-200',
              desktopExpanded ? 'mb-2.5 max-h-24 opacity-100' : 'mb-0 max-h-0 opacity-0',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-foreground">
                {user.name}
              </p>
              <Badge variant={user.roleVariant ?? 'neutral'}>{user.roleLabel}</Badge>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-muted">{user.email}</p>
          </div>

          <form action={logout}>
            <SidebarLogoutButton
              variant="rail"
              expanded={desktopExpanded}
              showTooltip={hasFineHover}
            />
          </form>
        </div>
      </aside>

      {/* Mobile Off-Canvas Drawer (< md) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            aria-hidden="true"
            onClick={() => {
              onMobileClose()
              returnFocusRef?.current?.focus()
            }}
            className="fixed inset-0 bg-foreground/40 backdrop-blur-[1px]"
          />

          <aside
            id="mobile-nav-drawer"
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={areaTitle}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="fixed inset-y-0 left-0 flex h-[100dvh] w-[min(280px,85vw)] flex-col border-r border-border bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
              <Link
                href={homeHref}
                onClick={onMobileClose}
                className="inline-flex min-h-[44px] items-center"
              >
                <Logo variant="full" size="sm" priority />
              </Link>
              <button
                type="button"
                onClick={() => {
                  onMobileClose()
                  returnFocusRef?.current?.focus()
                }}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-secondary"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label={navLabel} className="no-scrollbar flex-1 overflow-y-auto py-3">
              <Suspense fallback={null}>
                <SidebarNavList
                  items={items}
                  expanded
                  showTooltips={false}
                  onNavigate={onMobileClose}
                />
              </Suspense>
            </nav>

            <div className="shrink-0 space-y-3 border-t border-border bg-surface p-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user.name}
                  </p>
                  <Badge variant={user.roleVariant ?? 'neutral'}>{user.roleLabel}</Badge>
                </div>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <form action={logout}>
                <SidebarLogoutButton variant="drawer" />
              </form>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
