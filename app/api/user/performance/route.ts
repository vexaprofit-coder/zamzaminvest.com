/**
 * GET /api/user/performance — the signed-in user's performance summary
 * (2026-12-04, item I). Bearer ID token; the uid comes from the token.
 * Real Firestore data only, computed server-side with the Admin SDK.
 */
import { NextResponse, type NextRequest } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { getActiveReferrals } from "@/lib/server-active-referrals"
import { getDrawStatus } from "@/lib/draw"
import { GIFT_TIERS } from "@/lib/gifts"

export const runtime = "nodejs"

const toNumber = (value: unknown): number => {
  const n = Number(value || 0)
  return Number.isFinite(n) ? n : 0
}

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

    const [statsSnap, invSnap, bonusSnap, claimsSnap, referrals, draw] = await Promise.all([
      db.collection("userStats").doc(uid).get(),
      db.collection("investments").where("userId", "==", uid).get(),
      db.collection("referralBonuses").where("referrerId", "==", uid).get(),
      db.collection("user_gift_claims").where("userId", "==", uid).get(),
      getActiveReferrals(db, uid),
      getDrawStatus(),
    ])

    const stats = statsSnap.exists ? statsSnap.data() || {} : {}
    const investments = invSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
    const activeInvestments = investments.filter((inv) => {
      const status = String(inv.status || "").toLowerCase()
      return status === "active" || status === "completed"
    })
    const totalInvested = activeInvestments.reduce((sum, inv) => sum + toNumber(inv.amount), 0)

    const bonusTotals = { level1: 0, level2: 0, level3: 0, total: 0 }
    bonusSnap.docs.forEach((docSnap) => {
      const data = docSnap.data() || {}
      const amount = toNumber(data.bonusAmount)
      if (data.level === 1) bonusTotals.level1 += amount
      else if (data.level === 2) bonusTotals.level2 += amount
      else if (data.level === 3) bonusTotals.level3 += amount
      bonusTotals.total += amount
    })

    const claims: Record<string, { status: string; createdAt?: string }> = {}
    claimsSnap.docs.forEach((docSnap) => {
      const data = docSnap.data() || {}
      const giftId = String(data.giftId || "")
      if (!giftId) return
      claims[giftId] = { status: String(data.status || "pending") }
    })

    const enteredEntry = draw.entered.find((entry) => entry.userId === uid)
    const gifts = GIFT_TIERS.map((tier) => ({
      ...tier,
      unlocked: referrals.active >= tier.referralsRequired,
      claimStatus: claims[tier.id]?.status ?? null,
    }))

    return NextResponse.json({
      totalInvested,
      totalEarned: toNumber(stats.totalEarned),
      balance: toNumber(stats.balance),
      earningWallet: toNumber(stats.earning_wallet),
      lockedWallet: toNumber(stats.locked_wallet),
      activeInvestments: activeInvestments.length,
      totalReferrals: referrals.total,
      activeReferrals: referrals.active,
      activeReferralList: referrals.activeReferrals,
      referralEarnings: bonusTotals,
      gifts,
      draw: {
        level3Count: draw.level3Count,
        maxEntries: draw.maxEntries,
        entered: Boolean(enteredEntry),
        rank: enteredEntry ? draw.entered.indexOf(enteredEntry) + 1 : null,
      },
    })
  } catch (error: any) {
    console.error("[USER_PERFORMANCE]", error?.message || error)
    return NextResponse.json({ error: "Failed to load performance" }, { status: 500 })
  }
}
