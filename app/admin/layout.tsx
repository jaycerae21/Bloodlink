import { logout } from '@/app/auth/actions'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

const navItems = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/requests', label: 'Blood requests' },
  { href: '/admin/requests/history', label: 'Request history' },
  { href: '/admin/donors', label: 'Signed-up donors' },
  { href: '/admin/sms', label: 'Send SMS' },
  { href: '/admin/map', label: 'Map' },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user || data.user.user_metadata?.role !== 'admin') {
    redirect('/login')
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b border-red-100 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">Admin</p>
            <h1 className="text-xl font-bold">Blood Donor System</h1>
          </div>
          <form action={logout}>
            <button type="submit" className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">Log out</button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-6">
        <nav className="mb-6 flex flex-wrap gap-2 rounded-xl bg-white p-2 shadow-sm" aria-label="Admin sections">
          {navItems.map((item) => <a key={item.href} href={item.href} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-red-50">{item.label}</a>)}
        </nav>
        {children}
      </div>
    </main>
  )
}
