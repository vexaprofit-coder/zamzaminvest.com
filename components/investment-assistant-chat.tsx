"use client"

/**
 * Zamzam Invest — Investment Assistant chat panel.
 * Opened from the signed-in navigation's "Contact Support" entry (owner
 * 2026-12-13: no floating chat button, like the big apps) via the
 * OPEN_SUPPORT_CHAT_EVENT window event. Panel shows the user's live
 * summary and a rule-based assistant that answers from their real
 * Firestore data (no AI key). Suggestion chips for the common questions.
 * Only rendered for signed-in users; guests use the contact page.
 */
export const OPEN_SUPPORT_CHAT_EVENT = "zamzam:open-support-chat"

export function openSupportChat() {
  window.dispatchEvent(new Event(OPEN_SUPPORT_CHAT_EVENT))
}
import { useEffect, useMemo, useRef, useState } from "react"
import { Bot, ChevronDown, Headset, MessageSquarePlus, Send, Star, X } from "lucide-react"

import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import {
  buildGreeting,
  detectChatIntent,
  type ChatSnapshot,
} from "@/lib/chat-assistant"
import {
  ensureChatDoc,
  filterMessagesForThread,
  getThreadLastActivityMs,
  getThreadStartedAtMs,
  isChatThreadClosed,
  loadChatSnapshot,
  markChatReadByUser,
  expireChatSessionIfStale,
  postAssistantMessage,
  postUserMessageWithAssistantReply,
  requestHumanHandover,
  sendUserChatMessage,
  startNewChat,
  submitChatRating,
  subscribeToChatMessages,
  subscribeToChatThread,
  type ChatMessage,
  type ChatThread,
} from "@/lib/chat-service"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"

