'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { DonorCardReviewDrawer } from '@/app/admin/(protected)/donors/DonorCardReviewDrawer'

export function InitialReviewDrawerTrigger({
  initialDonorId,
}: {
  initialDonorId: string
}) {
  const [open, setOpen] = useState(true)
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  if (!open) return null

  const handleClose = () => {
    setOpen(false)
    const next = new URLSearchParams(searchParams.toString())
    next.delete('reviewCard')
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  return <DonorCardReviewDrawer donorId={initialDonorId} onClose={handleClose} />
}
