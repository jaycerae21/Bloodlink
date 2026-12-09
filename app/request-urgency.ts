export const requestUrgencyOptions = [
  { value: 'normal', label: 'Routine' },
  { value: 'urgent', label: 'Urgent' },
] as const

export function getRequestUrgencyLabel(urgency: string) {
  if (urgency === 'normal') return 'Routine'
  if (urgency === 'urgent' || urgency === 'critical') return 'Urgent'
  return urgency
}
