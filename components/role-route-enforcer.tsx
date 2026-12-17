"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { isAdminPinVerified } from "@/lib/auth"

export function RoleRouteEnforcer() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, loading } = useAuth()

  useEffect(() => {
    if (loading || !user) {
      return
    }

    const isAdminRoute = pathname.startsWith("/admin")
    const isAdminLoginRoute = pathname === "/admin-login"

    if (user.role === "admin") {
      if (!isAdminRoute && !isAdminLoginRoute) {
        router.replace("/admin")
      } else if (isAdminLoginRoute && isAdminPinVerified(user.uid || user.id || "")) {
        // Only bounce to /admin when the PIN gate already passed. Without
        // the PIN marker the admin layout sends the session straight back
        // to /admin-login, and the two redirects ping-pong (page blink
        // after logout / restored session). PIN-less admins stay here and
        // get the PIN form from the admin-login page itself.
        router.replace("/admin")
      }
      return
    }

    if (isAdminRoute) {
      router.replace("/dashboard")
    }
  }, [loading, pathname, router, user])

  return null
}
