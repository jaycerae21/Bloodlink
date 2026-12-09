import { AppShell } from '@/components/ui/AppShell'
import type { SidebarNavItem } from '@/components/ui/Sidebar'
import { requireConsentedDonor } from '@/lib/auth'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, profile } = await requireConsentedDonor()

  const donorNavItems: SidebarNavItem[] = [
    { id: 'donor-overview', href: '/dashboard', label: 'Overview', icon: 'overview', exact: true },
    { id: 'donor-profile', href: '/dashboard?tab=profile', label: 'Profile', icon: 'profile' },
    { id: 'donor-availability', href: '/dashboard?tab=availability', label: 'Availability', icon: 'availability' },
    { id: 'donor-request', href: '/dashboard?tab=request', label: 'Request blood', icon: 'request' },
    { id: 'donor-my-requests', href: '/dashboard?tab=requests', label: 'My requests', icon: 'my_requests' },
    { id: 'donor-map', href: '/dashboard?tab=map', label: 'Map of Manolo', icon: 'map' },
  ]

  return (
    <AppShell
      homeHref="/dashboard"
      areaTitle="Donor Portal"
      navLabel="Donor dashboard sections"
      items={donorNavItems}
      user={{
        name: profile.full_name ?? (user.email ? user.email.split('@')[0] : 'Donor'),
        email: user.email ?? '',
        roleLabel: profile.donor_status === 'active' ? 'Active' : profile.donor_status,
        roleVariant: profile.donor_status === 'active' ? 'available' : 'neutral',
      }}
    >
      {children}
    </AppShell>
  )
}
