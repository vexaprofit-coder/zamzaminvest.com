"use client"

import { useEffect } from "react"
import { pwaManager } from "@/lib/pwa-manager"

export function PWAInit({ buildVersion }: { buildVersion: string }) {
  useEffect(() => {
    // Initialize PWA on client side only
    pwaManager.init(buildVersion)
  }, [buildVersion])

  return null
}
