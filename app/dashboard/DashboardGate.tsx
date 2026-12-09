'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'

const subscribe = () => () => {}

export default function DashboardGate({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const isProfileComplete = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem('donor_profile_complete') === 'true',
    () => false,
  )

  useEffect(() => {
    if (!isProfileComplete) {
      router.replace('/onboarding')
    }
  }, [isProfileComplete, router])

  if (!isProfileComplete) {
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
