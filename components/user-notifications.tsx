"use client"

/**
 * Notification bell + dropdown (reworked 2026-12-20, Gamca).
 *
 * Reads the single shared list from NotificationsProvider, so the
 * badge count is identical on the homepage, dashboard and full page.
 * Opening the dropdown marks ALL notifications read in one batch
 * (before, only the 5 preview items were marked, leaving a stuck
 * badge). Items that were unread when the panel opened keep a small
 * "New" pill for that viewing, so the user still sees what was fresh
 * even though the badge has already cleared.
 */
import { useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { formatDistanceToNow } from "date-fns"
import { Bell, BellRing, CheckCheck, Clock, ExternalLink, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { useNotifications } from "@/contexts/notifications-context"

export function NotificationBell() {
  const { t } = useZamzamLanguage()
  const { notifications, unreadCount, markAllRead } = useNotifications()
  const [open, setOpen] = useState(false)
  const [justSeenIds, setJustSeenIds] = useState<Set<string>>(new Set())
  const router = useRouter()
  const pathname = usePathname()
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return

    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [open])

  useEffect(() => {
    if (pathname && pathname !== "/notifications") {
      sessionStorage.setItem("vp:last-non-notification-route", pathname)
    }
  }, [pathname])

  const previewNotifications = useMemo(() => notifications.slice(0, 5), [notifications])

  const handleBellClick = async () => {
    if (pathname === "/notifications") {
      const fallbackRoute = sessionStorage.getItem("vp:last-non-notification-route") || "/dashboard"
      router.push(fallbackRoute)
      return
    }

    const nextOpen = !open
    setOpen(nextOpen)

    if (nextOpen) {
      // Viewed = read. Remember which were fresh for the "New" pills,
      // then clear the badge everywhere in one batch.
      const freshIds = notifications
        .filter((notification) => !notification.read)
        .map((notification) => (notification.id ?? notification.notificationId) as string)
        .filter(Boolean)
      setJustSeenIds(new Set(freshIds))
      await markAllRead()
    }
  }

  const bellSubtitle =
    notifications.length === 0
      ? t.user.bellAllCaughtUp
      : justSeenIds.size > 0 && open
        ? t.user.bellUnreadCleared
        : t.user.bellAllRead

  return (
    <div className="relative" ref={wrapperRef}>
      <Button
        variant="ghost"
        size="sm"
        className="relative h-11 w-11 p-0"
        aria-label={pathname === "/notifications" ? t.user.bellHide : t.user.bellOpen}
        onClick={handleBellClick}
      >
        {unreadCount > 0 ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] animate-pulse rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      {open ? (
        // Viewport-anchored on phones: anchored to the bell it sat
        // ~36px off-screen at 360px wide. Fixed, inset-x-3, just below
        // the 64px header on mobile; absolute panel on sm and up.
        // Flex column bounded by the viewport, list scrolls inside.
        <Card className="fixed inset-x-3 top-[4.5rem] z-[70] flex max-h-[calc(100dvh-6rem)] flex-col overflow-hidden border-emerald-500/20 bg-background/95 shadow-2xl backdrop-blur sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:max-h-[min(560px,calc(100dvh-8rem))] sm:w-[350px] sm:max-w-[calc(100vw-1rem)]">
          <CardContent className="flex min-h-0 flex-1 flex-col p-0">
            <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 px-4 py-3 text-white">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  <Sparkles className="h-4 w-4" />
                  {t.user.bellTitle}
                </p>
                <p className="text-xs text-emerald-50/90">{bellSubtitle}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-white hover:bg-white/15 hover:text-white"
                onClick={() => router.push("/notifications")}
              >
                <ExternalLink className="mr-1 h-3.5 w-3.5" />
                {t.user.bellFullPage}
              </Button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {previewNotifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                  {t.user.bellNoNotifications}
                </div>
              ) : (
                previewNotifications.map((notification) => {
                  const id = (notification.id ?? notification.notificationId) as string
                  const isFresh = justSeenIds.has(id)
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setOpen(false)
                        router.push("/notifications")
                      }}
                      className={`w-full border-b border-border/70 px-4 py-3 text-left transition-colors hover:bg-muted/40 ${
                        isFresh ? "bg-emerald-500/5" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 truncate text-sm font-semibold">
                            {isFresh ? (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                            ) : null}
                            <span className="truncate">{notification.title}</span>
                            {isFresh ? (
                              <span className="shrink-0 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-black">
                                New
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{notification.message}</p>
                        </div>
                        {isFresh ? <CheckCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : null}
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDistanceToNow(new Date(notification.createdAt as any), { addSuffix: true })}
                      </div>
                    </button>
                  )
                })
              )}
            </div>

            <div className="shrink-0 border-t border-border px-4 py-3">
              <Button className="w-full" variant="outline" onClick={() => router.push("/notifications")}>
                {t.user.bellOpenCenter}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

export function UserNotifications() {
  return (
    <div className="p-4 text-center text-muted-foreground">
      <Bell className="mx-auto mb-2 h-8 w-8 opacity-50" />
      <p>Open the notifications page to manage alerts in detail.</p>
    </div>
  )
}

export default UserNotifications
