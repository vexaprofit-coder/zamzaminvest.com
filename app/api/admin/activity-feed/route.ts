/**
 * GET /api/admin/activity-feed — live activity feed (W3: item E5).
 *
 * Admin-only (Bearer ID token + users-doc role + ADMIN_EMAILS allowlist,
 * same gate as the other admin routes). Merges the newest items from each
 * source collection, newest first. Real Firestore data only.
 *
 * Query: ?type=all|signup|deposit|withdrawal|investment|chat|referral
 *        &limit=50 (default 50, max 100)
 * Response: [{ id, type, title, detail, userEmail?, userId?, createdAt }]
 *   createdAt is an ISO string. type is one of the filter values above.
 *
 * Notes on real data shapes (checked 2026-12-04):
 * - chats/{userId} has NO createdAt — only updatedAt / lastMessageAt, and
 *   the doc id IS the userId. It also carries userEmail / userName when set.
 * - deposits carry userEmail; other collections carry userId, resolved to
 *   an email via a users-doc lookup (one batched getAll per request).
 * - referrals carry referrerId + referredUserId (+ referredUserEmail when set).
 */
import { NextResponse, type NextRequest } from "next/server"
import { Timestamp } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const verifyAdmin = async (request: NextRequest) => {
  const authHeader = request.headers.get("authorization")
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
  if (!token) {
    throw new Error("Unauthorized")
  }

  const { auth, db } = ensureAdminInitialized()
  const decoded = await auth.verifyIdToken(token)
  const adminSnap = await db.collection("users").doc(decoded.uid).get()
  if (!adminSnap.exists) {
    throw new Error("Unauthorized")
  }
  const adminData = adminSnap.data() || {}
  if (adminData.role !== "admin") {
    throw new Error("Unauthorized")
  }

  const allowlist = parseAllowlist(process.env.ADMIN_EMAILS)
  const email = (decoded.email || "").toLowerCase()
  if (allowlist.length > 0 && !allowlist.includes(email)) {
    throw new Error("Unauthorized")
  }

  return { adminId: decoded.uid, db }
}

const toMillis = (value: unknown): number | null => {
  if (!value) return null
  try {
    if (typeof (value as Timestamp).toMillis === "function") return (value as Timestamp).toMillis()
    if (typeof (value as { toDate?: unknown }).toDate === "function") {
      const date = (value as { toDate: () => Date }).toDate()
      return Number.isNaN(date.getTime()) ? null : date.getTime()
    }
    if (typeof value === "object" && typeof (value as { seconds?: unknown }).seconds === "number") {
      return (value as { seconds: number }).seconds * 1000
    }
    const date = new Date(value as string | number)
    return Number.isNaN(date.getTime()) ? null : date.getTime()
  } catch {
    return null
  }
}

const toNumber = (value: unknown) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0
  if (typeof value === "string") {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

const formatMoney = (value: number) =>
  `$${value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`

type FeedType = "signup" | "deposit" | "withdrawal" | "investment" | "chat" | "referral"

interface FeedItem {
  id: string
  type: FeedType
  title: string
  detail: string
  userEmail?: string
  userId?: string
  createdAt: string
  createdAtMs: number
}

const asText = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : "")

