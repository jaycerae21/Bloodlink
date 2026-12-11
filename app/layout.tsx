import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground selection:bg-primary/15 selection:text-primary">
        {children}
      </body>
    </html>
  )
}
