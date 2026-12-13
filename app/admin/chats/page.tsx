"use client"

/**
 * Admin — Chats / Inbox.
 * Lists every user's Investment Assistant thread with their live investment
 * summary beside the conversation; the admin replies in the same thread
 * (POST /api/chat/admin-reply verifies the admin role and notifies the user).
 */
import { useEffect, useMemo, useState } from "react"
import { Headset, MessageCircle, RefreshCw, RotateCcw, Send, Star, XCircle } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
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
    <PageShell
      eyebrow="Support"
      title="Chats — Investment Assistant"
      description="Every user's assistant thread, with their live investment summary beside it. Your replies appear in the user's chat and notify them."
    >
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card className="border-border/70 bg-card/80">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageCircle className="h-4 w-4 text-emerald-500" />
              Conversations ({threads.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin" /> Loading…
              </p>
            ) : threads.length === 0 ? (
              <p className="text-sm text-muted-foreground">No chats yet. Threads appear when a user opens the assistant.</p>
            ) : (
              sortedThreads.map((t) => (
                <button
                  key={t.userId}
                  type="button"
                  onClick={() => setSelectedId(t.userId)}
                  className={`w-full rounded-xl border p-3 text-start ${
                    selectedId === t.userId ? "border-[#C9A227]/60 bg-[#f3e8cf]/40 dark:bg-amber-400/10" : "border-border/60 bg-muted/20"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{t.userName || t.userEmail || t.userId}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {t.needsHuman ? (
                        <Badge className="bg-red-600 text-white hover:bg-red-600">
                          <Headset className="mr-1 h-3 w-3" /> Needs human
                        </Badge>
                      ) : null}
                      {isChatThreadClosed(t) ? (
                        <Badge variant="outline" className="text-muted-foreground">
                          <XCircle className="mr-1 h-3 w-3" /> Closed
                        </Badge>
                      ) : null}
                      {typeof t.rating === "number" ? (
                        <Badge className="bg-[#C9A227] text-black hover:bg-[#C9A227]">
                          <Star className="mr-1 h-3 w-3 fill-black" /> {t.rating}/5
                        </Badge>
                      ) : null}
                      {t.unreadAdmin ? <Badge className="bg-[#C9A227] text-black">{t.unreadAdmin} new</Badge> : null}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">{t.userEmail}</span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{t.lastMessage || "—"}</span>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/80">
          {!selected ? (
            <CardContent className="p-6 text-sm text-muted-foreground">
              Select a conversation to read it and reply.
            </CardContent>
          ) : (
            <>
              <CardHeader className="border-b border-border/60">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  {selected.userName || selected.userEmail}
                  {selected.needsHuman ? (
                    <Badge className="bg-red-600 text-white hover:bg-red-600">
                      <Headset className="mr-1 h-3 w-3" /> Needs human — auto-replies paused
                    </Badge>
                  ) : null}
                  {isChatThreadClosed(selected) ? (
                    <Badge variant="outline" className="text-muted-foreground">
                      <XCircle className="mr-1 h-3 w-3" /> Closed
                      {selected.closedReason ? ` (${selected.closedReason === "admin" ? "by admin" : "24h inactivity"})` : ""}
                    </Badge>
                  ) : null}
                  {typeof selected.rating === "number" ? (
                    <Badge className="bg-[#C9A227] text-black hover:bg-[#C9A227]">
                      <Star className="mr-1 h-3 w-3 fill-black" /> Rated {selected.rating}/5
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
                      className="gap-2 border-[#C9A227]/60 text-[#b98a2f] hover:bg-[#E8C15A]/10"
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
                      className="gap-2 border-red-500/60 text-red-600 hover:bg-red-500/10 dark:text-red-400"
                    >
                      <XCircle className="h-4 w-4" />
                      {closing ? "Closing…" : "Close chat"}
                    </Button>
                  ) : null}
                </div>
                {userInfo ? (
                  <div className="mt-3 rounded-xl border border-[#C9A227]/40 bg-[#f3e8cf]/40 p-3 dark:bg-amber-400/5">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      User info
                      {userInfo.level > 0 ? (
                        <span className="ml-2 rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] px-2 py-0.5 text-[11px] font-bold normal-case tracking-normal text-black">
                          Level {userInfo.level}
                        </span>
                      ) : null}
                    </p>
                    <div className="mt-2 grid gap-2 text-xs sm:grid-cols-4">
                      <div className="rounded-lg bg-card/70 p-2.5">
                        <p className="text-muted-foreground">Name / email</p>
                        <p className="mt-0.5 truncate text-sm font-bold">{userInfo.displayName || "—"}</p>
                        <p className="truncate text-muted-foreground">{userInfo.email || selected.userEmail || "—"}</p>
                      </div>
                      <div className="rounded-lg bg-card/70 p-2.5">
                        <p className="text-muted-foreground">Main balance</p>
                        <p className="mt-0.5 text-sm font-bold">{formatCurrency(userInfo.mainBalance)}</p>
                        <p className="text-muted-foreground">Earning {formatCurrency(userInfo.earningBalance)}</p>
                      </div>
                      <div className="rounded-lg bg-card/70 p-2.5">
                        <p className="text-muted-foreground">Total invested</p>
                        <p className="mt-0.5 text-sm font-bold">{formatCurrency(userInfo.totalInvested)}</p>
                        <p className="text-muted-foreground">
                          {userInfo.activeInvestments} active
                          {snapshot ? ` · earned ${formatCurrency(snapshot.totalEarned)}` : ""}
                        </p>
                      </div>
                      <div className="rounded-lg bg-card/70 p-2.5">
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
                      <div className="rounded-lg bg-card/70 p-2.5">
                        <p className="text-muted-foreground">Referrals</p>
                        <p className="mt-0.5 text-sm font-bold">{userInfo.referralCount}</p>
                        {snapshot ? (
                          <p className="text-muted-foreground">Earned {formatCurrency(snapshot.referralEarnings)}</p>
                        ) : null}
                      </div>
                      <div className="rounded-lg bg-card/70 p-2.5">
                        <p className="text-muted-foreground">Account created</p>
                        <p className="mt-0.5 text-sm font-bold">
                          {userInfo.accountCreatedAt ? formatDate(userInfo.accountCreatedAt) : "—"}
                        </p>
                      </div>
                      <div className="rounded-lg bg-card/70 p-2.5">
                        <p className="text-muted-foreground">Language</p>
                        <p className="mt-0.5 text-sm font-bold uppercase">
                          {userInfo.language || selected.language || "—"}
                        </p>
                      </div>
                      <div className="rounded-lg bg-card/70 p-2.5">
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
                        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          m.sender === "admin"
                            ? "bg-[#E8C15A] text-black dark:bg-[#0f4d38] dark:text-white"
                            : m.sender === "assistant"
                              ? "border border-[#C9A227]/40 bg-[#f3e8cf]/60 text-foreground dark:bg-amber-400/10"
                              : "border border-border/70 bg-muted/30 text-foreground"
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
                  <p className="rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5 text-center text-sm text-muted-foreground">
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
                    <Button type="submit" disabled={sending || !reply.trim()} className="h-11 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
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
    </PageShell>
  )
}
