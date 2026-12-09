'use client'

import Link, { useLinkStatus } from 'next/link'
import { Loader, LoadingStatus } from '@/components/ui/Loader'
import { useReportPending } from '@/components/ui/NavigationPendingContext'
import { useDelayedPending } from '@/hooks/useDelayedPending'
import { cn } from '@/lib/cn'

type NavLinkProps = Omit<React.ComponentProps<typeof Link>, 'children'> & {
  icon?: React.ReactNode
  label?: string
  showLoaderInSlot?: boolean
  children:
    | React.ReactNode
    | ((state: { pending: boolean; showLoader: boolean }) => React.ReactNode)
}

function NavLinkInner({
  icon,
  label,
  showLoaderInSlot = true,
  children,
}: Pick<NavLinkProps, 'icon' | 'label' | 'showLoaderInSlot' | 'children'>) {
  const { pending } = useLinkStatus()
  const showLoader = useDelayedPending(pending)
  useReportPending(pending)

  if (typeof children === 'function') {
    return (
      <span
        aria-busy={pending || undefined}
        className="contents"
      >
        {children({ pending, showLoader })}
        <LoadingStatus
          active={pending}
          message={label ? `Loading ${label}` : 'Loading'}
        />
      </span>
    )
  }

  return (
    <span
      aria-busy={pending || undefined}
      className={cn('inline-flex min-w-0 items-center gap-2')}
    >
      {showLoaderInSlot ? (
        showLoader ? (
          <Loader size="xs" />
        ) : (
          icon
        )
      ) : (
        <>
          {icon}
          {showLoader && <Loader size="xs" />}
        </>
      )}
      {children}
      <LoadingStatus
        active={pending}
        message={label ? `Loading ${label}` : 'Loading'}
      />
    </span>
  )
}

export function NavLink({
  icon,
  label,
  showLoaderInSlot,
  children,
  ...linkProps
}: NavLinkProps) {
  return (
    <Link {...linkProps}>
      <NavLinkInner
        icon={icon}
        label={label}
        showLoaderInSlot={showLoaderInSlot}
      >
        {children}
      </NavLinkInner>
    </Link>
  )
}
