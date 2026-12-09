'use client'

import { useFormStatus } from 'react-dom'
import { Loader, LoadingStatus } from '@/components/ui/Loader'
import { useDelayedPending } from '@/hooks/useDelayedPending'

export function FormPendingBanner({
  message = 'Signing you in...',
}: {
  message?: string
}) {
  const { pending } = useFormStatus()
  const visible = useDelayedPending(pending, 120, 400)

  if (!visible) {
    return <LoadingStatus active={pending} message={message} />
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none flex items-center gap-3 rounded-lg border border-border bg-surface-muted/70 px-3.5 py-2.5 text-sm font-medium text-foreground"
    >
      <Loader size="md" />
      <span>{message}</span>
    </div>
  )
}
