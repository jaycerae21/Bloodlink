import Image from 'next/image'
import { cn } from '@/lib/cn'

export type LogoVariant = 'full' | 'icon' | 'white'
export type LogoSize = 'sm' | 'md' | 'lg'

type LogoProps = {
  variant?: LogoVariant
  size?: LogoSize
  priority?: boolean
  className?: string
}

const variantConfig: Record<
  LogoVariant,
  {
    src: string
    intrinsicWidth: number
    intrinsicHeight: number
    sizes: Record<LogoSize, string>
  }
> = {
  full: {
    src: '/logo-full.png',
    intrinsicWidth: 1232,
    intrinsicHeight: 359,
    sizes: {
      sm: 'h-7 w-auto',
      md: 'h-9 w-auto',
      lg: 'h-12 w-auto',
    },
  },
  white: {
    src: '/logo-white.png',
    intrinsicWidth: 1232,
    intrinsicHeight: 359,
    sizes: {
      sm: 'h-7 w-auto',
      md: 'h-9 w-auto',
      lg: 'h-12 w-auto',
    },
  },
  icon: {
    src: '/logo-icon.png',
    intrinsicWidth: 512,
    intrinsicHeight: 512,
    sizes: {
      sm: 'h-7 w-7',
      md: 'h-9 w-9',
      lg: 'h-12 w-12',
    },
  },
}

export function Logo({
  variant = 'full',
  size = 'md',
  priority = false,
  className,
}: LogoProps) {
  const config = variantConfig[variant]

  return (
    <Image
      src={config.src}
      alt="BloodLink"
      width={config.intrinsicWidth}
      height={config.intrinsicHeight}
      priority={priority}
      className={cn('select-none object-contain', config.sizes[size], className)}
    />
  )
}
