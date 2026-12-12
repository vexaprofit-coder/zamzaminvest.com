/**
 * GET /api/activity/recent — public live investor activity feed
 * (2026-12-12). REAL Firestore events only: approved deposits,
 * investments created, completed withdrawals. No seeded, simulated or
 * placeholder activity — when there are no real events this returns an
 * empty list and the homepage section hides itself.
 *
 * Privacy: first name only (fallback "Investor"), country code only
 * when stored on the user doc, investor level from cumulative invested.
 * Never email, full name, wallet address, userId or per-person totals.
 * Test/admin accounts are excluded (owner decision 2026-12-12) so only
 * real customer activity is shown; until real activity exists the feed
 * is empty and the homepage section hides itself.
 *
 * Cost: three bounded ordered reads (40 docs each, single-field index)
 * plus batched user/investment lookups for the ~12 shown events.
 * CDN-cached for 60s so homepage traffic does not hit Firestore.
 */
import { NextResponse } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { getLevel } from "@/lib/levels"
import { toDate } from "@/lib/user-analytics"

export const runtime = "nodejs"

type EventType = "deposit" | "investment" | "withdrawal"

interface RawEvent {
  type: EventType
  userId: string
  amount: number
  at: Date
}

/** Owner/test accounts whose activity must never appear as investor activity. */
const EXCLUDED_EMAILS = new Set([
  "vexaprofit@gmail.com",
  "testadmin@vexa.com",
  "gamcaalerts+test100@gmail.com",
])

const isExcludedUser = (user: Record<string, unknown> | undefined): boolean => {
  if (!user) return false
  const email = String(user.email ?? "").trim().toLowerCase()
  if (email && EXCLUDED_EMAILS.has(email)) return true
  return String(user.role ?? "").trim().toLowerCase() === "admin"
}

const num = (value: unknown): number => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

const firstNameOnly = (user: Record<string, unknown> | undefined): string => {
  const raw = String(user?.firstName ?? "").trim()
  // Letters (any script), spaces and hyphens only; cap length. Anything
  // that looks like an email or identifier falls back to "Investor".
  if (!raw || raw.includes("@") || raw.length > 24) return "Investor"
  const first = raw.split(/\s+/)[0]
  return /^[\p{L}][\p{L}'-]*$/u.test(first) ? first : "Investor"
}

const countryOf = (user: Record<string, unknown> | undefined): string | null => {
  const code = String(user?.detectedCountry ?? "").trim().toUpperCase()
  return /^[A-Z]{2}$/.test(code) ? code : null
}

export async function GET() {
  try {
    const { db } = ensureAdminInitialized()

    const [depositsSnap, investmentsSnap, withdrawalsSnap] = await Promise.all([
      db.collection("deposits").orderBy("createdAt", "desc").limit(40).get(),
      db.collection("investments").orderBy("createdAt", "desc").limit(40).get(),
      db.collection("withdrawals").orderBy("createdAt", "desc").limit(40).get(),
    ])

    const events: RawEvent[] = []
    const collect = (
      docs: FirebaseFirestore.QueryDocumentSnapshot[],
      type: EventType,
      accept: (d: Record<string, unknown>) => boolean,
      amountOf: (d: Record<string, unknown>) => number,
      atOf: (d: Record<string, unknown>) => Date | null,
    ) => {
      for (const doc of docs) {
        const d = doc.data() as Record<string, unknown>
        if (!accept(d)) continue
        const userId = String(d.userId ?? "")
        const amount = amountOf(d)
        const at = atOf(d)
        if (!userId || amount <= 0 || !at) continue
        events.push({ type, userId, amount, at })
      }
    }

    collect(
      depositsSnap.docs,
      "deposit",
      (d) => ["approved", "completed"].includes(String(d.status ?? "").toLowerCase()),
      (d) => num(d.amount),
      (d) => toDate(d.processedAt) ?? toDate(d.createdAt),
    )
    collect(
      investmentsSnap.docs,
      "investment",
      (d) => ["active", "completed", "released"].includes(String(d.status ?? "active").toLowerCase()),
      (d) => num(d.amount),
      (d) => toDate(d.createdAt) ?? toDate(d.startDate),
    )
    collect(
      withdrawalsSnap.docs,
      "withdrawal",
      (d) => String(d.status ?? "").toLowerCase() === "completed",
      (d) => (d.finalAmount !== undefined && d.finalAmount !== null ? num(d.finalAmount) : num(d.amount)),
      (d) => toDate(d.processedAt) ?? toDate(d.createdAt),
    )

    events.sort((a, b) => b.at.getTime() - a.at.getTime())

    // Exclude test/admin accounts BEFORE slicing to 12, so their events
    // cannot crowd real customer activity out of the feed.
    const candidateUserIds = [...new Set(events.map((e) => e.userId))]
    const candidateDocs =
      candidateUserIds.length > 0
        ? await db.getAll(...candidateUserIds.map((id) => db.collection("users").doc(id)))
        : []
    const userById = new Map<string, Record<string, unknown>>()
    candidateDocs.forEach((snap, i) => {
      if (snap.exists) userById.set(candidateUserIds[i], snap.data() as Record<string, unknown>)
    })
    const visible = events.filter((e) => !isExcludedUser(userById.get(e.userId)))
    const latest = visible.slice(0, 12)

    if (latest.length === 0) {
      return NextResponse.json(
        { events: [] },
        { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
      )
    }

    const userIds = [...new Set(latest.map((e) => e.userId))]

    // Level per shown user: cumulative active+completed invested.
    const investedByUser = new Map<string, number>()
    const invSnap = await db
      .collection("investments")
      .where("userId", "in", userIds.slice(0, 30))
      .select("userId", "amount", "status")
      .get()
    for (const doc of invSnap.docs) {
      const d = doc.data() as Record<string, unknown>
      const status = String(d.status ?? "active").toLowerCase()
      if (status !== "active" && status !== "completed") continue
      const uid = String(d.userId ?? "")
      investedByUser.set(uid, (investedByUser.get(uid) ?? 0) + num(d.amount))
    }

    return NextResponse.json(
      {
        events: latest.map((e) => ({
          type: e.type,
          amount: e.amount,
          level: getLevel(investedByUser.get(e.userId) ?? 0).level,
          displayName: firstNameOnly(userById.get(e.userId)),
          country: countryOf(userById.get(e.userId)),
          createdAt: e.at.toISOString(),
        })),
      },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
    )
  } catch (error: any) {
    console.error("[ACTIVITY_RECENT]", error?.message || error)
    // Honest empty feed on failure — the homepage hides the section.
    return NextResponse.json({ events: [] }, { status: 200 })
  }
}
