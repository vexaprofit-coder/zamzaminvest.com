"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"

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
      } else if (isAdminLoginRoute) {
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
