"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { formatDistanceToNow } from "date-fns"
import { Bell, CheckCheck, Clock, ExternalLink } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAuth } from "@/contexts/auth-context"
import {
  getUnreadNotificationCount,
  markNotificationAsRead,
  subscribeToUserNotifications,
  type UserNotification,
} from "@/lib/notification-service"

export function NotificationBell() {
  const { user } = useAuth()
  const [unreadCount, setUnreadCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<UserNotification[]>([])
  const router = useRouter()
  const pathname = usePathname()
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const userId = user?.uid || user?.id || ""

  useEffect(() => {
    if (!userId) return

    const loadCount = async () => {
      const count = await getUnreadNotificationCount(userId)
      setUnreadCount(count)
    }

    loadCount()
    const unsubscribe = subscribeToUserNotifications(userId, (incomingNotifications) => {
      const sorted = [...incomingNotifications].sort(
        (a, b) => new Date(b.createdAt as any).getTime() - new Date(a.createdAt as any).getTime(),
      )
      setNotifications(sorted)
      setUnreadCount(sorted.filter((notification) => !notification.read).length)
    })

    return () => {
      if (unsubscribe) unsubscribe()
    }
  }, [userId])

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
  const previewUnread = useMemo(
    () => previewNotifications.filter((notification) => !notification.read),
    [previewNotifications],
  )

  const markPreviewAsSeen = async () => {
    if (!userId || previewUnread.length === 0) return

    await Promise.all(
      previewUnread.map(async (notification) => {
        if (notification.id) {
          await markNotificationAsRead(notification.id, userId).catch(() => null)
        }
      }),
    )
  }

  const handleBellClick = async () => {
    if (pathname === "/notifications") {
      const fallbackRoute = sessionStorage.getItem("vp:last-non-notification-route") || "/dashboard"
      router.push(fallbackRoute)
      return
    }

    const nextOpen = !open
    setOpen(nextOpen)

    if (nextOpen) {
      await markPreviewAsSeen()
    }
  }

  return (
    <div className="relative" ref={wrapperRef}>
      <Button
        variant="ghost"
        size="sm"
        className="relative h-11 w-11 p-0"
        aria-label={pathname === "/notifications" ? "Hide notifications" : "Open notifications"}
        onClick={handleBellClick}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] rounded-full bg-emerald-500 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      {open ? (
        // Viewport-anchored on phones (2026-12-04): anchored to the bell it
        // sat ~36px off-screen at 360px wide. Fixed, inset-x-3, just below
        // the 64px header on mobile; the old absolute panel on sm and up.
        <Card className="fixed inset-x-3 top-[4.5rem] z-[70] border-border bg-background/95 shadow-2xl backdrop-blur sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[350px] sm:max-w-[calc(100vw-1rem)]">
          <CardContent className="p-0">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Quick Notifications</p>
                <p className="text-xs text-muted-foreground">
                  {unreadCount > 0 ? "Unread items are cleared when viewed here." : "You are all caught up."}
                </p>
              </div>
              <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => router.push("/notifications")}>
                <ExternalLink className="mr-1 h-3.5 w-3.5" />
                Full page
              </Button>
            </div>

            <div className="max-h-[360px] overflow-y-auto">
              {previewNotifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications right now.</div>
              ) : (
                previewNotifications.map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      router.push("/notifications")
                    }}
                    className={`w-full border-b border-border/70 px-4 py-3 text-left transition-colors hover:bg-muted/40 ${
                      !notification.read ? "bg-emerald-500/5" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{notification.title}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{notification.message}</p>
                      </div>
                      {!notification.read ? <CheckCheck className="mt-0.5 h-4 w-4 text-emerald-500" /> : null}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDistanceToNow(new Date(notification.createdAt as any), { addSuffix: true })}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="border-t border-border px-4 py-3">
              <Button className="w-full" variant="outline" onClick={() => router.push("/notifications")}>
                Open Notification Center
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
