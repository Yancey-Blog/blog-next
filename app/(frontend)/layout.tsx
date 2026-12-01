import '@/app/globals.css'
import type { Metadata, Viewport } from 'next'

import { FrontendFooter } from '@/components/frontend-footer'
import { FrontendHeader } from '@/components/frontend-header'
import { GoogleAnalytics } from '@/components/google-analytics'
import { MobileNavigationProvider } from '@/components/mobile-navigation-slot'
import { Toaster } from '@/components/ui/toast'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover'
}

export const metadata: Metadata = {
  title: {
    default: 'Yancey Blog',
    template: '%s | Yancey Blog'
  },
  description:
    "Yancey's personal blog - Thoughts, stories and ideas about technology, design, and life",
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Yancey Blog'
  },
  formatDetection: {
    telephone: false
  },
  openGraph: {
    type: 'website',
    siteName: 'Yancey Blog',
    title: {
      default: 'Yancey Blog',
      template: '%s | Yancey Blog'
    },
    description:
      "Yancey's personal blog - Thoughts, stories and ideas about technology, design, and life"
  },
  twitter: {
    card: 'summary_large_image',
    title: {
      default: 'Yancey Blog',
      template: '%s | Yancey Blog'
    },
    description:
      "Yancey's personal blog - Thoughts, stories and ideas about technology, design, and life"
  }
}

export default function Layout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <GoogleAnalytics />
      <MobileNavigationProvider>
        <FrontendHeader />
        {children}
      </MobileNavigationProvider>
      <FrontendFooter />
      <Toaster />
    </>
  )
}
