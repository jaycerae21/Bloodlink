'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function DashboardGate({
  children,
}: {
  children: React.ReactNode
}) {                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         
  const router = useRouter()
  const [checked, setChecked] = useState(false)

  useEffect(() => {    
    const isProfileComplete = localStorage.getItem('donor_profile_complete') === 'true'

    if (!isProfileComplete) {
      router.replace('/onboarding')
      return
    }

    setChecked(true)
  }, [router])

  if (!checked) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="rounded-xl border border-red-100 bg-white px-6 py-4 text-sm text-gray-600 shadow-sm">
          Checking donor profile...
        </div>
      </div>
    )
  }

  return <>{children}</>
}
