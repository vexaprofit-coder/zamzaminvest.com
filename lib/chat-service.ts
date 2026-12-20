/**
 * Zamzam Invest — Investment Assistant chat, client-side Firestore service.
 *
 * Collections:
 *   chats/{userId} — one doc per user: lastMessage, lastMessageAt,
 *     unreadAdmin (admin hasn't read), unreadUser (user hasn't read),
 *     userName, userEmail, language.
 *   chatMessages/{id} — chatId (= userId), userId, sender
 *     ("user" | "assistant" | "admin"), text, createdAt, readByUser,
 *     readByAdmin.
 *
 * The assistant reply is generated LOCALLY (lib/chat-assistant.ts) from the
 * live snapshot — no AI key, no extra API call. Admin replies go through
 * POST /api/chat/admin-reply so the server can verify the admin role.
 * No email/notification per chat message (owner 2026-12-14); unreadUser
 * drives the badge and the client plays a sound on admin replies.
 */
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore"

import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { getUserStats } from "@/lib/firestore-service"
import { getUserInvestments } from "@/lib/investment-service"
import { getReferralStats, getUserReferralLink } from "@/lib/referral-service"
import { getLevel, levelTotalInvested } from "@/lib/levels"
import { toNumber } from "@/lib/formatting"
import { generateAssistantReply, type ChatSnapshot, type ChatTemplates } from "@/lib/chat-assistant"
import { ZAMZAM_DURATION_DAYS, getZamzamTier } from "@/lib/zamzam-investment-data"

export type ChatSender = "user" | "assistant" | "admin"

export interface ChatMessage {
  id: string
  chatId: string
  userId: string
  sender: ChatSender
  text: string
  createdAt: any
  readByUser?: boolean
  readByAdmin?: boolean
  // "chat_closed" for the admin-close system message (no reply sound).
  kind?: string
}

export interface ChatThread {
  userId: string
  userName?: string
  userEmail?: string
  lastMessage?: string
  lastMessageAt?: any
  unreadAdmin?: number
  unreadUser?: number
  language?: string
  // Human handover (2026-12-04): true while the user asked for a live
  // person — auto-replies are paused until the admin resolves it.
  needsHuman?: boolean
  humanRequestedAt?: any
  // Close + rating (2026-12-04): status is "open" unless explicitly
  // "closed" (admin close only — a session idle 12h+ expires straight
  // into a fresh chat, owner 2026-12-20). A closed thread shows "This
  // chat is closed" + a 5-star rating prompt; rating ends the session
  // and the next open is a fresh chat. closedReason "auto" is legacy
  // (pre-2026-12-20 24h auto-close) and also fresh-starts on open.
  status?: "open" | "closed"
  closedAt?: any
  closedReason?: "auto" | "admin"
  rating?: number
  ratedAt?: any
  // Rating of the LAST finished session, preserved when a fresh chat
  // archives the rated one (admin inbox keeps showing it).
  lastRating?: number
  lastRatedAt?: any
  // Thread archiving (2026-12-04, item X): when a closed thread is
  // reopened — by the user ("Start a new chat") or by a server message —
  // threadStartedAt is set to now. Messages older than it belong to the
  // archived thread and are hidden from the user panel (the admin inbox
  // still shows every message). Never set on a live open thread.
  threadStartedAt?: any
}

/**
 * Session expiry (owner 2026-12-20): a chat session with no messages
 * from either side for 12 hours is over. When the user next opens
 * support, the old session is archived (hidden from the user, kept for
 * admin records) and they get a fresh chat — the old conversation never
 * reappears. An active conversation keeps itself alive with each
 * message, so a live admin chat is never cut mid-flow.
 */
export const CHAT_SESSION_EXPIRE_AFTER_MS = 12 * 60 * 60 * 1000

/** Last activity of a thread in ms since epoch (from lastMessageAt). */
export const getThreadLastActivityMs = (thread: Pick<ChatThread, "lastMessageAt">): number | null => {
  const v: any = thread.lastMessageAt
  if (!v) return null
  try {
    if (typeof v.toMillis === "function") return v.toMillis()
    if (typeof v.toDate === "function") return v.toDate().getTime()
    if (typeof v.seconds === "number") return v.seconds * 1000
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d.getTime()
  } catch {
    return null
  }
}

