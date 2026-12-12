'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { buttonStyles } from '@/components/ui/button-styles'
import { Logo } from '@/components/ui/Logo'
import { cn } from '@/lib/cn'

const NAV_LINKS = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'who-can-donate', label: 'Who can donate' },
  { id: 'where-to-donate', label: 'Where to donate' },
  { id: 'faq', label: 'FAQ' },
] as const

export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false)
  const [activeId, setActiveId] = useState<string>('')
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const sections = NAV_LINKS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    )
    if (sections.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id)
        }
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.01 },
    )

    sections.forEach((sec) => observer.observe(sec))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    const raf = window.requestAnimationFrame(() => closeButtonRef.current?.focus())
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.cancelAnimationFrame(raf)
    }
  }, [menuOpen])

  const handleAnchorClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    id: string,
  ) => {
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    window.history.replaceState(null, '', `#${id}`)
    setMenuOpen(false)
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-30 bg-background pt-[env(safe-area-inset-top)] transition-colors duration-150',
        scrolled ? 'border-b border-border' : 'border-b border-transparent',
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
        <Link
          href="/"
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
        >
          <Logo variant="full" size="sm" priority />
        </Link>

        {/* Desktop Anchor Nav */}
        <nav aria-label="Section navigation" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const isActive = activeId === item.id
            const handleAnchorClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    id: string,
  ) => {
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    window.history.replaceState(null, '', `#${id}`)
    setMenuOpen(false)
  }

  return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(event) => handleAnchorClick(event, item.id)}
                aria-current={isActive ? 'location' : undefined}
                className={cn(
                  'inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
                  isActive
                    ? 'text-primary font-semibold'
                    : 'text-muted hover:text-foreground',
                )}
              >
                {item.label}
              </a>
            )
          })}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
            Log in
          </Link>
          <Link href="/signup" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
            Sign up
          </Link>
        </div>

        {/* Mobile Menu Trigger */}
        <button
          ref={menuButtonRef}
          type="button"
          aria-label="Open navigation menu"
          aria-expanded={menuOpen}
          aria-controls="landing-mobile-drawer"
          onClick={() => setMenuOpen(true)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary md:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          id="landing-mobile-drawer"
        >
          <div
            className="fixed inset-0 bg-foreground/45"
            aria-hidden="true"
            onClick={() => {
              setMenuOpen(false)
              menuButtonRef.current?.focus()
            }}
          />
          <div className="fixed inset-y-0 right-0 flex w-full max-w-xs flex-col border-l border-border bg-background p-5 shadow-lg">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <Logo variant="full" size="sm" />
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close navigation menu"
                onClick={() => {
                  setMenuOpen(false)
                  menuButtonRef.current?.focus()
                }}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile sections" className="mt-4 flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(event) => handleAnchorClick(event, item.id)}
                  className={cn(
                    'flex min-h-[44px] items-center rounded-lg px-3 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
                    activeId === item.id
                      ? 'bg-surface-muted font-semibold text-primary'
                      : 'text-foreground hover:bg-surface-muted',
                  )}
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="mt-auto grid gap-2 border-t border-border pt-4">
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className={buttonStyles({ variant: 'outline', size: 'md', className: 'w-full' })}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                onClick={() => setMenuOpen(false)}
                className={buttonStyles({ variant: 'primary', size: 'md', className: 'w-full' })}
              >
                Sign up
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
