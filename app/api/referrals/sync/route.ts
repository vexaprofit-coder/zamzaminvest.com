import { NextResponse } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { syncReferralsForReferrer } from "@/lib/server-referrals"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null

    if (!token) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)

    if (!decoded.uid) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const result = await syncReferralsForReferrer(db, decoded.uid)
    return NextResponse.json({ success: true, ...result })
  } catch (error: any) {
    console.error("[REFERRALS_SYNC]", error)
    return NextResponse.json({ success: false, error: error?.message || "Failed to sync referrals" }, { status: 500 })
  }
}
