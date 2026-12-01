"use client"

import type React from "react"
import { usePathname } from "next/navigation"
import { Navbar } from "@/components/navbar"
import { ConditionalFooter } from "@/components/conditional-footer"
import { UserOnboardingDialog } from "@/components/user-onboarding-dialog"
import { UpdateAvailableBanner } from "@/components/update-available-banner"
import { RoleRouteEnforcer } from "@/components/role-route-enforcer"
import { ErrorBoundary } from "@/components/error-boundary"

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isAdminChromeRoute = pathname.startsWith("/admin") || pathname === "/admin-login"

  if (isAdminChromeRoute) {
    return (
      <div className="dark min-h-screen bg-background text-foreground">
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
    </div>
  )
}
