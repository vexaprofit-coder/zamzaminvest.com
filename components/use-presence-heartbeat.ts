"use client"

import { useCallback, useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { getFirebaseAuth } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"

/**
 * Zamzam Invest — presence heartbeat (W1, 2026-12-04).
 *
 * When a user is signed in on a non-admin page, reports the current
 * page to POST /api/user/heartbeat: once on mount / route change,
 * then at most once per 90s while the tab is visible. Fire-and-
 * forget — errors are swallowed, no retries, no UI. Does nothing
 * when signed out or on admin pages.
 */
const HEARTBEAT_INTERVAL_MS = 90 * 1000

export function usePresenceHeartbeat() {
  const { user } = useAuth()
  const pathname = usePathname()
  const lastSentRef = useRef(0)

  const sendHeartbeat = useCallback(async () => {
    if (typeof document === "undefined" || document.visibilityState !== "visible") return
    const now = Date.now()
    if (now - lastSentRef.current < HEARTBEAT_INTERVAL_MS) return

    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) return
      lastSentRef.current = now
      await fetch("/api/user/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ page: window.location.pathname }),
      }).catch(() => undefined)
    } catch {
      // Heartbeat is best effort — never surface an error.
    }
  }, [])

  useEffect(() => {
    if (!user) return
    if (pathname.startsWith("/admin") || pathname === "/admin-login") return

    // Immediate ping on mount / route change (throttled to 90s by
    // sendHeartbeat itself, so a fast route change won't spam).
    void sendHeartbeat()

    const interval = setInterval(() => {
      void sendHeartbeat()
    }, HEARTBEAT_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [user, pathname, sendHeartbeat])
}
