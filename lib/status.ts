import type { BadgeVariant } from '@/components/ui/Badge'

export type StatusMeta = {
  variant: BadgeVariant
  label: string
}

export const STATUS_MAP: Record<string, StatusMeta> = {
  pending: { variant: 'pending', label: 'Pending' },
  approved: { variant: 'approved', label: 'Approved' },
  rejected: { variant: 'rejected', label: 'Rejected' },
  fulfilled: { variant: 'fulfilled', label: 'Fulfilled' },
  urgent: { variant: 'urgent', label: 'Urgent' },
  critical: { variant: 'urgent', label: 'Urgent' },
  normal: { variant: 'neutral', label: 'Routine' },
  active: { variant: 'available', label: 'Active' },
  inactive: { variant: 'neutral', label: 'Inactive' },
  unavailable: { variant: 'neutral', label: 'Unavailable' },
  deferred: { variant: 'rejected', label: 'Deferred' },
  completed: { variant: 'approved', label: 'Completed' },
  queued: { variant: 'pending', label: 'Queued' },
  sent: { variant: 'available', label: 'Sent' },
  delivered: { variant: 'approved', label: 'Delivered' },
  unconfirmed: { variant: 'neutral', label: 'Sent (unconfirmed)' },
  failed: { variant: 'rejected', label: 'Failed' },
  skipped_opt_out: { variant: 'neutral', label: 'Opted out' },
  skipped_no_consent: { variant: 'pending', label: 'No consent' },
  skipped_unverified: { variant: 'neutral', label: 'Unverified' },
  rate_limited: { variant: 'urgent', label: 'Rate limited' },
  subscribed: { variant: 'available', label: 'Subscribed' },
  opted_out: { variant: 'rejected', label: 'Opted out' },
  unverified: { variant: 'neutral', label: 'Unverified' },
  none: { variant: 'neutral', label: 'Not uploaded' },
  expiring_soon: { variant: 'accent', label: 'Expiring soon' },
  expired: { variant: 'rejected', label: 'Expired' },
}

export function getStatusMeta(status: string | null | undefined): StatusMeta {
  const key = (status ?? 'pending').toLowerCase()
  return STATUS_MAP[key] ?? { variant: 'neutral', label: status ?? 'Unknown' }
}
