"use client"

/**
 * Admin — Chats / Inbox.
 * Lists every user's Investment Assistant thread with their live investment
 * summary beside the conversation; the admin replies in the same thread
 * (POST /api/chat/admin-reply verifies the admin role and notifies the user).
 */
import { useEffect, useMemo, useState } from "react"
import { MessageCircle, RefreshCw, RotateCcw, Send, Star, XCircle } from "lucide-react"

import { AdminPageHeader, AdminStatusPill } from "@/components/admin/admin-ui"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"
import {
  closeChatByAdmin,
  isChatThreadClosed,
  loadAdminChatUserInfo,
  loadChatSnapshot,
  type AdminChatUserInfo,
  markChatReadByAdmin,
  resolveHumanHandover,
  sendAdminChatReply,
  subscribeToAllChats,
  subscribeToChatMessages,
  type ChatMessage,
  type ChatThread,
} from "@/lib/chat-service"
import { formatCurrency, formatDate } from "@/lib/formatting"
import type { ChatSnapshot } from "@/lib/chat-assistant"

export default function AdminChatsPage() {
  const { toast } = useToast()
  const [threads, setThreads] = useState<ChatThread[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [snapshot, setSnapshot] = useState<ChatSnapshot | null>(null)
  const [userInfo, setUserInfo] = useState<AdminChatUserInfo | null>(null)
  const [reply, setReply] = useState("")
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [resolving, setResolving] = useState(false)
  const [closing, setClosing] = useState(false)

  // Deep link from a user profile (/admin/users/[id] → "Open support chat"):
  // preselect that user's thread once the list is open.
  useEffect(() => {
    try {
      const target = new URLSearchParams(window.location.search).get("user")
      if (target) setSelectedId(target)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    const unsub = subscribeToAllChats((rows) => {
      setThreads(rows)
      setLoading(false)
    })
    return () => unsub()
  }, [])

  useEffect(() => {
    if (!selectedId) return
    const unsub = subscribeToChatMessages(selectedId, setMessages)
    void markChatReadByAdmin(selectedId).catch(() => undefined)
    loadChatSnapshot(selectedId)
      .then(setSnapshot)
      .catch(() => setSnapshot(null))
    setUserInfo(null)
    loadAdminChatUserInfo(selectedId)
      .then(setUserInfo)
      .catch(() => setUserInfo(null))
    return () => unsub()
  }, [selectedId])

  const selected = useMemo(() => threads.find((t) => t.userId === selectedId) || null, [threads, selectedId])

  // Threads asking for a human sort first (stable sort keeps the
  // newest-first order inside each group); closed threads sort last.
  const sortedThreads = useMemo(
    () =>
      [...threads].sort(
        (a, b) =>
          Number(b.needsHuman || false) - Number(a.needsHuman || false) ||
          Number(isChatThreadClosed(a)) - Number(isChatThreadClosed(b)),
      ),
    [threads],
  )

  const sendReply = async () => {
    const clean = reply.trim()
    if (!clean || !selectedId || sending) return
    setSending(true)
    try {
      await sendAdminChatReply(selectedId, clean)
      setReply("")
    } catch (error: any) {
      toast({ title: "Reply failed", description: error?.message || "Could not send the reply.", variant: "destructive" })
    } finally {
      setSending(false)
    }
  }

  // Hand the thread back to auto-replies: clears needsHuman and posts the
  // assistant's hand-back message in the user's language (server-side).
  const resolveHandover = async () => {
    if (!selectedId || resolving) return
    setResolving(true)
    try {
      await resolveHumanHandover(selectedId)
      toast({ title: "Handed back to auto-replies", description: "The assistant will answer this thread again." })
    } catch (error: any) {
      toast({ title: "Could not hand back", description: error?.message || "Please try again.", variant: "destructive" })
    } finally {
      setResolving(false)
    }
  }

  // Close the thread (SEPARATE from resolve): posts the closing reply
  // from support and ends the thread — the user sees "This chat is
  // closed" + the 5-star rating prompt and can start a new chat.
  const closeChat = async () => {
    if (!selectedId || closing) return
    setClosing(true)
    try {
      await closeChatByAdmin(selectedId)
      toast({ title: "Chat closed", description: "The closing reply was posted and the thread is closed." })
    } catch (error: any) {
      toast({ title: "Could not close the chat", description: error?.message || "Please try again.", variant: "destructive" })
    } finally {
      setClosing(false)
    }
  }

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        eyebrow="Support"
        title="Chats — Investment Assistant"
        description="Every user's assistant thread, with their live investment summary beside it. Your replies appear in the user's chat and notify them."
        accent="cyan"
      />
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-lg shadow-cyan-500/30">
                <MessageCircle className="h-4 w-4" />
              </span>
              Conversations ({threads.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin text-cyan-600 dark:text-cyan-300" /> Loading…
              </p>
            ) : threads.length === 0 ? (
              <p className="text-sm text-muted-foreground">No chats yet. Threads appear when a user opens the assistant.</p>
            ) : (
              sortedThreads.map((t) => (
                <button
                  key={t.userId}
                  type="button"
                  onClick={() => setSelectedId(t.userId)}
                  className={`adm-hoverable min-h-11 w-full rounded-2xl border-2 p-3.5 text-start transition-colors ${
                    selectedId === t.userId
                      ? "border-cyan-400 bg-cyan-500/10 shadow-lg shadow-cyan-500/10 dark:border-cyan-500/60"
                      : "border-slate-200/80 bg-white/60 hover:border-cyan-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-cyan-500/40"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{t.userName || t.userEmail || t.userId}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {t.needsHuman ? <AdminStatusPill status="failed" label="Needs human" /> : null}
                      {isChatThreadClosed(t) ? <AdminStatusPill status="closed" label="Closed" /> : null}
                      {typeof (t.rating ?? t.lastRating) === "number" ? (
                        <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-500 hover:to-orange-500">
                          <Star className="mr-1 h-3 w-3 fill-white" /> {t.rating ?? t.lastRating}/5
                        </Badge>
                      ) : null}
                      {t.unreadAdmin ? (
                        <Badge className="bg-gradient-to-r from-cyan-500 to-sky-600 text-white">{t.unreadAdmin} new</Badge>
                      ) : null}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">{t.userEmail}</span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{t.lastMessage || "—"}</span>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          {!selected ? (
            <CardContent className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a conversation to read it and reply.
            </CardContent>
          ) : (
            <>
              <CardHeader className="border-b border-slate-200/80 dark:border-slate-800">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {selected.userName || selected.userEmail}
                  {selected.needsHuman ? (
                    <AdminStatusPill status="failed" label="Needs human — auto-replies paused" />
                  ) : null}
                  {isChatThreadClosed(selected) ? (
                    <AdminStatusPill
                      status="closed"
                      label={`Closed${selected.closedReason ? ` (${selected.closedReason === "admin" ? "by admin" : "12h inactivity"})` : ""}`}
                    />
                  ) : null}
                  {typeof (selected.rating ?? selected.lastRating) === "number" ? (
                    <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-500 hover:to-orange-500">
                      <Star className="mr-1 h-3 w-3 fill-white" /> Rated {selected.rating ?? selected.lastRating}/5
                    </Badge>
                  ) : null}
                </CardTitle>
                <p className="text-xs text-muted-foreground">{selected.userEmail}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selected.needsHuman ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void resolveHandover()}
                      disabled={resolving}
                      className="min-h-11 gap-2 border-2 border-emerald-300 bg-emerald-500/10 font-semibold text-emerald-700 hover:bg-emerald-500/20 hover:text-emerald-800 dark:border-emerald-500/40 dark:text-emerald-300"
                    >
                      <RotateCcw className="h-4 w-4" />
                      {resolving ? "Handing back…" : "Resolve — hand back to auto-replies"}
                    </Button>
                  ) : null}
                  {!isChatThreadClosed(selected) ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void closeChat()}
                      disabled={closing}
                      className="min-h-11 gap-2 border-2 border-rose-300 bg-rose-500/5 font-semibold text-rose-600 hover:bg-rose-500/15 hover:text-rose-700 dark:border-rose-500/40 dark:text-rose-400"
                    >
                      <XCircle className="h-4 w-4" />
                      {closing ? "Closing…" : "Close chat"}
                    </Button>
                  ) : null}
                </div>
                {userInfo ? (
                  <div className="mt-3 rounded-3xl border-2 border-cyan-300/60 bg-cyan-500/5 p-4 dark:border-cyan-500/30">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      User info
                      {userInfo.level > 0 ? (
                        <span className="ml-2 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-600 px-2.5 py-0.5 text-[11px] font-bold normal-case tracking-normal text-white shadow-lg shadow-violet-500/30">
                          Level {userInfo.level}
                        </span>
                      ) : null}
                    </p>
                    <div className="mt-2 grid gap-2 text-xs sm:grid-cols-4">
                      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                        <p className="text-muted-foreground">Name / email</p>
                        <p className="mt-0.5 truncate text-sm font-bold">{userInfo.displayName || "—"}</p>
                        <p className="truncate text-muted-foreground">{userInfo.email || selected.userEmail || "—"}</p>
                      </div>
                      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                        <p className="text-muted-foreground">Main balance</p>
                        <p className="mt-0.5 text-sm font-bold">{formatCurrency(userInfo.mainBalance)}</p>
                        <p className="text-muted-foreground">Earning {formatCurrency(userInfo.earningBalance)}</p>
                      </div>
                      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                        <p className="text-muted-foreground">Total invested</p>
                        <p className="mt-0.5 text-sm font-bold">{formatCurrency(userInfo.totalInvested)}</p>
                        <p className="text-muted-foreground">
                          {userInfo.activeInvestments} active
                          {snapshot ? ` · earned ${formatCurrency(snapshot.totalEarned)}` : ""}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                        <p className="text-muted-foreground">Last deposit</p>
                        {userInfo.lastDeposit ? (
                          <>
                            <p className="mt-0.5 text-sm font-bold capitalize">
                              {userInfo.lastDeposit.status} · {formatCurrency(userInfo.lastDeposit.amount)}
                            </p>
                            <p className="text-muted-foreground">
                              {userInfo.lastDeposit.createdAt ? formatDate(userInfo.lastDeposit.createdAt) : "—"}
                            </p>
                          </>
                        ) : (
                          <p className="mt-0.5 text-sm font-bold">No deposits</p>
                        )}
                      </div>
                      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                        <p className="text-muted-foreground">Referrals</p>
                        <p className="mt-0.5 text-sm font-bold">{userInfo.referralCount}</p>
                        {snapshot ? (
                          <p className="text-muted-foreground">Earned {formatCurrency(snapshot.referralEarnings)}</p>
                        ) : null}
                      </div>
                      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                        <p className="text-muted-foreground">Account created</p>
                        <p className="mt-0.5 text-sm font-bold">
                          {userInfo.accountCreatedAt ? formatDate(userInfo.accountCreatedAt) : "—"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                        <p className="text-muted-foreground">Language</p>
                        <p className="mt-0.5 text-sm font-bold uppercase">
                          {userInfo.language || selected.language || "—"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                        <p className="text-muted-foreground">User ID</p>
                        <p className="mt-0.5 truncate font-mono text-[11px] font-semibold">{selected.userId}</p>
                      </div>
                    </div>
                    {snapshot?.activeInvestments[0] ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Daily {formatCurrency(snapshot.activeInvestments.reduce((sum, i) => sum + i.dailyProfit, 0))} ·{" "}
                        {snapshot.activeInvestments[0].tierName} · {snapshot.activeInvestments[0].daysLeft} days left ·
                        unlocks{" "}
                        {snapshot.activeInvestments[0].lockUntil
                          ? formatDate(snapshot.activeInvestments[0].lockUntil)
                          : "—"}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                <div className="max-h-[420px] space-y-3 overflow-y-auto">
                  {messages.map((m) => (
                    <div key={m.id} className={`flex ${m.sender === "admin" ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[85%] whitespace-pre-wrap rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                          m.sender === "admin"
                            ? "rounded-ee-md bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/25"
                            : m.sender === "assistant"
                              ? "rounded-es-md border-2 border-cyan-300/60 bg-cyan-500/10 text-slate-800 dark:border-cyan-500/30 dark:text-slate-100"
                              : "rounded-es-md border border-slate-200 bg-white/80 text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
                        }`}
                      >
                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider opacity-70">
                          {m.sender === "admin" ? "You (admin)" : m.sender === "assistant" ? "Assistant" : "User"}
                        </p>
                        {m.text}
                      </div>
                    </div>
                  ))}
                </div>
                {isChatThreadClosed(selected) ? (
                  <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-500/5 px-3 py-3 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    This chat is closed — the user can start a new chat from their panel.
                  </p>
                ) : (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void sendReply()
                    }}
                  >
                    <Input
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder="Reply in this thread…"
                      className="h-11 flex-1"
                    />
                    <Button type="submit" disabled={sending || !reply.trim()} className="h-11 min-h-11 bg-gradient-to-r from-indigo-600 to-violet-600 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500">
                      <Send className="h-4 w-4" />
                      Send
                    </Button>
                  </form>
                )}
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  )
}
