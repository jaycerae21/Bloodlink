import { AppShell } from '@/components/ui/AppShell'
import type { SidebarNavItem } from '@/components/ui/Sidebar'
import { requireAdmin } from '@/lib/auth'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { supabase, user, profile } = await requireAdmin({ skipMfaCheck: true })

  const { count: pendingVerificationCount } = await supabase
    .from('donor_card_status_summary')
    .select('donor_id', { count: 'exact', head: true })
    .eq('status', 'pending')

  const adminNavItems: SidebarNavItem[] = [
    { id: 'admin-overview', href: '/admin', label: 'Overview', icon: 'overview', exact: true },
    { id: 'admin-requests', href: '/admin/requests', label: 'Blood requests', icon: 'requests', exact: true },
    { id: 'admin-reports', href: '/admin/reports', label: 'Reports', icon: 'reports' },
    {
      id: 'admin-donors',
      href: '/admin/donors',
      label: 'Signed-up donors',
      icon: 'donors',
      badgeCount: pendingVerificationCount ?? 0,
    },
    { id: 'admin-sms', href: '/admin/sms', label: 'Send SMS', icon: 'sms' },
    { id: 'admin-map', href: '/admin/map', label: 'Map', icon: 'map' },
    { id: 'admin-mfa', href: '/admin/mfa', label: 'MFA security', icon: 'mfa' },
  ]

  return (
    <AppShell
      homeHref="/admin"
      areaTitle="Admin Console"
      navLabel="Admin sections"
      items={adminNavItems}
      user={{
        name: profile.full_name ?? 'Administrator',
        email: user.email ?? '',
        roleLabel: 'Admin',
        roleVariant: 'secondary',
      }}
    >
      {children}
    </AppShell>
  )
}
