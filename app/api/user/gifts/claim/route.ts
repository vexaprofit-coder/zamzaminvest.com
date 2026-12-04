/**
 * POST /api/user/gifts/claim — claim a referral gift (2026-12-04, item I).
 * Bearer ID token; the uid comes from the token.
 *
 * The server re-checks the milestone from live data (active referrals)
 * and refuses locked gifts or duplicate claims. A successful claim writes
 * ONE pending row to `user_gift_claims` for admin review — NO money
 * moves here (there is no working automatic crediting path for one-off
 * bonuses; the legacy manuallyPayReferralBonus() is disabled). The admin
 * reviews the claim record and credits the bonus.
 */
import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { getActiveReferrals } from "@/lib/server-active-referrals"
import { GIFT_TIERS } from "@/lib/gifts"

export const runtime = "nodejs"

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    const uid = decoded.uid

    const body = await request.json().catch(() => ({}))
    const giftId = typeof body.giftId === "string" ? body.giftId : ""
    const tier = GIFT_TIERS.find((t) => t.id === giftId)
    if (!tier) {
      return NextResponse.json({ error: "Unknown gift." }, { status: 400 })
    }

    const referrals = await getActiveReferrals(db, uid)
    if (referrals.active < tier.referralsRequired) {
      return NextResponse.json({ error: "This gift is still locked." }, { status: 403 })
    }

    const existing = await db
      .collection("user_gift_claims")
      .where("userId", "==", uid)
      .where("giftId", "==", giftId)
      .limit(1)
      .get()
    if (!existing.empty) {
      return NextResponse.json({ error: "This gift was already claimed.", status: "pending" }, { status: 409 })
    }

    await db.collection("user_gift_claims").add({
      userId: uid,
      userEmail: decoded.email || "",
      giftId: tier.id,
      referralsRequired: tier.referralsRequired,
      bonusUsdt: tier.bonusUsdt,
      badge: tier.badge,
      status: "pending",
      createdAt: FieldValue.serverTimestamp(),
    })

    return NextResponse.json({ ok: true, status: "pending" })
  } catch (error: any) {
    console.error("[GIFT_CLAIM]", error?.message || error)
    return NextResponse.json({ error: "Could not claim the gift" }, { status: 500 })
  }
}
