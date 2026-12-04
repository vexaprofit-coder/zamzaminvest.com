"use client"

/**
 * User-side announcements (2026-12-04, item F).
 *
 * The admin broadcast flow writes to `adminAnnouncements` (active=true) and
 * used to surface only as a bell notification — the announcement itself was
 * never shown to the user. These components render the actual announcement:
 *
 * - <UserAnnouncements /> — dismissible banner cards at the top of the user
 *   dashboard (title + message + date). Dismissal is remembered per user in
 *   localStorage (`zamzam:dismissed-announcements:<uid>`), so a dismissed
 *   announcement stays dismissed for that user but is still re-readable in
 *   the notifications page list below.
 * - <UserAnnouncementsList /> — all active announcements, shown on the
 *   notifications page so the user can re-read them (including ones they
 *   dismissed on the dashboard).
 *
 * Admin-authored text is rendered as stored, never auto-translated. Works in
 * both dark and light themes (theme-aware Card/muted classes).
 */
import { useEffect, useState } from "react"
import { Megaphone, X } from "lucide-react"

import { getActiveAdminAnnouncements, type AdminAnnouncement } from "@/lib/admin-announcements-service"
import { formatDateTime } from "@/lib/formatting"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

const dismissedKey = (uid: string) => `zamzam:dismissed-announcements:${uid}`

const readDismissed = (uid: string): Set<string> => {
  try {
    const raw = localStorage.getItem(dismissedKey(uid))
    if (!raw) return new Set()
    return new Set(JSON.parse(raw) as string[])
  } catch {
    return new Set()
  }
}

const useAnnouncements = () => {
  const { user } = useAuth()
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([])
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!user) return
    setDismissed(readDismissed(user.uid || user.id))
    let cancelled = false
    getActiveAdminAnnouncements(10).then((rows) => {
      if (!cancelled) setAnnouncements(rows)
    })
    return () => {
      cancelled = true
    }
  }, [user])

  const dismiss = (id: string) => {
    if (!user) return
    const uid = user.uid || user.id
    const next = new Set(dismissed)
    next.add(id)
    setDismissed(next)
    try {
      localStorage.setItem(dismissedKey(uid), JSON.stringify([...next]))
    } catch {
      // Storage unavailable — the banner just shows again next visit.
    }
  }

  return { announcements, dismissed, dismiss }
}

export function UserAnnouncements() {
  const { t } = useZamzamLanguage()
  const { announcements, dismissed, dismiss } = useAnnouncements()
  const visible = announcements.filter((item) => !dismissed.has(item.id))
  if (visible.length === 0) return null

  return (
    <div className="space-y-3" role="region" aria-label={t.announcements.title}>
      {visible.map((item) => (
        <Card key={item.id} className="border border-amber-500/40 bg-amber-500/10">
          <CardContent className="flex items-start gap-3 p-4">
            <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold leading-snug">{item.title || t.announcements.title}</h2>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{item.message || ""}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => dismiss(item.id)}
              aria-label={t.announcements.dismiss}
              title={t.announcements.dismiss}
            >
              <X className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function UserAnnouncementsList() {
  const { t } = useZamzamLanguage()
  const { announcements } = useAnnouncements()
  if (announcements.length === 0) return null

  return (
    <Card className="border border-border/70 bg-card/85">
      <CardContent className="space-y-3 p-4 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Megaphone className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          {t.announcements.title}
        </h2>
        {announcements.map((item) => (
          <div key={item.id} className="rounded-xl border border-border/60 bg-muted/20 p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold leading-snug">{item.title || t.announcements.title}</h3>
              <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{item.message || ""}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