export function InvestmentAssistantChat() {
  const { user } = useAuth()
  const { t, lang } = useZamzamLanguage()
  const [open, setOpen] = useState(false)
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([])
  const [snapshot, setSnapshot] = useState<ChatSnapshot | null>(null)
  const [thread, setThread] = useState<ChatThread | null>(null)
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)
  const [snapshotError, setSnapshotError] = useState(false)
  const [chatError, setChatError] = useState(false)
  const [requestingHuman, setRequestingHuman] = useState(false)
  const [showHandoverOffer, setShowHandoverOffer] = useState(false)
  const [rating, setRating] = useState<number | null>(null)
  const [hoverRating, setHoverRating] = useState(0)
  const [submittingRating, setSubmittingRating] = useState(false)
  const [startingNewChat, setStartingNewChat] = useState(false)
  // Minimize (owner 2026-12-20): panel shrinks to a waiting bubble so
  // the user can keep waiting for the admin without the panel covering
  // the page. Unread badge counts admin replies that land while the
  // panel is minimized or closed.
  const [minimized, setMinimized] = useState(false)
  const [showCloseConfirm, setShowCloseConfirm] = useState(false)
  const [unreadAdmin, setUnreadAdmin] = useState(0)
  const panelVisibleRef = useRef(false)
  const greetedRef = useRef(false)
  // Admin-reply sound (owner 2026-12-14: sound instead of email +
  // notification per chat message). Tracks admin message ids already
  // seen so history replay / re-renders never re-sound.
  const seenAdminIdsRef = useRef<Set<string>>(new Set())
  const soundInitRef = useRef(false)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const expiryKeyRef = useRef("")
  const bottomRef = useRef<HTMLDivElement>(null)
  const { toast } = useToast()

  const uid = user?.uid || (user as any)?.id || ""

  // Short two-note chime via WebAudio — no audio asset. Browsers block
  // audio before the user interacts with the page, so the context is
  // created/resumed on first pointer/key interaction and every failure
  // is silent.
  const playAdminReplySound = async () => {
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext
      if (!Ctx) return
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
      const ctx = audioCtxRef.current
      // Await the resume: checking state right after resume() still
      // reads "suspended" and the chime was silently dropped.
      if (ctx.state === "suspended") await ctx.resume().catch(() => undefined)
      if (ctx.state !== "running") return
      const notes: Array<[number, number]> = [
        [880, 0],
        [1174.66, 0.14],
      ]
      for (const [freq, offset] of notes) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = "sine"
        osc.frequency.value = freq
        const start = ctx.currentTime + offset
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32)
        osc.connect(gain).connect(ctx.destination)
        osc.start(start)
        osc.stop(start + 0.35)
      }
    } catch {
      // Sound is best-effort only.
    }
  }

  // Unlock audio on the first user interaction (autoplay policy).
  useEffect(() => {
    const unlock = () => {
      try {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext
        if (!Ctx) return
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
        if (audioCtxRef.current.state === "suspended") {
          void audioCtxRef.current.resume().catch(() => undefined)
        }
      } catch {
        // ignore
      }
    }
    window.addEventListener("pointerdown", unlock)
    window.addEventListener("keydown", unlock)
    return () => {
      window.removeEventListener("pointerdown", unlock)
      window.removeEventListener("keydown", unlock)
    }
  }, [])

  // Open from the signed-in nav's "Contact Support" entry.
  useEffect(() => {
    const onOpen = () => {
      setOpen(true)
      setMinimized(false)
      setUnreadAdmin(0)
    }
    window.addEventListener(OPEN_SUPPORT_CHAT_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_SUPPORT_CHAT_EVENT, onOpen)
  }, [])
  // Human handover active — auto-replies are paused, the admin answers live.
  const needsHuman = thread?.needsHuman === true
  useEffect(() => {
    panelVisibleRef.current = open && !minimized
    if (panelVisibleRef.current) setUnreadAdmin(0)
  }, [open, minimized])
  // Admin-closed thread — read-only + star rating, then fresh chat.
  const isClosed = isChatThreadClosed(thread)
  const alreadyRated = typeof thread?.rating === "number"
  const showRatingPrompt = isClosed && !alreadyRated && rating === null

  // Item X: show only the CURRENT thread's messages. Messages older than
  // the thread's threadStartedAt belong to an archived (closed) thread —
  // hidden here, still visible in the admin inbox. A null start (legacy
  // thread, never restarted) shows everything.
  const messages = useMemo(
    () => filterMessagesForThread(allMessages, getThreadStartedAtMs(thread)),
    [allMessages, thread],
  )

  useEffect(() => {
    if (!uid || !open) return
    const unsubThread = subscribeToChatThread(uid, setThread)
    return () => unsubThread()
  }, [uid, open])

  // Session expiry on open (owner 2026-12-20): a session idle 12h+, a
  // legacy auto-closed thread, or an admin-closed thread left unrated
  // 12h+ archives straight into a FRESH chat — old messages never
  // reappear. An admin-closed thread inside 12h stays for the rating
  // prompt. Guarded once per thread state; the live subscription then
  // flips the panel to the fresh session and the greeting lands.
  useEffect(() => {
    if (!uid || !open || !thread) return
    const key = `${uid}:${thread.status || "open"}:${thread.closedReason || ""}:${
      getThreadLastActivityMs(thread) || 0
    }:${typeof thread.rating === "number" ? thread.rating : ""}`
    if (expiryKeyRef.current === key) return
    expiryKeyRef.current = key
    void expireChatSessionIfStale(uid, thread)
      .then((expired) => {
        if (expired) {
          greetedRef.current = false
          setRating(null)
          setHoverRating(0)
          setShowHandoverOffer(false)
        }
      })
      .catch(() => undefined)
  }, [uid, open, thread])

  // Messages listener runs whenever signed in (not only while the panel
  // is open) so an admin reply plays the sound even with the panel
  // closed. First snapshot = history, never sounds; afterwards only a
  // NEW admin message (not own/assistant/close) sounds, once per id.
  useEffect(() => {
    if (!uid) return
    let cancelled = false
    soundInitRef.current = false
    seenAdminIdsRef.current = new Set()
    const unsub = subscribeToChatMessages(
      uid,
      (rows) => {
        if (cancelled) return
        setAllMessages(rows)
        setChatError(false)
        const adminRows = rows.filter((m) => m.sender === "admin" && m.kind !== "chat_closed")
        if (!soundInitRef.current) {
          soundInitRef.current = true
          for (const m of adminRows) seenAdminIdsRef.current.add(m.id)
          return
        }
        let newCount = 0
        for (const m of adminRows) {
          if (seenAdminIdsRef.current.has(m.id)) continue
          seenAdminIdsRef.current.add(m.id)
          // Freshness guard: a delayed history replay must not sound.
          const secs = m.createdAt?.seconds
          if (typeof secs !== "number" || Date.now() / 1000 - secs < 300) newCount += 1
        }
        if (newCount > 0) {
          // Sound on EVERY admin reply (owner 2026-12-20), panel open,
          // minimized or closed. Bot/assistant replies never reach
          // here: adminRows is sender === "admin" only.
          void playAdminReplySound()
          if (!panelVisibleRef.current) setUnreadAdmin((n) => n + newCount)
        }
      },
      () => {
        if (!cancelled) setChatError(true)
      },
    )
    return () => {
      cancelled = true
      unsub()
    }
    // playAdminReplySound uses refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  useEffect(() => {
    if (!uid || !open) return
    let cancelled = false
    loadChatSnapshot(uid)
      .then((snap) => {
        if (!cancelled) setSnapshot(snap)
      })
      .catch(() => {
        if (!cancelled) setSnapshotError(true)
      })
    void markChatReadByUser(uid).catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [uid, open])

  // First open on an empty thread: post the live greeting once. Never
  // greet into a thread the admin is currently handling (needsHuman) or
  // a closed thread.
  useEffect(() => {
    if (!open || !snapshot || greetedRef.current || messages.length > 0 || needsHuman || isClosed) return
    greetedRef.current = true
    const greeting = buildGreeting(t.chat, snapshot)
    void ensureChatDoc(
      uid,
      snapshot.displayName,
      (user as any)?.email || "",
      lang,
    ).catch(() => undefined)
    void postAssistantMessage(uid, greeting).catch(() => undefined)
  }, [open, snapshot, messages.length, t.chat, uid, user, lang, needsHuman, isClosed])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, open])

  const send = async (text: string) => {
    const clean = text.trim()
    if (!clean || !uid || sending || isClosed) return
    setSending(true)
    setInput("")
    try {
      const snap = snapshot ?? (await loadChatSnapshot(uid))
      if (!snapshot) setSnapshot(snap)
      // Human handover active: the message goes to the admin only.
      if (needsHuman) {
        await sendUserChatMessage(uid, clean, snap, t.chat, true)
        return
      }
      // Typed request for a real person: offer the handover instead of a
      // generic auto-reply, and highlight the button.
      if (detectChatIntent(clean) === "human") {
        await postUserMessageWithAssistantReply(uid, clean, t.chat.humanReply)
        setShowHandoverOffer(true)
        return
      }
      await sendUserChatMessage(uid, clean, snap, t.chat)
    } catch (error) {
      console.error("Chat send failed:", error)
      toast({ title: "Message not sent", description: "Please try again in a moment.", variant: "destructive" })
    } finally {
      setSending(false)
    }
  }

  // "Talk to a live person": flag the thread, post the request + the
  // assistant's connecting message. Auto-replies stop until the admin
  // hands the thread back.
  const requestHuman = async () => {
    if (!uid || requestingHuman || needsHuman) return
    setRequestingHuman(true)
    try {
      const snap = snapshot ?? (await loadChatSnapshot(uid))
      if (!snapshot) setSnapshot(snap)
      await requestHumanHandover(
        uid,
        snap.displayName,
        (user as any)?.email || "",
        lang,
        t.chat.humanRequest,
        t.chat.humanConnecting,
      )
      setShowHandoverOffer(false)
    } catch (error) {
      console.error("Human handover request failed:", error)
      toast({ title: "Request failed", description: "Please try again in a moment.", variant: "destructive" })
    } finally {
      setRequestingHuman(false)
    }
  }

  const suggestions = useMemo(() => t.chat.suggestions, [t.chat])

  // Close (owner 2026-12-20): while waiting for a live admin reply the
  // panel must not close directly — ask Yes/No first, with minimize as
  // the keep-waiting path. Otherwise close straight away.
  const closePanel = () => {
    setShowCloseConfirm(false)
    setMinimized(false)
    setOpen(false)
  }
  const requestClose = () => {
    if (needsHuman && !isClosed) {
      setShowCloseConfirm(true)
      return
    }
    closePanel()
  }

  // 5-star rating for an admin-closed chat (owner 2026-12-20): rating
  // ENDS the session — it is stored (preserved as lastRating for admin),
  // the old chat archives away and a fresh chat starts immediately.
  const submitRating = async (stars: number) => {
    if (!uid || submittingRating || !isClosed) return
    setSubmittingRating(true)
    try {
      await submitChatRating(uid, stars)
      setRating(stars)
      toast({ title: t.chat.ratingThanks, description: `★ ${stars}/5` })
      await startNewChat(uid)
      setRating(null)
      setHoverRating(0)
      greetedRef.current = false
    } catch (error) {
      console.error("Chat rating failed:", error)
      toast({ title: "Rating not saved", description: "Please try again in a moment.", variant: "destructive" })
    } finally {
      setSubmittingRating(false)
    }
  }

  // Start a new chat from a closed thread (item X): startNewChat archives
  // the closed thread (threadStartedAt = now) — the panel then shows an
  // EMPTY thread with a fresh greeting, no old messages, and the bot
  // answers from the live snapshot only. The closed thread stays visible
  // in the admin inbox for records. No messages are deleted.
  const handleStartNewChat = async () => {
    if (!uid || startingNewChat || !isClosed) return
    setStartingNewChat(true)
    try {
      await startNewChat(uid)
      setRating(null)
      setHoverRating(0)
      greetedRef.current = false
    } catch (error) {
      console.error("Start new chat failed:", error)
      toast({ title: "Could not start a new chat", description: "Please try again in a moment.", variant: "destructive" })
    } finally {
      setStartingNewChat(false)
    }
  }

  if (!uid) return null

  return (
    <>
      {open && minimized ? (
        <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-50 flex items-center gap-1 rounded-full border border-[#C9A227]/60 bg-[#0B2E26] py-1.5 pl-4 pr-1.5 text-white shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setMinimized(false)
              setUnreadAdmin(0)
            }}
            className="flex min-h-[44px] items-center gap-2.5 text-left"
            aria-label={t.chat.title}
          >
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8C15A]/20">
              <Headset className="h-5 w-5 text-[#E8C15A]" />
              {unreadAdmin > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">
                  {unreadAdmin > 9 ? "9+" : unreadAdmin}
                </span>
              ) : null}
            </span>
            <span className="min-w-0">
              <span className="block max-w-[180px] truncate text-sm font-bold">{t.chat.title}</span>
              <span className="flex items-center gap-1.5 text-[11px] text-white/70">
                <span className={`h-2 w-2 shrink-0 rounded-full ${isClosed ? "bg-zinc-400" : "bg-emerald-400"}`} />
                {unreadAdmin > 0 ? t.chat.humanActive : needsHuman ? t.chat.waitingForTeam : t.chat.online}
              </span>
            </span>
          </button>
          <button type="button" onClick={requestClose} aria-label="Close chat" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}
      {showCloseConfirm ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-4 sm:items-center" role="alertdialog" aria-modal="true" aria-label={t.chat.closeWhileWaitingTitle}>
          <div className="w-full max-w-sm rounded-2xl border border-border/70 bg-card p-5 shadow-2xl">
            <p className="text-base font-bold">{t.chat.closeWhileWaitingTitle}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t.chat.closeWhileWaitingBody}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCloseConfirm(false)
                  setMinimized(true)
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B2E26] px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90 dark:bg-[#E8C15A] dark:text-black"
              >
                <ChevronDown className="h-4 w-4 shrink-0" />
                {t.chat.minimizeChat}
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowCloseConfirm(false)}
                  className="min-h-[44px] flex-1 rounded-xl border border-border px-3 py-2 text-sm font-semibold transition hover:bg-muted/50"
                >
                  {t.chat.closeChatNo}
                </button>
                <button
                  type="button"
                  onClick={closePanel}
                  className="min-h-[44px] flex-1 rounded-xl border border-red-300 px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-500/40 dark:hover:bg-red-500/10"
                >
                  {t.chat.closeChatYes}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {open && !minimized ? (
        <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-50 flex h-[min(540px,calc(100dvh-6rem))] max-h-[calc(100dvh-6rem)] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-2xl">
          <div className="flex items-center gap-3 border-b border-border/60 bg-white px-4 py-3 text-black dark:bg-[#0B2E26] dark:text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E8C15A]/20">
              <Bot className="h-5 w-5 text-[#E8C15A]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{t.chat.title}</p>
              <p className="flex items-center gap-1.5 text-[11px] text-black/60 dark:text-white/70">
                <span className={`h-2 w-2 rounded-full ${isClosed ? "bg-zinc-400" : "bg-emerald-400"}`} />
                {isClosed ? t.chat.chatClosedNotice : needsHuman ? t.chat.humanActive : t.chat.online}
              </p>
            </div>
            <button type="button" onClick={() => setMinimized(true)} aria-label={t.chat.minimizeChat} title={t.chat.minimizeChat} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10">
              <ChevronDown className="h-5 w-5" />
            </button>
            <button type="button" onClick={requestClose} aria-label="Close chat" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-muted/20 p-4">
            {snapshotError || chatError ? (
              <p className="rounded-xl bg-card p-3 text-sm text-muted-foreground">{t.chat.helpReply}</p>
            ) : null}
            {isClosed ? (
              <p className="rounded-xl border border-border/70 bg-card p-3 text-center text-sm font-semibold text-muted-foreground">
                {t.chat.chatClosedNotice}
              </p>
            ) : null}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.sender === "user"
                      ? "bg-[#E8C15A] text-black dark:bg-[#0f4d38] dark:text-white"
                      : m.sender === "admin"
                        ? "border border-[#C9A227]/50 bg-[#f3e8cf] text-foreground dark:bg-amber-400/10"
                        : "border border-border/70 bg-card text-foreground"
                  }`}
                >
                  {m.sender === "admin" ? <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#b98a2f]">Admin</p> : null}
                  {m.text}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-border/60 bg-card p-3">
            {isClosed ? (
              <>
                {showRatingPrompt ? (
                  <div className="mb-2 rounded-xl border border-[#C9A227]/50 bg-[#f3e8cf]/60 px-3 py-3 text-center dark:bg-amber-400/10">
                    <p className="text-sm font-semibold">{t.chat.rateChat}</p>
                    <div className="mt-2 flex items-center justify-center gap-1" onMouseLeave={() => setHoverRating(0)}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={submittingRating}
                          onClick={() => void submitRating(n)}
                          onMouseEnter={() => setHoverRating(n)}
                          onFocus={() => setHoverRating(n)}
                          aria-label={`Rate ${n} star${n > 1 ? "s" : ""}`}
                          className="flex h-11 w-11 items-center justify-center rounded-full transition hover:scale-110 disabled:opacity-60"
                        >
                          <Star
                            className={`h-7 w-7 ${
                              n <= (hoverRating || rating || 0)
                                ? "fill-[#C9A227] text-[#C9A227]"
                                : "fill-transparent text-[#C9A227]/50"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="mb-2 rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5 text-center text-sm text-muted-foreground">
                    {t.chat.ratingThanks}
                    {alreadyRated && thread?.rating ? ` ★ ${thread.rating}/5` : rating ? ` ★ ${rating}/5` : ""}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void handleStartNewChat()}
                  disabled={startingNewChat}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B2E26] px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90 dark:bg-[#E8C15A] dark:text-black"
                >
                  <MessageSquarePlus className="h-4 w-4 shrink-0" />
                  {startingNewChat ? t.common.loading : t.chat.startNewChat}
                </button>
              </>
            ) : (
              <>
            {needsHuman ? (
              <p className="mb-2 flex items-start gap-2 rounded-xl border border-[#C9A227]/50 bg-[#f3e8cf]/60 px-3 py-2.5 text-xs leading-relaxed text-foreground dark:bg-amber-400/10">
                <Headset className="mt-0.5 h-4 w-4 shrink-0 text-[#b98a2f]" />
                {t.chat.humanActive}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void requestHuman()}
                disabled={requestingHuman}
                className={`mb-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  showHandoverOffer
                    ? "animate-pulse border-[#C9A227] bg-[#E8C15A]/20 text-[#b98a2f]"
                    : "border-[#C9A227]/60 bg-transparent text-[#b98a2f] hover:bg-[#E8C15A]/10"
                }`}
              >
                <Headset className="h-4 w-4 shrink-0" />
                {requestingHuman ? t.common.loading : t.chat.talkToPerson}
              </button>
            )}
            {/* Quick-reply chips: one scrollable row, never wrapped — a chip
                must never sit alone on its own row (audit item S). */}
            <div className="mb-2 flex flex-nowrap gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void send(s)}
                  className="flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border border-border bg-muted/40 px-3.5 py-2 text-xs font-medium hover:border-[#C9A227] hover:text-[#C9A227]"
                >
                  {s}
                </button>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void send(input)
              }}
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t.chat.placeholder}
                className="h-10 min-w-0 flex-1 pr-4"
                aria-label={t.chat.placeholder}
              />
              <Button type="submit" disabled={sending || !input.trim()} className="h-10 shrink-0 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]">
                <Send className="h-4 w-4" />
                <span className="sr-only">{t.chat.send}</span>
              </Button>
            </form>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  )
}