export const isChatThreadClosed = (thread: ChatThread | null | undefined): boolean =>
  thread?.status === "closed"

/** threadStartedAt as ms since epoch (null when never set = legacy thread). */
export const getThreadStartedAtMs = (thread: Pick<ChatThread, "threadStartedAt"> | null | undefined): number | null => {
  const v: any = thread?.threadStartedAt
  if (!v) return null
  try {
    if (typeof v.toMillis === "function") return v.toMillis()
    if (typeof v.toDate === "function") return v.toDate().getTime()
    if (typeof v.seconds === "number") return v.seconds * 1000
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d.getTime()
  } catch {
    return null
  }
}

/** A message's createdAt as ms since epoch (null while the server timestamp is still pending). */
export const getMessageCreatedAtMs = (message: Pick<ChatMessage, "createdAt">): number | null => {
  const v: any = message.createdAt
  if (!v) return null
  try {
    if (typeof v.toMillis === "function") return v.toMillis()
    if (typeof v.toDate === "function") return v.toDate().getTime()
    if (typeof v.seconds === "number") return v.seconds * 1000
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d.getTime()
  } catch {
    return null
  }
}

/**
 * Item X filter: keep only messages of the CURRENT thread. Messages older
 * than threadStartedAt belong to an archived (closed) thread and are hidden
 * from the user. Messages with no timestamp yet are local just-sent echoes
 * of the current thread — always kept. A null sinceMs (legacy thread, never
 * restarted) keeps everything.
 */
export const filterMessagesForThread = (messages: ChatMessage[], sinceMs: number | null): ChatMessage[] => {
  if (sinceMs === null) return messages
  return messages.filter((m) => {
    const ms = getMessageCreatedAtMs(m)
    return ms === null || ms >= sinceMs
  })
}

/**
 * Start a fresh chat session (item X): archives the old conversation —
 * threadStartedAt is set to now, so every message of the old session is
 * hidden from the user panel (the admin inbox still shows them; no
 * messages are deleted). The panel then greets fresh and the bot answers
 * from the live snapshot only, with no old-chat context. Clears the
 * previous close so the next admin close prompts for a fresh rating;
 * the finished session's rating is preserved as lastRating for admin.
 */
