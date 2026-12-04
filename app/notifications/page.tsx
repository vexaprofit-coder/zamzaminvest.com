"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { AlertTriangle, Bell, Check, CheckCheck, CheckCircle2, Info, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  deleteUserNotification,
  getUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type UserNotification,
} from "@/lib/notification-service"
import { parseDate } from "@/lib/formatting"
import { formatDistanceToNow } from "date-fns"
import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton } from "@/components/ui/page-skeletons"
import { UserAnnouncementsList } from "@/components/user-announcements"

const typeMeta: Record<string, { icon: typeof Info; className: string }> = {
  success: { icon: CheckCircle2, className: "text-emerald-500" },
  warning: { icon: AlertTriangle, className: "text-emerald-500" },
  error: { icon: AlertCircle, className: "text-rose-500" },
  info: { icon: Info, className: "text-sky-500" },
}

export default function NotificationsPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { t } = useZamzamLanguage()
  const [notifications, setNotifications] = useState<UserNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<"all" | "unread">("all")

  const load = async () => {
    if (!user) return
    try {
      const rows = await getUserNotifications(user.uid || user.id, 50)
      setNotifications(rows)
    } catch (error) {
      console.error("Failed to load notifications:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router])

  const unreadCount = notifications.filter((n) => !n.read).length
  const visible = filter === "unread" ? notifications.filter((n) => !n.read) : notifications

  const markRead = async (notification: UserNotification) => {
    if (!user || notification.read) return
    const id = notification.id ?? notification.notificationId
    if (!id) return
    try {
      await markNotificationAsRead(id, user.uid || user.id)
      setNotifications((prev) => prev.map((n) => (n === notification ? { ...n, read: true } : n)))
    } catch (error) {
      console.error("Failed to mark notification as read:", error)
    }
  }

  const markAllRead = async () => {
    if (!user) return
    try {
      await markAllNotificationsAsRead(user.uid || user.id)
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    } catch (error) {
      console.error("Failed to mark all as read:", error)
    }
  }

  const remove = async (notification: UserNotification) => {
    if (!user) return
    const id = notification.id ?? notification.notificationId
    if (!id) return
    try {
      await deleteUserNotification(user.uid || user.id, id)
      setNotifications((prev) => prev.filter((n) => n !== notification))
    } catch (error) {
      console.error("Failed to delete notification:", error)
    }
  }

  // (E) Shell-first: header + filter buttons render immediately; only the
  // list waits on Firestore (skeleton rows). Empty states stay hidden
  // until loading finishes so "No notifications yet" never flashes.
  const isLoading = authLoading || loading

  return (
    <PageShell
      eyebrow="Account"
      title={t.user.notificationsTitle}
      description={t.user.notificationsSubtitle}
      className="max-w-4xl"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={filter === "all" ? "default" : "outline"} size="sm" onClick={() => setFilter("all")}>
          {t.user.all} ({notifications.length})
        </Button>
        <Button variant={filter === "unread" ? "default" : "outline"} size="sm" onClick={() => setFilter("unread")}>
          {t.user.unread} ({unreadCount})
        </Button>
        <Button variant="ghost" size="sm" onClick={markAllRead} disabled={unreadCount === 0} className="ms-auto">
          <CheckCheck className="mr-2 h-4 w-4" />
          {t.user.markAllRead}
        </Button>
      </div>

      <UserAnnouncementsList />

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-emerald-500" />
            Your notifications
          </CardTitle>
          <CardDescription>Tap a notification to mark it as read.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <RowsSkeleton count={4} />
          ) : visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
              <p className="text-sm text-muted-foreground">
                {filter === "unread" ? "No unread notifications." : "No notifications yet."}
              </p>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/dashboard">Back to dashboard</Link>
              </Button>
            </div>
          ) : (
            visible.map((notification) => {
              const meta = typeMeta[notification.type] ?? typeMeta.info
              const Icon = meta.icon
              const when = parseDate(notification.createdAt)
              return (
                <div
                  key={notification.id ?? notification.notificationId}
                  className={`flex items-start gap-3 rounded-2xl border p-4 ${
                    notification.read ? "border-border/60 bg-muted/10" : "border-emerald-500/25 bg-emerald-500/5"
                  }`}
                >
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${meta.className}`} />
                  <button type="button" onClick={() => markRead(notification)} className="min-w-0 flex-1 text-start">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{notification.title}</p>
                      {!notification.read ? <Badge className="bg-emerald-500 text-xs text-black">New</Badge> : null}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{notification.message}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {when ? formatDistanceToNow(when, { addSuffix: true }) : ""}
                      {notification.actionUrl ? (
                        <>
                          {" · "}
                          <Link
                            href={notification.actionUrl}
                            className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {notification.actionText || "View"}
                          </Link>
                        </>
                      ) : null}
                    </p>
                  </button>
                  <div className="flex shrink-0 flex-col gap-1">
                    {!notification.read ? (
                      <Button variant="ghost" size="sm" onClick={() => markRead(notification)} title="Mark as read">
                        <Check className="h-4 w-4" />
                      </Button>
                    ) : null}
                    <Button variant="ghost" size="sm" onClick={() => remove(notification)} title="Delete">
                      ×
                    </Button>
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
