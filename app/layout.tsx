import '@/app/globals.css'
import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'

import { ThemeModeProvider } from '@/components/theme-mode-provider'
import { TRPCReactProvider } from '@/lib/trpc/client'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin']
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
  preload: false
})

export const metadata: Metadata = {
  title: {
    default: 'Yancey Blog',
    template: '%s | Yancey Blog'
  },
  description:
    "Yancey's personal blog - Thoughts, stories and ideas about technology, design, and life"
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://static.yancey.app" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeModeProvider>
          <TRPCReactProvider>{children}</TRPCReactProvider>
        </ThemeModeProvider>
      </body>
    </html>
  )
}
