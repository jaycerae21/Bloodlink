import { AppShell } from '@/components/ui/AppShell'
import type { SidebarNavItem } from '@/components/ui/Sidebar'
import { requireConsentedMember } from '@/lib/auth'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, profile, role } = await requireConsentedMember()
  const isNonDonor = role === 'non_donor'

  const navItems: SidebarNavItem[] = isNonDonor
    ? [
        { id: 'nondonor-overview', href: '/dashboard', label: 'Overview', icon: 'overview', exact: true },
        { id: 'nondonor-profile', href: '/dashboard?tab=profile', label: 'Profile', icon: 'profile' },
        { id: 'nondonor-request', href: '/dashboard?tab=request', label: 'Request blood', icon: 'request' },
        { id: 'nondonor-my-requests', href: '/dashboard?tab=requests', label: 'My requests', icon: 'my_requests' },
        { id: 'nondonor-map', href: '/dashboard?tab=map', label: 'Where to request', icon: 'map' },
      ]
    : [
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
      areaTitle={isNonDonor ? 'Requester Portal' : 'Donor Portal'}
      navLabel={isNonDonor ? 'Requester dashboard sections' : 'Donor dashboard sections'}
      items={navItems}
      user={{
        name: profile.full_name ?? (user.email ? user.email.split('@')[0] : 'Member'),
        email: user.email ?? '',
        roleLabel: isNonDonor
          ? 'Non-donor'
          : profile.donor_status === 'active'
            ? 'Active'
            : profile.donor_status,
        roleVariant: isNonDonor
          ? 'secondary'
          : profile.donor_status === 'active'
            ? 'available'
            : 'neutral',
      }}
    >
      {children}
    </AppShell>
  )
}
