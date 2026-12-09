import AdminMap from '@/app/admin/AdminMap'
import { requireAdmin } from '@/lib/auth'

export default async function AdminMapPage() {
  const { supabase } = await requireAdmin()
  const { data: donors, error } = await supabase
    .from('profiles')
    .select('id, full_name, blood_type, barangay, availability, donor_status')
    .eq('role', 'donor')

  return <AdminMap donors={donors ?? []} error={error?.message ?? null} />
}
