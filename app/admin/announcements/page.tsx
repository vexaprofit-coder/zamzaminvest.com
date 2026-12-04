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
import { PageShell } from "@/components/ui/page-shell"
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
    <PageShell
      eyebrow="Broadcast Desk"
      title="Announcements"
      description="Publish updates to the dashboard and optionally push them into the user notifications inbox."
      actions={
        <Button variant="outline" onClick={() => router.back()}>
          Back
        </Button>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-border/70 bg-card/80 shadow-xl">
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-600">
              <Bell className="h-5 w-5" />
              <CardTitle>Broadcast update</CardTitle>
            </div>
            <CardDescription>This message becomes part of the active admin announcement stream.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="announcement-title">Title</Label>
              <Input
                id="announcement-title"
                placeholder="New market update"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="announcement-message">Message</Label>
              <Textarea
                id="announcement-message"
                placeholder="Write the announcement details..."
                rows={6}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </div>

            {/* iPhone 17 Pro Max draw template (2026-12-04, item I3): fills
                the form with the trilingual draw text. The admin can edit
                it before sending — the broadcast flow itself is unchanged. */}
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                setTitle(IPHONE_DRAW_ANNOUNCEMENT.title)
                setMessage(IPHONE_DRAW_ANNOUNCEMENT.message)
              }}
            >
              Use iPhone 17 Pro Max draw template
            </Button>

            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-4 py-3">
              <div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Sparkles className="h-4 w-4 text-emerald-500" />
                  Delivery
                </div>
                <div className="mt-1 text-sm font-medium">{deliveryLabel}</div>
              </div>
              <Switch checked={sendAsNotification} onCheckedChange={setSendAsNotification} />
            </div>

            <Button className="w-full" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Sending..." : "Send announcement"}
              <Send className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-border/70 bg-card/80">
            <CardHeader>
              <CardTitle>Preview</CardTitle>
              <CardDescription>What users will see after you publish this update.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 to-sky-500/10 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400">Live preview</div>
                    <div className="mt-2 text-lg font-semibold">{previewTitle}</div>
                  </div>
                  <Badge variant="outline">{deliveryLabel}</Badge>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{previewMessage}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/80">
            <CardHeader>
              <CardTitle>Recent history</CardTitle>
              <CardDescription>Latest admin broadcasts for quick reference.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">No announcements sent yet.</p>
              ) : (
                history.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-border/70 bg-muted/25 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-medium">{item.title || "Untitled announcement"}</div>
                        <div className="mt-1 text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <Badge variant="outline">
                          {item.sendAsNotification ? "notification + inbox" : "dashboard only"}
                        </Badge>
                        <Badge variant={item.active === false ? "outline" : "secondary"}>
                          {item.active === false ? "Inactive" : "Active"}
                        </Badge>
                      </div>
                    </div>
                    <p className="mt-3 line-clamp-4 text-sm text-muted-foreground">{item.message || ""}</p>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleActive(item)}
                        disabled={historyBusyId === item.id}
                      >
                        {item.active === false ? "Activate" : "Deactivate"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-700 dark:text-red-400"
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
    </PageShell>
  )
}
