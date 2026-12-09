'use client'

import { useFormStatus } from 'react-dom'
import { CenteredScreenLoader } from '@/components/ui/Loader'
import { useDelayedPending } from '@/hooks/useDelayedPending'

export function FormPendingBanner({
  message = 'Signing you in...',
}: {
  message?: string
}) {
  const { pending } = useFormStatus()
  const visible = useDelayedPending(pending, 120, 400)

  return (
    <CenteredScreenLoader
      visible={visible}
      active={pending}
      message={message}
      withSidebarOffset={false}
    />
  )
}
