"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { RefreshCw, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { pwaManager } from "@/lib/pwa-manager"

export function UpdateAvailableBanner() {
  const pathname = usePathname()
  const [visible, setVisible] = useState(false)
  const [reloading, setReloading] = useState(false)

  const isSuppressedRoute =
    pathname === "/login" || pathname === "/register" || pathname === "/admin-login" || pathname.startsWith("/admin")

  useEffect(() => {
    if (isSuppressedRoute) {
      setVisible(false)
      return
    }

    const eventName = pwaManager.getUpdateEventName()
    const showBanner = () => setVisible(true)

    if (pwaManager.hasUpdateAvailable()) {
      setVisible(true)
    }

    window.addEventListener(eventName, showBanner)
    return () => {
      window.removeEventListener(eventName, showBanner)
    }
  }, [isSuppressedRoute])

  if (!visible || isSuppressedRoute) {
    return null
  }

  return (
    <div className="pointer-events-none fixed left-1/2 top-20 z-[70] w-[min(92vw,480px)] -translate-x-1/2">
      <Card className="pointer-events-auto border-2 border-emerald-500/30 bg-background/95 shadow-xl backdrop-blur">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-600">
              <RefreshCw className={`h-5 w-5 ${reloading ? "animate-spin" : ""}`} />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold">A newer version is available</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Reload to open the latest version of Zamzam Invest with your newest changes and fixes.
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  disabled={reloading}
                  onClick={async () => {
                    setReloading(true)
                    await pwaManager.applyUpdate()
                  }}
                >
                  {reloading ? "Reloading..." : "Reload latest version"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={reloading}
                  onClick={() => {
                    pwaManager.dismissUpdate()
                    setVisible(false)
                  }}
                >
                  Later
                </Button>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              disabled={reloading}
              onClick={() => {
                pwaManager.dismissUpdate()
                setVisible(false)
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default UpdateAvailableBanner
