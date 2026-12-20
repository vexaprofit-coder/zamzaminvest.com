import type React from "react"
import type { Metadata, Viewport } from "next"
import { Inter } from 'next/font/google'
import "./globals.css"
import { ZamzamLanguageProvider } from "@/components/zamzam-language-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import { FirebaseProvider } from "@/components/firebase-provider"
import { AuthProvider } from "@/contexts/auth-context"
import { NotificationsProvider } from "@/contexts/notifications-context"
import { ErrorBoundary } from "@/components/error-boundary"
import { ConsoleInit } from "./console-init"
import { PWAInit } from "@/components/pwa-init"
import { AppShell } from "@/components/app-shell"
import { SEO_ORIGIN } from "@/lib/seo"

const inter = Inter({ subsets: ["latin"] })
const appBuildVersion =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || process.env.NEXT_PUBLIC_BUILD_VERSION || "local-dev"

export const metadata: Metadata = {
  metadataBase: new URL(SEO_ORIGIN),
  verification: {
    // Google Search Console owner: zamzaminvest2027@gmail.com (added 2026-12-13).
    // Do not remove; removing it un-verifies the property.
    google: "HV_BKtb3G8O35PN4BZIVRYN9Tf5pl21jCI4Ykpg-eJU",
  },
  title: "Zamzam Invest - Invest in Zamzam Brothers Projects | Dubai",
  description: "Invest in Zamzam Brothers projects in Dubai and the Gulf — Property, Mobile & Electronics Trading, Trading, Perfumes and Dual Nationality / Citizenship. Expected target return 60% to 120% over 60 days depending on your tier. Returns are not guaranteed and capital is at risk.",
  authors: [{ name: "Zamzam Invest" }],
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icon-192.png", sizes: "180x180", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  },
  manifest: "/manifest.json",
  openGraph: {
    title: "Zamzam Invest - Invest in Zamzam Brothers Projects | Dubai",
    description: "Invest once in Zamzam Invest — the company allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes and pays an expected target return of 60% to 120% over 60 days depending on your tier, credited daily. Returns are not guaranteed and capital is at risk.",
    type: "website",
    url: `${SEO_ORIGIN}/`,
    siteName: "Zamzam Invest",
    images: [
      {
        url: "/zamzam-logo.png",
        width: 1200,
        height: 630,
        alt: "Zamzam Invest Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Zamzam Invest - Invest in Zamzam Brothers Projects | Dubai",
    description: "Invest once in Zamzam Invest — the company allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes and pays an expected target return of 60% to 120% over 60 days depending on your tier, credited daily. Returns are not guaranteed and capital is at risk.",
    images: ["/zamzam-logo.png"],
    creator: "@zamzaminvest",
  },
  generator: "Next.js",
  applicationName: "Zamzam Invest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Zamzam Invest",
    startupImage: [
      {
        url: "/zamzam-logo.png",
        media: "(device-width: 320px) and (device-height: 568px) and (-webkit-device-pixel-ratio: 2)",
      },
    ],
  },
  formatDetection: {
    telephone: false,
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f1a" },
  ],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Zamzam Invest" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <link rel="apple-touch-startup-image" href="/zamzam-logo.png" />
      </head>
      <body className={inter.className}>
        <ConsoleInit />
        <PWAInit buildVersion={appBuildVersion} />
        <ErrorBoundary>
          <ZamzamLanguageProvider>
            <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
              <FirebaseProvider>
                <AuthProvider>
                  <NotificationsProvider>
                    <AppShell>{children}</AppShell>
                  </NotificationsProvider>
                  <Toaster />
                  <SonnerToaster />
                  {/* PWA install popup removed (Gamca 2026-12-01) — PWAInit service-worker init kept. */}
                </AuthProvider>
              </FirebaseProvider>
            </ThemeProvider>
          </ZamzamLanguageProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}
