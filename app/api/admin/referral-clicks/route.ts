import { NextResponse, type NextRequest } from "next/server"
import { Timestamp } from "firebase-admin/firestore"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const MAX_DAYS = 90
const MAX_DOCS = 5000
const RECENT_LIMIT = 20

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

  return { adminId: decoded.uid, auth, db }
}

/** UTC ms of Riyadh midnight (00:00 Asia/Riyadh) for the day containing `nowMs`. */
const riyadhMidnightUtcMs = (nowMs: number) => {
  const riyadhNow = nowMs + RIYADH_OFFSET_MS
  const dayStart = Math.floor(riyadhNow / DAY_MS) * DAY_MS
  return dayStart - RIYADH_OFFSET_MS
}

/** Riyadh calendar date (YYYY-MM-DD) for a UTC timestamp. */
const riyadhDateString = (ms: number) => {
  const d = new Date(ms + RIYADH_OFFSET_MS)
  return d.toISOString().slice(0, 10)
}

/**
 * GET /api/admin/referral-clicks — admin-only (Bearer ID token + role +
 * ADMIN_EMAILS allowlist, same pattern as /api/admin/users/[userId]).
 *
 * Query params: `userId` (optional, filters by referrerId), `days`
 * (default 7, max 90).
 *
 * Returns { total, byDay: [{ date, count }], byReferrer: [{ referrerId,
 * referrerEmail, code, count }], recent: [{ id, code, referrerEmail,
 * createdAt }] } — days bucketed on Asia/Riyadh (UTC+3) boundaries,
 * recent limited to 20, newest first.
 */
export async function GET(request: NextRequest) {
  try {
    await verifyAdmin(request)
    const { db } = ensureAdminInitialized()

    const searchParams = request.nextUrl.searchParams
    const userId = (searchParams.get("userId") || "").trim()
    const daysRaw = Number(searchParams.get("days") || 7)
    const days = Number.isFinite(daysRaw) ? Math.min(Math.max(Math.floor(daysRaw), 1), MAX_DAYS) : 7

    const nowMs = Date.now()
    const rangeStartMs = riyadhMidnightUtcMs(nowMs) - (days - 1) * DAY_MS
    const rangeStart = Timestamp.fromMillis(rangeStartMs)

    // When filtering by referrer, query on referrerId alone and filter the
    // date in code — avoids needing a composite Firestore index.
    const snap = userId
      ? await db.collection("referral_clicks").where("referrerId", "==", userId).limit(MAX_DOCS).get()
      : await db
          .collection("referral_clicks")
          .where("createdAt", ">=", rangeStart)
          .orderBy("createdAt", "desc")
          .limit(MAX_DOCS)
          .get()

    const clicks: {
      id: string
      code: string
      referrerId: string
      referrerEmail: string
      createdAt?: Timestamp
    }[] = snap.docs
      .map((docSnap) => {
        const data = docSnap.data() || {}
        return {
          id: docSnap.id,
          code: typeof data.code === "string" ? data.code : "",
          referrerId: typeof data.referrerId === "string" ? data.referrerId : "",
          referrerEmail: typeof data.referrerEmail === "string" ? data.referrerEmail : "",
          createdAt: data.createdAt as Timestamp | undefined,
        }
      })
      .filter((click) => (click.createdAt?.toMillis?.() ?? 0) >= rangeStartMs)
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))

    // Bucket by Riyadh calendar day (pre-seeded so empty days show 0).
    const byDayMap = new Map<string, number>()
    for (let i = 0; i < days; i++) {
      byDayMap.set(riyadhDateString(rangeStartMs + i * DAY_MS), 0)
    }
    const byReferrerMap = new Map<string, { referrerId: string; referrerEmail: string; code: string; count: number }>()
    for (const click of clicks) {
      const ms = click.createdAt?.toMillis?.() ?? 0
      const date = riyadhDateString(ms)
      if (byDayMap.has(date)) {
        byDayMap.set(date, (byDayMap.get(date) || 0) + 1)
      }
      const referrerId = click.referrerId
      if (referrerId) {
        const entry = byReferrerMap.get(referrerId) || {
          referrerId,
          referrerEmail: click.referrerEmail,
          code: click.code,
          count: 0,
        }
        entry.count += 1
        byReferrerMap.set(referrerId, entry)
      }
    }

    const byDay = [...byDayMap.entries()].map(([date, count]) => ({ date, count }))
    const byReferrer = [...byReferrerMap.values()].sort((a, b) => b.count - a.count)
    const recent = clicks.slice(0, RECENT_LIMIT).map((click) => ({
      id: click.id,
      code: click.code,
      referrerEmail: click.referrerEmail,
      createdAt: click.createdAt?.toDate?.()?.toISOString() || null,
    }))

    return NextResponse.json({ total: clicks.length, byDay, byReferrer, recent })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    console.error("[ADMIN_REFERRAL_CLICKS]", error?.message || error)
    return NextResponse.json({ error: "Failed to load referral clicks" }, { status })
  }
}