export async function GET(request: NextRequest) {
  try {
    const { db } = await verifyAdmin(request)

    const typeParam = request.nextUrl.searchParams.get("type") || "all"
    const validTypes: FeedType[] = ["signup", "deposit", "withdrawal", "investment", "chat", "referral"]
    const typeFilter: FeedType | "all" = (validTypes as string[]).includes(typeParam) ? (typeParam as FeedType) : "all"
    const limitParam = Number(request.nextUrl.searchParams.get("limit") || 50)
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(Math.floor(limitParam), 1), 100) : 50
    // Merged view needs a few per source; a single-type view may need the full limit.
    const perSource = typeFilter === "all" ? 20 : limit

    const wanted = (t: FeedType) => typeFilter === "all" || typeFilter === t

    const [usersSnap, depositsSnap, withdrawalsSnap, investmentsSnap, chatsSnap, referralsSnap] = await Promise.all([
      wanted("signup")
        ? db.collection("users").orderBy("createdAt", "desc").limit(perSource).get()
        : Promise.resolve(null),
      wanted("deposit")
        ? db.collection("deposits").orderBy("createdAt", "desc").limit(perSource).get()
        : Promise.resolve(null),
      wanted("withdrawal")
        ? db.collection("withdrawals").orderBy("createdAt", "desc").limit(perSource).get()
        : Promise.resolve(null),
      wanted("investment")
        ? db.collection("investments").orderBy("createdAt", "desc").limit(perSource).get()
        : Promise.resolve(null),
      wanted("chat")
        ? db.collection("chats").orderBy("updatedAt", "desc").limit(perSource).get()
        : Promise.resolve(null),
      wanted("referral")
        ? db.collection("referrals").orderBy("createdAt", "desc").limit(perSource).get()
        : Promise.resolve(null),
    ])

    // Resolve userId -> email for items that don't carry an email already.
    const userIds = new Set<string>()
    const collectUserId = (data: Record<string, unknown>) => {
      const id = asText(data.userId) || asText(data.referrerId) || asText(data.referredUserId)
      if (id) userIds.add(id)
    }
    for (const snap of [depositsSnap, withdrawalsSnap, investmentsSnap, referralsSnap]) {
      if (!snap) continue
      for (const docSnap of snap.docs) collectUserId((docSnap.data() || {}) as Record<string, unknown>)
    }
    if (chatsSnap) {
      for (const docSnap of chatsSnap.docs) userIds.add(docSnap.id)
    }

    const emailByUserId = new Map<string, string>()
    if (userIds.size > 0) {
      const refs = [...userIds].map((id) => db.collection("users").doc(id))
      const userDocs = await db.getAll(...refs)
      for (const userDoc of userDocs) {
        if (!userDoc.exists) continue
        const email = asText((userDoc.data() || {}).email)
        if (email) emailByUserId.set(userDoc.id, email)
      }
    }
    const emailFor = (userId: string, fallback = "") => emailByUserId.get(userId) || fallback

    const items: FeedItem[] = []
    const push = (item: Omit<FeedItem, "createdAt" | "createdAtMs"> & { createdAtMs: number | null }) => {
      const { createdAtMs, ...rest } = item
      if (createdAtMs === null) return
      items.push({ ...rest, createdAtMs, createdAt: new Date(createdAtMs).toISOString() })
    }

    if (usersSnap) {
      for (const docSnap of usersSnap.docs) {
        const data = (docSnap.data() || {}) as Record<string, unknown>
        const email = asText(data.email)
        push({
          id: `signup-${docSnap.id}`,
          type: "signup",
          title: `New signup — ${email || "unknown user"}`,
          detail: asText(data.displayName) || asText(data.firstName) ? `Name: ${asText(data.displayName) || `${asText(data.firstName)} ${asText(data.lastName)}`.trim()}` : "New user account created",
          userEmail: email || undefined,
          userId: docSnap.id,
          createdAtMs: toMillis(data.createdAt),
        })
      }
    }
    if (depositsSnap) {
      for (const docSnap of depositsSnap.docs) {
        const data = (docSnap.data() || {}) as Record<string, unknown>
        const userId = asText(data.userId)
        const email = asText(data.userEmail) || emailFor(userId)
        const status = asText(data.status) || "pending"
        push({
          id: `deposit-${docSnap.id}`,
          type: "deposit",
          title: `Deposit submitted — ${formatMoney(toNumber(data.amount))} (${status})`,
          detail: email ? `From ${email}` : "Deposit request",
          userEmail: email || undefined,
          userId: userId || undefined,
          createdAtMs: toMillis(data.createdAt),
        })
      }
    }
    if (withdrawalsSnap) {
      for (const docSnap of withdrawalsSnap.docs) {
        const data = (docSnap.data() || {}) as Record<string, unknown>
        const userId = asText(data.userId)
        const email = asText(data.userEmail) || emailFor(userId)
        const status = asText(data.status) || "pending"
        push({
          id: `withdrawal-${docSnap.id}`,
          type: "withdrawal",
          title: `Withdrawal requested — ${formatMoney(toNumber(data.amount))} (${status})`,
          detail: email ? `From ${email}` : "Withdrawal request",
          userEmail: email || undefined,
          userId: userId || undefined,
          createdAtMs: toMillis(data.createdAt),
        })
      }
    }
    if (investmentsSnap) {
      for (const docSnap of investmentsSnap.docs) {
        const data = (docSnap.data() || {}) as Record<string, unknown>
        const userId = asText(data.userId)
        const email = asText(data.userEmail) || emailFor(userId)
        const status = asText(data.status) || "active"
        push({
          id: `investment-${docSnap.id}`,
          type: "investment",
          title: `New investment — ${formatMoney(toNumber(data.amount))} (${status})`,
          detail: email ? `By ${email}` : "Pooled plan investment",
          userEmail: email || undefined,
          userId: userId || undefined,
          createdAtMs: toMillis(data.createdAt),
        })
      }
    }
    if (chatsSnap) {
      for (const docSnap of chatsSnap.docs) {
        const data = (docSnap.data() || {}) as Record<string, unknown>
        const userId = docSnap.id
        const email = asText(data.userEmail) || emailFor(userId)
        const lastMessage = asText(data.lastMessage)
        push({
          id: `chat-${docSnap.id}`,
          type: "chat",
          title: `New chat thread — ${email || "unknown user"}`,
          detail: lastMessage ? `Latest: ${lastMessage.slice(0, 120)}` : "Support chat thread",
          userEmail: email || undefined,
          userId,
          createdAtMs: toMillis(data.updatedAt) ?? toMillis(data.lastMessageAt),
        })
      }
    }
    if (referralsSnap) {
      for (const docSnap of referralsSnap.docs) {
        const data = (docSnap.data() || {}) as Record<string, unknown>
        const referrerId = asText(data.referrerId)
        const referredId = asText(data.referredUserId)
        const referrerEmail = emailFor(referrerId)
        const referredEmail = asText(data.referredUserEmail) || emailFor(referredId)
        push({
          id: `referral-${docSnap.id}`,
          type: "referral",
          title: `New referral — ${referredEmail || "new user"} joined${referrerEmail ? ` via ${referrerEmail}` : ""}`,
          detail: asText(data.referralCode) ? `Referral code: ${asText(data.referralCode)}` : "Referral signup",
          userEmail: referredEmail || referrerEmail || undefined,
          userId: referredId || referrerId || undefined,
          createdAtMs: toMillis(data.createdAt),
        })
      }
    }

    items.sort((a, b) => b.createdAtMs - a.createdAtMs)
    const page = items.slice(0, limit)
    // createdAtMs is internal only — strip it from the response.
    const out = page.map(({ createdAtMs: _createdAtMs, ...rest }) => rest)
    return NextResponse.json(out)
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    console.error("[ADMIN_ACTIVITY_FEED]", error?.message || error)
    return NextResponse.json({ error: "Failed to load activity feed" }, { status })
  }
}
