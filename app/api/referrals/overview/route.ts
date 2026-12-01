import { NextResponse } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { getReferrerOverview } from "@/lib/server-referrals"

export const runtime = "nodejs"

export async function GET(request: Request) {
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

    const overview = await getReferrerOverview(db, decoded.uid)
    return NextResponse.json({ success: true, ...overview })
  } catch (error: any) {
    console.error("[REFERRALS_OVERVIEW]", error)
    return NextResponse.json({ success: false, error: error?.message || "Failed to load referrals" }, { status: 500 })
  }
}
