"use client"

import type React from "react"
import { usePathname } from "next/navigation"
import { Navbar } from "@/components/navbar"
import { ConditionalFooter } from "@/components/conditional-footer"
import { UserOnboardingDialog } from "@/components/user-onboarding-dialog"
import { UpdateAvailableBanner } from "@/components/update-available-banner"
import { RoleRouteEnforcer } from "@/components/role-route-enforcer"
import { ErrorBoundary } from "@/components/error-boundary"
import { UserTopbar } from "@/components/user-topbar"
import { UserSidebar } from "@/components/user-sidebar"
import { InvestmentAssistantChat } from "@/components/investment-assistant-chat"
import { usePresenceHeartbeat } from "@/components/use-presence-heartbeat"
import { useAuth } from "@/contexts/auth-context"

/**
 * Routes that belong to the signed-in user area. When a user is signed in
 * and on one of these, they get their own chrome — the dark-green user top
 * bar (logo, language switcher, bell, user menu) plus the LABELED sidebar
 * — instead of the public homepage navbar (2026-12-04 fix: the homepage
 * navbar on user pages confused users, and the old nav was icon-only).
 * Logged-out visitors on the same routes keep the public chrome.
 */
const USER_ROUTES = [
  "/dashboard",
  "/wallet",
  "/deposit",
  "/deposits",
  "/withdrawals",
  "/invest",
  "/investments",
  "/guides",
  "/referrals",
  "/settings",
  "/notifications",
  "/market-guides",
  "/video-guides",
  "/performance",
  "/analytics",
  "/iphone-draw",
  "/packages",
]

const isUserRoute = (pathname: string) =>
  USER_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { user, loggingOut } = useAuth()
  // Presence heartbeat (W1): no-ops when signed out or on admin pages.
  usePresenceHeartbeat()
  const isAdminChromeRoute = pathname.startsWith("/admin") || pathname === "/admin-login"

  // Logout: one clean loading screen until the login page shows.
  // Without this, user hitting null swapped the shell to public chrome
  // over the still-visible dashboard (double-screen flash).
  if (loggingOut && pathname !== "/login" && pathname !== "/admin-login") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent"
          role="status"
          aria-label="Signing out"
        />
      </div>
    )
  }

  if (isAdminChromeRoute) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <RoleRouteEnforcer />
        <UserOnboardingDialog />
        <ErrorBoundary>{children}</ErrorBoundary>
        <UpdateAvailableBanner />
      </div>
    )
  }

  const isHomePage = pathname === "/"

  if (isHomePage) {
    return (
      <div className="flex min-h-screen flex-col">
        <RoleRouteEnforcer />
        <Navbar />
        <UserOnboardingDialog />
        {/* Full-bleed homepage: no container, no top padding — the hero
            itself clears the fixed dark-green header and stretches edge to edge. */}
        <main className="flex-1">
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
        <ConditionalFooter />
        <UpdateAvailableBanner />
        {/* Support chat panel (owner 2026-12-13): no floating button —
            opened from the signed-in nav's "Contact Support" entry. The
            component renders nothing when signed out or closed, and it is
            intentionally NOT mounted on admin routes. */}
        <InvestmentAssistantChat />
      </div>
    )
  }

  // Signed-in user area: own top bar + labeled sidebar, no public navbar.
  if (user && isUserRoute(pathname)) {
    return (
      <div className="min-h-screen">
        <RoleRouteEnforcer />
        <UserTopbar />
        <UserOnboardingDialog />
        <aside className="fixed bottom-0 start-0 top-16 z-40 hidden w-64 lg:block" aria-label="Account navigation">
          <UserSidebar />
        </aside>
        <main className="flex-1 pb-28 pt-16 lg:ms-64 lg:pb-10">
          {/* pb-28 on mobile clears the fixed bottom tab bar (56px +
              safe-area) with room to spare; desktop keeps pb-10. */}
          <div className="container mx-auto space-y-4 px-3 py-4 sm:space-y-6 sm:px-4 sm:py-8">
            <ErrorBoundary>{children}</ErrorBoundary>
          </div>
        </main>
        <UpdateAvailableBanner />
        <InvestmentAssistantChat />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col">
      <RoleRouteEnforcer />
      <Navbar />
      <UserOnboardingDialog />
      <main className="flex-1 pt-16 sm:pt-20 pb-24 sm:pb-10">
        <div className="container mx-auto space-y-4 px-3 py-4 sm:space-y-6 sm:px-4 sm:py-8">
          <ErrorBoundary>{children}</ErrorBoundary>
        </div>
      </main>
      <ConditionalFooter />
      <UpdateAvailableBanner />
      <InvestmentAssistantChat />
    </div>
  )
}