export const startNewChat = async (userId: string) => {
  const db = getDb()
  const snap = await getDoc(doc(db, "chats", userId)).catch(() => null)
  const prev: any = snap && (snap as any).exists ? (snap as any).data() : {}
  await setDoc(
    doc(db, "chats", userId),
    {
      status: "open",
      closedAt: null,
      closedReason: null,
      needsHuman: false,
      rating: null,
      ratedAt: null,
      ...(typeof prev.rating === "number"
        ? { lastRating: prev.rating, lastRatedAt: prev.ratedAt || serverTimestamp() }
        : {}),
      threadStartedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

/**
 * Session-expiry check — call when support opens. The session is over
 * when (owner 2026-12-20):
 *  - open thread, no message from either side for 12h+, or
 *  - legacy auto-closed thread (pre-2026-12-20 24h auto-close), or
 *  - admin-closed thread left unrated for 12h+ since the close.
 * An expired session archives straight into a FRESH chat (startNewChat)
 * — the user never sees the old conversation again and no rating is
 * asked for an expired bot session. An admin-closed thread inside 12h
 * stays closed so the star-rating prompt can show. Returns true when
 * the session was just expired into a fresh chat.
 */
export const expireChatSessionIfStale = async (
  userId: string,
  thread: ChatThread | null,
): Promise<boolean> => {
  if (!thread) return false
  if (isChatThreadClosed(thread)) {
    if (thread.closedReason === "admin" && typeof thread.rating !== "number") {
      const closedMs = getThreadLastActivityMs({ lastMessageAt: thread.closedAt })
      if (closedMs !== null && Date.now() - closedMs <= CHAT_SESSION_EXPIRE_AFTER_MS) return false
    }
    await startNewChat(userId)
    return true
  }
  const lastActivity = getThreadLastActivityMs(thread)
  if (lastActivity === null) return false
  // A just-started fresh session has an old lastMessageAt until the
  // greeting lands — its threadStartedAt is the real activity stamp.
  const startedMs = getThreadStartedAtMs(thread)
  const effectiveActivity = Math.max(lastActivity, startedMs || 0)
  if (Date.now() - effectiveActivity <= CHAT_SESSION_EXPIRE_AFTER_MS) return false
  await startNewChat(userId)
  return true
}

/** User rates an admin-closed chat (1–5 stars). Stored on the thread doc;
 * the caller then starts a fresh chat, which preserves it as lastRating. */
export const submitChatRating = async (userId: string, stars: number) => {
  const db = getDb()
  const value = Math.max(1, Math.min(5, Math.round(stars)))
  await setDoc(
    doc(db, "chats", userId),
    { rating: value, ratedAt: serverTimestamp(), updatedAt: serverTimestamp() },
    { merge: true },
  )
}

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) throw new Error("Firestore not initialized")
  return db
}

const normalizeMessage = (docSnap: any): ChatMessage => {
  const data = docSnap.data() || {}
  return {
    id: docSnap.id,
    chatId: String(data.chatId || ""),
    userId: String(data.userId || ""),
    sender: (data.sender || "user") as ChatSender,
    text: String(data.text || ""),
    createdAt: data.createdAt || null,
    readByUser: data.readByUser === true,
    readByAdmin: data.readByAdmin === true,
    kind: typeof data.kind === "string" ? data.kind : undefined,
  }
}

const toIso = (value: any): string | null => {
  try {
    if (!value) return null
    if (typeof value.toDate === "function") return value.toDate().toISOString()
    if (value.seconds) return new Date(value.seconds * 1000).toISOString()
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  } catch {
    return null
  }
}

/** Live snapshot for the assistant: every number from Firestore, nothing invented. */
export const loadChatSnapshot = async (userId: string): Promise<ChatSnapshot> => {
  const db = getDb()
  // Performance extras (active referrals, draw status) come from an
  // endpoint that answers for the TOKEN's user — only load them when the
  // snapshot is for the signed-in user themselves (the user chat panel).
  // The admin inbox loads other users' snapshots and never renders these
  // fields, so it skips the fetch instead of receiving the admin's own
  // numbers under another user's id.
  const selfUid = getFirebaseAuth()?.currentUser?.uid || null
  const [investments, stats, userSnap, bonusSnap, perf] = await Promise.all([
    getUserInvestments(userId).catch(() => [] as any[]),
    getUserStats(userId).catch(() => null),
    getDoc(doc(db, "users", userId)).catch(() => null),
    getDocs(query(collection(db, "referralBonuses"), where("referrerId", "==", userId), limit(500))).catch(
      () => null,
    ),
    selfUid === userId ? loadPerformanceExtras(userId) : Promise.resolve(PERF_DEFAULTS),
  ])

  const userData: any = userSnap && (userSnap as any).exists ? (userSnap as any).data() : {}
  const active = (investments as any[]).filter((i) => (i.status ?? "active") === "active")
  const investedTotal = active.reduce((s, i) => s + toNumber(i.amount), 0)
  const levelInfo = getLevel(levelTotalInvested(investments as any[]))
  const referralEarnings = bonusSnap
    ? bonusSnap.docs.reduce((s, d) => s + toNumber((d.data() as any).bonusAmount), 0)
    : toNumber((stats as any)?.referralEarnings)

  return {
    displayName:
      String(userData.displayName || userData.firstName || "").trim() ||
      String(userData.email || "").split("@")[0] ||
      "friend",
    investedTotal,
    activeInvestments: active.map((i) => {
      const amount = toNumber(i.amount)
      const daysCredited = Math.min(ZAMZAM_DURATION_DAYS, Math.max(0, Number(i.daysCredited || 0)))
      return {
        id: String(i.id || ""),
        amount,
        tierId: String(i.tierId || getZamzamTier(amount).id),
        tierName: String(i.tierName || getZamzamTier(amount).name),
        dailyProfit: toNumber(i.dailyProfit) || getZamzamTier(amount).dailyProfitRate * amount,
        totalProfit: toNumber(i.totalProfit) || getZamzamTier(amount).totalProfitRate * amount,
        profitEarned: toNumber(i.profitEarned),
        daysCredited,
        daysLeft: Math.max(0, ZAMZAM_DURATION_DAYS - daysCredited),
        lockUntil: toIso(i.lockUntil),
      }
    }),
    totalEarned: toNumber((stats as any)?.totalEarned),
    earningWallet: toNumber((stats as any)?.earning_wallet),
    balance: toNumber((stats as any)?.balance),
    referralEarnings,
    referralCode: String(userData.referralCode || ""),
    referralLink: userData.referralCode ? getUserReferralLink(String(userData.referralCode)) : "",
    activeReferrals: perf.activeReferrals,
    level: levelInfo.level,
    amountToNextLevel: levelInfo.amountToNext,
    nextLevel: levelInfo.level >= 3 ? null : levelInfo.level + 1,
    drawEnteredCount: perf.drawEnteredCount,
    drawEntered: perf.drawEntered,
    drawTotalInvested: perf.drawTotalInvested,
    drawActiveReferrals: perf.drawActiveReferrals,
  }
}

const PERF_DEFAULTS = {
  activeReferrals: 0,
  drawEnteredCount: null as number | null,
  drawEntered: false,
  drawTotalInvested: null as number | null,
  drawActiveReferrals: null as number | null,
}

/**
 * Rewards + draw numbers for the bot, from the same server source as the
 * Performance page (GET /api/user/performance — spec-exact active
 * referrals + draw status). Never throws: on any failure it falls back to
 * the client-side referral stats (broader "active" definition) for the
 * referral count and the public draw endpoint for the count, then to
 * zeros/null. A failed fetch must never break the chat snapshot.
 */
const loadPerformanceExtras = async (
  userId: string,
): Promise<typeof PERF_DEFAULTS> => {
  const fallback = PERF_DEFAULTS
  try {
    const auth = getFirebaseAuth()
    const token = auth?.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null
    if (token) {
      const res = await fetch("/api/user/performance", {
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null)
      if (res?.ok) {
        const data = await res.json().catch(() => null)
        if (data && typeof data === "object") {
          return {
            activeReferrals: Number(data.activeReferrals || 0),
            drawEnteredCount:
              typeof data.draw?.enteredCount === "number" ? data.draw.enteredCount : null,
            drawEntered: data.draw?.entered === true,
            drawTotalInvested:
              typeof data.draw?.progress?.totalInvested === "number"
                ? data.draw.progress.totalInvested
                : null,
            drawActiveReferrals:
              typeof data.draw?.progress?.activeReferrals === "number"
                ? data.draw.progress.activeReferrals
                : null,
          }
        }
      }
    }
    // Performance endpoint unreachable — public draw count needs no auth.
    const [stats, drawRes] = await Promise.all([
      getReferralStats(userId).catch(() => null),
      fetch("/api/draw/status").catch(() => null),
    ])
    let drawEnteredCount: number | null = null
    if (drawRes?.ok) {
      const draw = await drawRes.json().catch(() => null)
      if (draw && typeof draw.enteredCount === "number") drawEnteredCount = draw.enteredCount
    }
    return {
      activeReferrals: stats?.activeReferrals ?? 0,
      drawEnteredCount,
      drawEntered: false,
      drawTotalInvested: null,
      drawActiveReferrals: null,
    }
  } catch {
    return fallback
  }
}

export const ensureChatDoc = async (userId: string, userName: string, userEmail: string, language: string) => {
  const db = getDb()
  await setDoc(
    doc(db, "chats", userId),
    { userId, userName, userEmail, language, updatedAt: serverTimestamp() },
    { merge: true },
  )
}

/** Live subscription to one thread doc (needsHuman flag, unread counts). */
export const subscribeToChatThread = (userId: string, cb: (thread: ChatThread | null) => void) => {
  const db = getDb()
  return onSnapshot(
    doc(db, "chats", userId),
    (snap) => {
      if (!snap.exists()) {
        cb(null)
        return
      }
      const data = snap.data() || {}
      cb({
        userId: snap.id,
        userName: String(data.userName || ""),
        userEmail: String(data.userEmail || ""),
        lastMessage: String(data.lastMessage || ""),
        lastMessageAt: data.lastMessageAt || null,
        unreadAdmin: Number(data.unreadAdmin || 0),
        unreadUser: Number(data.unreadUser || 0),
        language: String(data.language || "en"),
        needsHuman: data.needsHuman === true,
        humanRequestedAt: data.humanRequestedAt || null,
        status: data.status === "closed" ? "closed" : "open",
        closedAt: data.closedAt || null,
        closedReason: data.closedReason === "admin" ? "admin" : data.closedReason === "auto" ? "auto" : undefined,
        rating: typeof data.rating === "number" ? data.rating : undefined,
        ratedAt: data.ratedAt || null,
        lastRating: typeof data.lastRating === "number" ? data.lastRating : undefined,
        lastRatedAt: data.lastRatedAt || null,
        threadStartedAt: data.threadStartedAt || null,
      })
    },
    () => cb(null),
  )
}

/** Live subscription to one user's messages (sorted client-side, no composite index needed). */
export const subscribeToChatMessages = (
  userId: string,
  cb: (messages: ChatMessage[]) => void,
  onError?: (error: Error) => void,
) => {
  const db = getDb()
  // NOTE (2026-12-04 fix): filter by `userId`, NOT `chatId`. The rules allow
  // reads only where resource.data.userId == request.auth.uid, and Firestore
  // can only prove a query allowed when the query's own filter matches the
  // rule's condition. The old `chatId` filter could never be proven, so the
  // listener failed with permission-denied — silently, since onSnapshot had
  // no error handler — and sent messages never appeared.
  const q = query(collection(db, "chatMessages"), where("userId", "==", userId), limit(200))
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map(normalizeMessage).sort((a, b) => {
        const ta = a.createdAt?.seconds || a.createdAt?.toMillis?.() / 1000 || 0
        const tb = b.createdAt?.seconds || b.createdAt?.toMillis?.() / 1000 || 0
        return ta - tb
      })
      cb(rows)
    },
    (error) => {
      console.error("Error listening to chat messages:", error)
      onError?.(error as Error)
    },
  )
}

