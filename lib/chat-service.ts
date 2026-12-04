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
 * POST /api/chat/admin-reply so the server can verify the admin role and
 * send the user a notification.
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
import { getUserReferralLink } from "@/lib/referral-service"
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
  const [investments, stats, userSnap, bonusSnap] = await Promise.all([
    getUserInvestments(userId).catch(() => [] as any[]),
    getUserStats(userId).catch(() => null),
    getDoc(doc(db, "users", userId)).catch(() => null),
    getDocs(query(collection(db, "referralBonuses"), where("referrerId", "==", userId), limit(500))).catch(
      () => null,
    ),
  ])

  const userData: any = userSnap && (userSnap as any).exists ? (userSnap as any).data() : {}
  const active = (investments as any[]).filter((i) => (i.status ?? "active") === "active")
  const investedTotal = active.reduce((s, i) => s + toNumber(i.amount), 0)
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
 * Human handover (2026-12-04): the user asked for a live person. Posts
 * their request + the assistant's connecting message, flags the thread
 * (needsHuman) so the admin inbox shows it first, and pauses auto-replies
 * until the admin resolves it. Works under the live rules — the owner may
 * update their own chats doc, no rule change needed.
 */
export const requestHumanHandover = async (
  userId: string,
  userName: string,
  userEmail: string,
  language: string,
  requestText: string,
  connectingText: string,
) => {
  const db = getDb()
  await addDoc(collection(db, "chatMessages"), {
    chatId: userId,
    userId,
    sender: "user",
    text: requestText,
    createdAt: serverTimestamp(),
    readByUser: true,
    readByAdmin: false,
  })
  await addDoc(collection(db, "chatMessages"), {
    chatId: userId,
    userId,
    sender: "assistant",
    text: connectingText,
    createdAt: serverTimestamp(),
    readByUser: false,
    readByAdmin: true,
  })
  await setDoc(
    doc(db, "chats", userId),
    {
      userId,
      userName,
      userEmail,
      language,
      needsHuman: true,
      humanRequestedAt: serverTimestamp(),
      lastMessage: connectingText.slice(0, 200),
      lastMessageAt: serverTimestamp(),
      unreadAdmin: increment(1),
      unreadUser: 1,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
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
