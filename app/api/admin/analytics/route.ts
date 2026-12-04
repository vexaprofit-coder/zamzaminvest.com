/**
 * GET /api/admin/analytics — daily analytics (W3: items E4 + E5).
 *
 * Admin-only (Bearer ID token + users-doc role + ADMIN_EMAILS allowlist,
 * same gate as the other admin routes). Day boundaries are in Asia/Riyadh
 * (UTC+3, no DST). One range query per collection on createdAt, bucketed
 * by day in this route — no Firestore rules changes needed (Admin SDK).
 *
 * Query: ?range=today|yesterday|7d (default 7d)
 * Response: { range, days: [{ date, newUsers, newUserEmails, deposits,
 *   depositTotal, withdrawals, withdrawalTotal, investments,
 *   investmentTotal, newChats, chatMessages, referrals, referralClicks,
 *   activeUsers }], totals: {...same fields summed...}, onlineNow }
 *
 * Notes on real data shapes (checked 2026-12-04):
 * - chats/{userId} has NO createdAt — only updatedAt / lastMessageAt.
 *   "New chat threads" is bucketed by updatedAt (first activity of the
 *   thread that day). A thread active on several days counts once per day.
 * - referral_clicks and users.lastSeenAt are written by other workers in
 *   this same batch; both are tolerated as absent/empty (0 / empty list).
 * - chatMessages are counted with a normal query (not count()) so the
 *   per-day bucketing stays in one pass.
 */
import { NextResponse, type NextRequest } from "next/server"
import { Timestamp } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000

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

/** "YYYY-MM-DD" of a ms timestamp in Asia/Riyadh (UTC+3). */
const riyadhDateKey = (ms: number) => new Date(ms + RIYADH_OFFSET_MS).toISOString().slice(0, 10)

/** Start-of-day (00:00 Riyadh) in ms since epoch for a YYYY-MM-DD date. */
const riyadhDayStartMs = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number)
  return Date.UTC(year, month - 1, day) - RIYADH_OFFSET_MS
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
      return ((value as { seconds: number }).seconds + ((value as { nanoseconds?: number }).nanoseconds || 0) / 1e9) * 1000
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

const toEmail = (value: unknown) => (typeof value === "string" && value.includes("@") ? value : "")

interface DayStats {
  date: string
  newUsers: number
  newUserEmails: string[]
  deposits: number
  depositTotal: number
  withdrawals: number
  withdrawalTotal: number
  investments: number
  investmentTotal: number
  newChats: number
  chatMessages: number
  referrals: number
  referralClicks: number
  activeUsers: number
}

const emptyDay = (date: string): DayStats => ({
  date,
  newUsers: 0,
  newUserEmails: [],
  deposits: 0,
  depositTotal: 0,
  withdrawals: 0,
  withdrawalTotal: 0,
  investments: 0,
  investmentTotal: 0,
  newChats: 0,
  chatMessages: 0,
  referrals: 0,
  referralClicks: 0,
  activeUsers: 0,
})