export const markChatReadByUser = async (userId: string) => {
  const db = getDb()
  await setDoc(doc(db, "chats", userId), { unreadUser: 0, updatedAt: serverTimestamp() }, { merge: true })
}

export const markChatReadByAdmin = async (userId: string) => {
  const db = getDb()
  await setDoc(doc(db, "chats", userId), { unreadAdmin: 0, updatedAt: serverTimestamp() }, { merge: true })
}

/**
 * Send a user message, then immediately post the rule-based assistant reply
 * computed from the live snapshot. Both writes go to chatMessages; the
 * thread doc tracks the last message + unread counts for the admin inbox.
 */
export const postAssistantMessage = async (userId: string, text: string) => {
  const db = getDb()
  await addDoc(collection(db, "chatMessages"), {
    chatId: userId,
    userId,
    sender: "assistant",
    text,
    createdAt: serverTimestamp(),
    readByUser: false,
    readByAdmin: true,
  })
  await setDoc(
    doc(db, "chats", userId),
    {
      userId,
      lastMessage: text.slice(0, 200),
      lastMessageAt: serverTimestamp(),
      unreadUser: 1,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

/**
 * Post a user message plus a fixed assistant reply (no rule-based answer).
 * Used for the human-handover offer: the assistant offers the handover
 * instead of answering the question itself.
 */
export const postUserMessageWithAssistantReply = async (
  userId: string,
  userText: string,
  replyText: string,
) => {
  const db = getDb()
  const clean = userText.trim()
  if (!clean) return
  await addDoc(collection(db, "chatMessages"), {
    chatId: userId,
    userId,
    sender: "user",
    text: clean,
    createdAt: serverTimestamp(),
    readByUser: true,
    readByAdmin: false,
  })
  await addDoc(collection(db, "chatMessages"), {
    chatId: userId,
    userId,
    sender: "assistant",
    text: replyText,
    createdAt: serverTimestamp(),
    readByUser: false,
    readByAdmin: true,
  })
  await setDoc(
    doc(db, "chats", userId),
    {
      userId,
      lastMessage: replyText.slice(0, 200),
      lastMessageAt: serverTimestamp(),
      unreadAdmin: increment(1),
      unreadUser: 1,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

/**
 * Human handover: the user asked for a live person. Goes through
 * POST /api/chat/request-human (server verifies the user's token) so
 * the admin gets ONE email alert per handover session (owner
 * 2026-12-20). The server posts the request + connecting messages,
 * flags needsHuman (admin inbox shows it first) and pauses auto-replies
 * until the admin resolves or closes. Already-waiting requests are
 * no-ops server-side — no duplicate messages, no duplicate email.
 */
export const requestHumanHandover = async (
  userId: string,
  _userName: string,
  _userEmail: string,
  language: string,
  _requestText: string,
  _connectingText: string,
) => {
  void userId
  const auth = getFirebaseAuth()
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
  if (!token) throw new Error("Sign-in required")
  const res = await fetch("/api/chat/request-human", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ language }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || "Failed to request a live person")
  return data
}

/** Admin hands the thread back to auto-replies (via the API route — the
 * server verifies the admin role, clears needsHuman and posts the
 * assistant's hand-back message). */
export const resolveHumanHandover = async (userId: string) => {
  const auth = getFirebaseAuth()
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
  if (!token) throw new Error("Admin sign-in required")
  const res = await fetch("/api/chat/resolve-human", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || "Failed to hand back to auto-replies")
  return data
}

/**
 * Admin closes the thread (via the API route — same admin checks as
 * resolve-human). SEPARATE from resolve: resolve hands the thread back to
 * auto-replies, close ends the thread — the server posts the closing
 * reply from support, marks the thread closed, and the user then sees
 * "This chat is closed" + the 5-star rating prompt.
 */
export const closeChatByAdmin = async (userId: string) => {
  const auth = getFirebaseAuth()
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
  if (!token) throw new Error("Admin sign-in required")
  const res = await fetch("/api/chat/close", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || "Failed to close the chat")
  return data
}

export const sendUserChatMessage = async (
  userId: string,
  text: string,
  snapshot: ChatSnapshot,
  templates: ChatTemplates,
  paused = false,
) => {
  const db = getDb()
  const clean = text.trim()
  if (!clean) return
  const now = serverTimestamp()
  await addDoc(collection(db, "chatMessages"), {
    chatId: userId,
    userId,
    sender: "user",
    text: clean,
    createdAt: now,
    readByUser: true,
    readByAdmin: false,
  })
  // While a human handover is active the message goes to the admin only —
  // no auto-reply. The admin answers in the same thread.
  if (paused) {
    await setDoc(
      doc(db, "chats", userId),
      {
        userId,
        lastMessage: clean.slice(0, 200),
        lastMessageAt: serverTimestamp(),
        unreadAdmin: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )
    return
  }
  const reply = generateAssistantReply(templates, clean, snapshot)
  await addDoc(collection(db, "chatMessages"), {
    chatId: userId,
    userId,
    sender: "assistant",
    text: reply,
    createdAt: serverTimestamp(),
    readByUser: false,
    readByAdmin: true,
  })
  await setDoc(
    doc(db, "chats", userId),
    {
      userId,
      lastMessage: reply.slice(0, 200),
      lastMessageAt: serverTimestamp(),
      unreadAdmin: 1,
      unreadUser: 1,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

/** Admin inbox: all threads, newest first. */
export const subscribeToAllChats = (cb: (threads: ChatThread[]) => void) => {
  const db = getDb()
  const q = query(collection(db, "chats"), orderBy("updatedAt", "desc"), limit(200))
  return onSnapshot(q, (snap) => {
    cb(
      snap.docs.map((d) => {
        const data = d.data() || {}
        return {
          userId: d.id,
          userName: String(data.userName || ""),
          userEmail: String(data.userEmail || ""),
          lastMessage: String(data.lastMessage || ""),
          lastMessageAt: data.lastMessageAt || null,
          unreadAdmin: Number(data.unreadAdmin || 0),
          unreadUser: Number(data.unreadUser || 0),
          language: String(data.language || "en"),
          needsHuman: data.needsHuman === true,
          humanRequestedAt: data.humanRequestedAt || null,
          status: data.status === "closed" ? ("closed" as const) : ("open" as const),
          closedAt: data.closedAt || null,
          closedReason: data.closedReason === "admin" ? ("admin" as const) : data.closedReason === "auto" ? ("auto" as const) : undefined,
          rating: typeof data.rating === "number" ? data.rating : undefined,
          ratedAt: data.ratedAt || null,
          lastRating: typeof data.lastRating === "number" ? data.lastRating : undefined,
          lastRatedAt: data.lastRatedAt || null,
        }
      }),
    )
  })
}

/** Admin reply via the API route (server verifies admin role + notifies the user). */
export const sendAdminChatReply = async (userId: string, text: string) => {
  const auth = getFirebaseAuth()
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
  if (!token) throw new Error("Admin sign-in required")
  const res = await fetch("/api/chat/admin-reply", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId, text: text.trim() }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || "Failed to send reply")
  return data
}

/**
 * Admin support inbox — user info card (owner 2026-12-13, "jaisy baki
 * bari apps karti hain"): who is this person, at a glance, above the
 * conversation. Read-only; every field from real Firestore records,
 * null/omitted when unavailable. Never includes password/PIN/OTP data.
 */
export interface AdminChatUserInfo {
  displayName: string
  email: string
  level: number
  mainBalance: number
  earningBalance: number
  /** Active + completed invested (level basis). */
  totalInvested: number
  activeInvestments: number
  lastDeposit: { status: string; amount: number; createdAt: string | null } | null
  referralCount: number
  accountCreatedAt: string | null
  language: string | null
}

export const loadAdminChatUserInfo = async (userId: string): Promise<AdminChatUserInfo | null> => {
  try {
    const db = getDb()
    const [investments, stats, userSnap, depositsSnap, referralsSnap] = await Promise.all([
      getUserInvestments(userId).catch(() => [] as any[]),
      getUserStats(userId).catch(() => null),
      getDoc(doc(db, "users", userId)).catch(() => null),
      getDocs(query(collection(db, "deposits"), where("userId", "==", userId), limit(100))).catch(() => null),
      getDocs(query(collection(db, "referrals"), where("referrerId", "==", userId), limit(500))).catch(() => null),
    ])
    const userData: any = userSnap && (userSnap as any).exists ? (userSnap as any).data() : {}
    const deposits = depositsSnap
      ? depositsSnap.docs
          .map((d) => d.data() as any)
          .sort((a, b) => (getThreadLastActivityMs({ lastMessageAt: b.createdAt }) || 0) - (getThreadLastActivityMs({ lastMessageAt: a.createdAt }) || 0))
      : []
    const last = deposits[0]
    return {
      displayName:
        String(userData.displayName || userData.firstName || "").trim() ||
        String(userData.email || "").split("@")[0] ||
        "",
      email: String(userData.email || ""),
      level: getLevel(levelTotalInvested(investments as any[])).level,
      mainBalance: toNumber((stats as any)?.balance),
      earningBalance: toNumber((stats as any)?.earning_wallet),
      totalInvested: levelTotalInvested(investments as any[]),
      activeInvestments: (investments as any[]).filter((i) => (i.status ?? "active") === "active").length,
      lastDeposit: last
        ? {
            status: String(last.status || "pending"),
            amount: toNumber(last.amount),
            createdAt: toIso(last.createdAt),
          }
        : null,
      referralCount: referralsSnap ? referralsSnap.size : toNumber((stats as any)?.referralCount),
      accountCreatedAt: toIso(userData.createdAt) || toIso((stats as any)?.createdAt),
      language: typeof userData.language === "string" && userData.language ? userData.language : null,
    }
  } catch {
    return null
  }
}
