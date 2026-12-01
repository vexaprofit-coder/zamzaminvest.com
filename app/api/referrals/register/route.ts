import { NextResponse } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createReferralRelationship } from "@/lib/server-referrals"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null

    if (!token) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const referralCode = String(body?.referralCode || "").trim().toUpperCase()
    const referredUserId = String(body?.referredUserId || "").trim()
    const referredUserEmail = String(body?.referredUserEmail || "").trim()
    const referredUserName = String(body?.referredUserName || "").trim()

    if (!referralCode || !referredUserId || !referredUserEmail || !referredUserName) {
      return NextResponse.json({ success: false, error: "Missing referral payload" }, { status: 400 })
    }

    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)

    if (!decoded.uid || decoded.uid !== referredUserId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 403 })
    }

    const result = await createReferralRelationship({
      db,
      referralCode,
      referredUserId,
      referredUserEmail,
      referredUserName,
    })

    return NextResponse.json({
      success: true,
      referralId: result.referralId,
      referrerId: result.referrerId,
    })
  } catch (error: any) {
    console.error("[REGISTER_REFERRAL]", error)
    return NextResponse.json({ success: false, error: error?.message || "Failed to create referral" }, { status: 500 })
  }
}
