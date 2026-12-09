'use client'

import {
  ClipboardList,
  History,
  LayoutGrid,
  Map,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/cn'

const navItems = [
  { href: '/admin', label: 'Overview', icon: LayoutGrid, exact: true },
  { href: '/admin/requests', label: 'Blood requests', icon: ClipboardList, exact: true },
  { href: '/admin/requests/history', label: 'Request history', icon: History, exact: false },
  { href: '/admin/donors', label: 'Signed-up donors', icon: Users, exact: false },
  { href: '/admin/sms', label: 'Send SMS', icon: MessageSquare, exact: false },
  { href: '/admin/map', label: 'Map', icon: Map, exact: false },
  { href: '/admin/mfa', label: 'MFA security', icon: ShieldCheck, exact: false },
]

export function AdminNav({ orientation = 'vertical' }: { orientation?: 'vertical' | 'horizontal' }) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Admin sections"
      className={cn(
        orientation === 'vertical'
          ? 'space-y-1'
          : 'flex gap-1.5 overflow-x-auto pb-1',
      )}
    >
      {navItems.map((item) => {
        const Icon = item.icon
        const isActive = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`)

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150',
              orientation === 'vertical' && 'w-full',
              isActive
                ? 'bg-primary text-white shadow-xs'
                : 'text-foreground hover:bg-surface-muted',
            )}
          >
            <Icon
              className={cn(
                'h-4 w-4 shrink-0',
                isActive ? 'text-white' : 'text-muted',
              )}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