export async function GET(request: NextRequest) {
  try {
    const { db } = await verifyAdmin(request)

    const rangeParam = request.nextUrl.searchParams.get("range") || "7d"
    const range = rangeParam === "today" || rangeParam === "yesterday" ? rangeParam : "7d"

    const nowMs = Date.now()
    const todayKey = riyadhDateKey(nowMs)
    const todayStartMs = riyadhDayStartMs(todayKey)
    const yesterdayKey = riyadhDateKey(todayStartMs - 1)
    const yesterdayStartMs = riyadhDayStartMs(yesterdayKey)

    let dayKeys: string[]
    let rangeStartMs: number
    if (range === "today") {
      dayKeys = [todayKey]
      rangeStartMs = todayStartMs
    } else if (range === "yesterday") {
      dayKeys = [yesterdayKey]
      rangeStartMs = yesterdayStartMs
    } else {
      dayKeys = Array.from({ length: 7 }, (_, i) => riyadhDateKey(todayStartMs - i * 24 * 60 * 60 * 1000)).reverse()
      rangeStartMs = riyadhDayStartMs(dayKeys[0])
    }

    const days = new Map<string, DayStats>(dayKeys.map((key) => [key, emptyDay(key)]))
    const bucket = (ms: number | null) => (ms === null ? null : days.get(riyadhDateKey(ms)) || null)
    const rangeStart = Timestamp.fromMillis(rangeStartMs)

    // One range query per collection on createdAt (>= range start).
    // referral_clicks may not exist yet (other worker) — a missing
    // collection just returns an empty snapshot, but guard anyway.
    const [usersSnap, depositsSnap, withdrawalsSnap, investmentsSnap, chatsSnap, chatMessagesSnap, referralsSnap, referralClicksSnap, activeUsersSnap] =
      await Promise.all([
        db.collection("users").where("createdAt", ">=", rangeStart).get(),
        db.collection("deposits").where("createdAt", ">=", rangeStart).get(),
        db.collection("withdrawals").where("createdAt", ">=", rangeStart).get(),
        db.collection("investments").where("createdAt", ">=", rangeStart).get(),
        // chats has no createdAt — bucket by updatedAt (fallback lastMessageAt).
        db.collection("chats").where("updatedAt", ">=", rangeStart).get(),
        db.collection("chatMessages").where("createdAt", ">=", rangeStart).get(),
        db.collection("referrals").where("createdAt", ">=", rangeStart).get(),
        db
          .collection("referral_clicks")
          .where("createdAt", ">=", rangeStart)
          .get()
          .catch(() => null),
        // Active users: lastSeenAt within the range (may not exist yet).
        db
          .collection("users")
          .where("lastSeenAt", ">=", rangeStart)
          .get()
          .catch(() => null),
      ])

    for (const docSnap of usersSnap.docs) {
      const data = docSnap.data() || {}
      const day = bucket(toMillis(data.createdAt))
      if (!day) continue
      day.newUsers += 1
      const email = toEmail(data.email)
      if (email && day.newUserEmails.length < 5) day.newUserEmails.push(email)
    }

    for (const docSnap of depositsSnap.docs) {
      const data = docSnap.data() || {}
      const day = bucket(toMillis(data.createdAt))
      if (!day) continue
      day.deposits += 1
      day.depositTotal += toNumber(data.amount)
    }
    for (const docSnap of withdrawalsSnap.docs) {
      const data = docSnap.data() || {}
      const day = bucket(toMillis(data.createdAt))
      if (!day) continue
      day.withdrawals += 1
      day.withdrawalTotal += toNumber(data.amount)
    }
    for (const docSnap of investmentsSnap.docs) {
      const data = docSnap.data() || {}
      const day = bucket(toMillis(data.createdAt))
      if (!day) continue
      day.investments += 1
      day.investmentTotal += toNumber(data.amount)
    }
    for (const docSnap of chatsSnap.docs) {
      const data = docSnap.data() || {}
      const day = bucket(toMillis(data.updatedAt) ?? toMillis(data.lastMessageAt))
      if (!day) continue
      day.newChats += 1
    }
    for (const docSnap of chatMessagesSnap.docs) {
      const data = docSnap.data() || {}
      const day = bucket(toMillis(data.createdAt))
      if (!day) continue
      day.chatMessages += 1
    }
    for (const docSnap of referralsSnap.docs) {
      const data = docSnap.data() || {}
      const day = bucket(toMillis(data.createdAt))
      if (!day) continue
      day.referrals += 1
    }
    if (referralClicksSnap) {
      for (const docSnap of referralClicksSnap.docs) {
        const data = docSnap.data() || {}
        const day = bucket(toMillis(data.createdAt))
        if (!day) continue
        day.referralClicks += 1
      }
    }

    // Active users per day (lastSeenAt within that day). One doc per user
    // in `users`, so counts are already distinct users.
    if (activeUsersSnap) {
      for (const docSnap of activeUsersSnap.docs) {
        const data = docSnap.data() || {}
        const ms = toMillis(data.lastSeenAt)
        if (ms === null) continue
        const day = days.get(riyadhDateKey(ms))
        if (!day) continue
        day.activeUsers += 1
      }
    }

    // Online now: lastSeenAt within the last 5 minutes.
    let onlineNow = 0
    if (activeUsersSnap) {
      const fiveMinAgo = nowMs - 5 * 60 * 1000
      for (const docSnap of activeUsersSnap.docs) {
        const ms = toMillis((docSnap.data() || {}).lastSeenAt)
        if (ms !== null && ms >= fiveMinAgo) onlineNow += 1
      }
    }

    const dayList = dayKeys.map((key) => days.get(key) as DayStats)
    const totals: Omit<DayStats, "date"> & { date: string } = {
      date: range === "7d" ? `${dayKeys[0]} to ${dayKeys[dayKeys.length - 1]}` : dayKeys[0],
      newUsers: 0,
      newUserEmails: [],
      deposits: 0,
      depositTotal: 0,
      withdrawals: 0,
      withdrawalTotal: 0,
      investments: 0,
      investmentTotal: 0,
      newChats: 0,
      chatMessages: 0,
      referrals: 0,
      referralClicks: 0,
      activeUsers: 0,
    }
    for (const day of dayList) {
      totals.newUsers += day.newUsers
      for (const email of day.newUserEmails) {
        if (totals.newUserEmails.length < 5 && !totals.newUserEmails.includes(email)) totals.newUserEmails.push(email)
      }
      totals.deposits += day.deposits
      totals.depositTotal += day.depositTotal
      totals.withdrawals += day.withdrawals
      totals.withdrawalTotal += day.withdrawalTotal
      totals.investments += day.investments
      totals.investmentTotal += day.investmentTotal
      totals.newChats += day.newChats
      totals.chatMessages += day.chatMessages
      totals.referrals += day.referrals
      totals.referralClicks += day.referralClicks
      totals.activeUsers += day.activeUsers
    }

    return NextResponse.json({ range, days: dayList, totals, onlineNow })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    console.error("[ADMIN_ANALYTICS]", error?.message || error)
    return NextResponse.json({ error: "Failed to load analytics" }, { status })
  }
}
