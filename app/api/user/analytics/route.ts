/**
 * GET /api/user/analytics — the signed-in user's own analysis numbers
 * (2026-12-12). Bearer ID token; uid comes from the token, so a user
 * only ever sees their own data. Read-only; real Firestore records
 * only, aggregated by lib/user-analytics.ts.
 */
import { NextResponse, type NextRequest } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { aggregateUserAnalytics, type RecordLike } from "@/lib/user-analytics"
import { getLevel } from "@/lib/levels"

export const runtime = "nodejs"

const rows = (snap: FirebaseFirestore.QuerySnapshot): RecordLike[] =>
  snap.docs.map((d) => d.data() as RecordLike)

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    const uid = decoded.uid

    const [statsSnap, depositsSnap, withdrawalsSnap, investmentsSnap, transactionsSnap, bonusesSnap] =
      await Promise.all([
        db.collection("userStats").doc(uid).get(),
        db.collection("deposits").where("userId", "==", uid).get(),
        db.collection("withdrawals").where("userId", "==", uid).get(),
        db.collection("investments").where("userId", "==", uid).get(),
        db.collection("transactions").where("userId", "==", uid).get(),
        db.collection("referralBonuses").where("referrerId", "==", uid).get(),
      ])

    const analytics = aggregateUserAnalytics({
      stats: statsSnap.exists ? (statsSnap.data() as RecordLike) : {},
      deposits: rows(depositsSnap),
      withdrawals: rows(withdrawalsSnap),
      investments: rows(investmentsSnap),
      transactions: rows(transactionsSnap),
      referralBonuses: rows(bonusesSnap),
    })

    const level = getLevel(analytics.totalInvestedActiveCompleted)

    return NextResponse.json({
      ...analytics,
      level: level.level,
      amountToNextLevel: level.amountToNext,
    })
  } catch (error: any) {
    console.error("[USER_ANALYTICS]", error?.message || error)
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 })
  }
}
