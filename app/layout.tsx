import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { ToastProvider } from '@/components/ui/Toast'
import './globals.css'

const displayFont = localFont({
  src: './fonts/outfit-variable.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-display-face',
  display: 'swap',
  preload: true,
  fallback: ['Helvetica Neue', 'Arial', 'system-ui', 'sans-serif'],
  adjustFontFallback: 'Arial',
})

const sansFont = localFont({
  src: './fonts/inter-variable.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-sans-face',
  display: 'swap',
  preload: true,
  fallback: ['Helvetica Neue', 'Arial', 'system-ui', 'sans-serif'],
  adjustFontFallback: 'Arial',
})

const monoFont = localFont({
  src: './fonts/jetbrains-mono-variable.woff2',
  weight: '100 800',
  style: 'normal',
  variable: '--font-mono-face',
  display: 'swap',
  preload: false,
  fallback: [
    'ui-monospace',
    'SFMono-Regular',
    'Menlo',
    'Monaco',
    'Consolas',
    'monospace',
  ],
  adjustFontFallback: false,
})

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'BloodLink',
    template: '%s | BloodLink',
  },
  description:
    'Community blood donor mapping and emergency request coordination for Manolo Fortich, Bukidnon.',
  applicationName: 'BloodLink',
  openGraph: {
    title: 'BloodLink',
    description:
      'Community blood donor mapping and emergency request coordination for Manolo Fortich, Bukidnon.',
    type: 'website',
    siteName: 'BloodLink',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BloodLink',
    description:
      'Community blood donor mapping and emergency request coordination for Manolo Fortich, Bukidnon.',
  },
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${sansFont.variable} ${monoFont.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground selection:bg-primary/15 selection:text-primary">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  )
}
