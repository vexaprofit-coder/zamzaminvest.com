"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore"
import { Bell, Send, Sparkles } from "lucide-react"

import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { formatDateTime } from "@/lib/formatting"
import { IPHONE_DRAW_ANNOUNCEMENT } from "@/lib/gifts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AdminPageHeader, AdminStatusPill } from "@/components/admin/admin-ui"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"

interface AnnouncementHistoryItem {
  id: string
  title?: string
  message?: string
  active?: boolean
  sendAsNotification?: boolean
  createdAt?: any
}

export default function AdminAnnouncementsPage() {
  const [title, setTitle] = useState("")
  const [message, setMessage] = useState("")
  const [sendAsNotification, setSendAsNotification] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [history, setHistory] = useState<AnnouncementHistoryItem[]>([])
  const [historyBusyId, setHistoryBusyId] = useState<string | null>(null)
  const { toast } = useToast()
  const router = useRouter()
  const { user } = useAuth()

  useEffect(() => {
    // Admin only — the admin layout also gates, this is the page-level check.
    if (!user) {
      router.push("/admin-login")
      return
    }
    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }
  }, [user, router])

  useEffect(() => {
    const firestore = getFirebaseFirestore()
    if (!firestore) {
      return
    }

    const historyQuery = query(collection(firestore, "adminAnnouncements"), orderBy("createdAt", "desc"), limit(5))
    const unsubscribe = onSnapshot(historyQuery, (snapshot) => {
      setHistory(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })) as AnnouncementHistoryItem[])
    })

    return () => unsubscribe()
  }, [])

  const previewTitle = title.trim() || "Announcement title"
  const previewMessage = message.trim() || "Your message preview will appear here."

  const getAdminToken = async () => {
    const auth = getFirebaseAuth()
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
    if (!token) throw new Error("Missing admin auth token")
    return token
  }

  // Activate / deactivate: deactivated announcements stop showing on user
  // dashboards (user feed filters active == true). No page reload needed —
  // the live history listener updates the list.
  const handleToggleActive = async (item: AnnouncementHistoryItem) => {
    setHistoryBusyId(item.id)
    try {
      const res = await fetch("/api/admin/announcements", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await getAdminToken()}`,
        },
        body: JSON.stringify({ id: item.id, active: item.active === false }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || "Failed to update announcement")
      toast({
        title: item.active === false ? "Announcement activated" : "Announcement deactivated",
        description:
          item.active === false
            ? "Users will see it on their dashboard again."
            : "It no longer shows on user dashboards.",
      })
    } catch (error: any) {
      toast({ title: "Update failed", description: error?.message || "Try again.", variant: "destructive" })
    } finally {
      setHistoryBusyId(null)
    }
  }

  const handleDelete = async (item: AnnouncementHistoryItem) => {
    if (!confirm(`Delete this announcement permanently?\n\n"${item.title || "Untitled announcement"}"`)) return
    setHistoryBusyId(item.id)
    try {
      const res = await fetch("/api/admin/announcements", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await getAdminToken()}`,
        },
        body: JSON.stringify({ id: item.id }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || "Failed to delete announcement")
      toast({ title: "Announcement deleted" })
    } catch (error: any) {
      toast({ title: "Delete failed", description: error?.message || "Try again.", variant: "destructive" })
    } finally {
      setHistoryBusyId(null)
    }
  }

  const deliveryLabel = useMemo(
    () => (sendAsNotification ? "Dashboard + notifications inbox" : "Dashboard only"),
    [sendAsNotification],
  )

  const handleSubmit = async () => {
    if (!title.trim() || !message.trim()) {
      toast({ title: "Missing details", description: "Please add a title and message.", variant: "destructive" })
      return
    }

    try {
      setSubmitting(true)
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) {
        throw new Error("Missing admin auth token")
      }
      const res = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          message,
          sendAsNotification,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data?.error || "Failed to send announcement")
      }

      toast({ title: "Announcement sent", description: "Users will see it on their dashboard." })
      setTitle("")
      setMessage("")
    } catch (error: any) {
      toast({ title: "Failed to send", description: error?.message || "Try again.", variant: "destructive" })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        eyebrow="Broadcast Desk"
        title="Announcements"
        description="Publish updates to the dashboard and optionally push them into the user notifications inbox."
        accent="amber"
        actions={(
          <Button variant="outline" onClick={() => router.back()} className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:text-indigo-300">
            Back
          </Button>
        )}
      />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30">
                <Bell className="h-5 w-5" />
              </span>
              <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Broadcast update</CardTitle>
            </div>
            <CardDescription>This message becomes part of the active admin announcement stream.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="announcement-title" className="font-semibold text-slate-700 dark:text-slate-200">Title</Label>
              <Input
                id="announcement-title"
                placeholder="New market update"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="announcement-message" className="font-semibold text-slate-700 dark:text-slate-200">Message</Label>
              <Textarea
                id="announcement-message"
                placeholder="Write the announcement details..."
                rows={6}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </div>

            {/* iPhone lucky draw template (2026-12-04, item I3): fills
                the form with the trilingual draw text. The admin can edit
                it before sending — the broadcast flow itself is unchanged. */}
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full border-2 border-dashed border-amber-400/70 bg-amber-500/5 font-semibold text-amber-700 hover:bg-amber-500/15 hover:text-amber-800 dark:border-amber-500/40 dark:text-amber-300"
              onClick={() => {
                setTitle(IPHONE_DRAW_ANNOUNCEMENT.title)
                setMessage(IPHONE_DRAW_ANNOUNCEMENT.message)
              }}
            >
              Use iPhone lucky draw template
            </Button>

            <div className="flex items-center justify-between gap-4 rounded-2xl border-2 border-amber-300/60 bg-amber-500/5 px-4 py-3 dark:border-amber-500/30">
              <div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  Delivery
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{deliveryLabel}</div>
              </div>
              <Switch checked={sendAsNotification} onCheckedChange={setSendAsNotification} />
            </div>

            <Button className="w-full min-h-11 bg-gradient-to-r from-indigo-600 to-violet-600 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Sending..." : "Send announcement"}
              <Send className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader>
              <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Preview</CardTitle>
              <CardDescription>What users will see after you publish this update.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-3xl border-2 border-amber-300/60 bg-gradient-to-br from-amber-500/15 via-white/40 to-fuchsia-500/10 p-5 dark:border-amber-500/30 dark:via-slate-900/40">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-300">Live preview</div>
                    <div className="mt-2 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">{previewTitle}</div>
                  </div>
                  <Badge variant="outline" className="border-amber-400/60 bg-amber-500/10 font-bold text-amber-700 dark:text-amber-300">{deliveryLabel}</Badge>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{previewMessage}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader>
              <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Recent history</CardTitle>
              <CardDescription>Latest admin broadcasts for quick reference.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">No announcements sent yet.</p>
              ) : (
                history.map((item) => (
                  <div key={item.id} className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/60 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{item.title || "Untitled announcement"}</div>
                        <div className="mt-1 text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <Badge variant="outline" className="border-sky-300/70 bg-sky-500/10 font-bold text-sky-700 dark:border-sky-500/40 dark:text-sky-300">
                          {item.sendAsNotification ? "notification + inbox" : "dashboard only"}
                        </Badge>
                        <AdminStatusPill
                          status={item.active === false ? "closed" : "active"}
                          label={item.active === false ? "Inactive" : "Active"}
                        />
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-4 text-sm text-muted-foreground">{item.message || ""}</p>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleToggleActive(item)}
                        disabled={historyBusyId === item.id}
                        className={
                          item.active === false
                            ? "min-h-11 border-2 border-emerald-300 bg-emerald-500/10 font-semibold text-emerald-700 hover:bg-emerald-500/20 hover:text-emerald-800 dark:border-emerald-500/40 dark:text-emerald-300"
                            : "min-h-11 border-2 border-amber-300 bg-amber-500/10 font-semibold text-amber-700 hover:bg-amber-500/20 hover:text-amber-800 dark:border-amber-500/40 dark:text-amber-300"
                        }
                      >
                        {item.active === false ? "Activate" : "Deactivate"}
                      </Button>
                      <Button
                        variant="ghost"
                        className="min-h-11 font-semibold text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
                        onClick={() => handleDelete(item)}
                        disabled={historyBusyId === item.id}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
