"use client"

import { useEffect, useRef, useState } from "react"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { AlertTriangle, Bell, CheckCheck, CheckCircle2, Info, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { UserNotification } from "@/lib/notification-service"
import { useNotifications } from "@/contexts/notifications-context"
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
  // Same shared list/count as the bell everywhere (2026-12-20): no
  // separate fetch here, so this page can never disagree with the badge.
  const { notifications, loading, markAllRead, remove } = useNotifications()
  const [filter, setFilter] = useState<"all" | "unread">("all")
  // Items that were unread when this page was opened keep their "New"
  // pill for this visit, even though viewing clears the badge.
  const [justSeenIds, setJustSeenIds] = useState<Set<string>>(new Set())
  const clearedRef = useRef(false)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    // Viewed = read, same as opening the bell dropdown. No tapping
    // each notification to clear it.
    if (!loading && !clearedRef.current) {
      clearedRef.current = true
      const freshIds = notifications
        .filter((n) => !n.read)
        .map((n) => (n.id ?? n.notificationId) as string)
        .filter(Boolean)
      if (freshIds.length > 0) {
        setJustSeenIds(new Set(freshIds))
        void markAllRead()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router, loading])

  const isFresh = (n: UserNotification) =>
    !n.read || justSeenIds.has((n.id ?? n.notificationId) as string)
  const unreadCount = notifications.filter(isFresh).length
  const visible = filter === "unread" ? notifications.filter(isFresh) : notifications

  const markAll = async () => {
    const freshIds = notifications
      .filter((n) => !n.read)
      .map((n) => (n.id ?? n.notificationId) as string)
      .filter(Boolean)
    if (freshIds.length > 0) {
      setJustSeenIds((prev) => new Set([...prev, ...freshIds]))
      await markAllRead()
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
        <Button variant="ghost" size="sm" onClick={markAll} disabled={unreadCount === 0} className="ms-auto">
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
          <CardDescription>Opening this page clears the bell badge. New items stay highlighted for this visit.</CardDescription>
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
                    isFresh(notification)
                      ? "border-emerald-500/25 bg-emerald-500/5"
                      : "border-border/60 bg-muted/10"
                  }`}
                >
                  <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${meta.className}`} />
                  <div className="min-w-0 flex-1 text-start">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{notification.title}</p>
                      {isFresh(notification) ? <Badge className="bg-emerald-500 text-xs text-black">New</Badge> : null}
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
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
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
