import { NextResponse, type NextRequest } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { syncInvestmentLifecycleForUser } from "@/lib/server-investments"

export const runtime = "nodejs"

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { auth } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)

    if (!decoded.uid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await syncInvestmentLifecycleForUser(decoded.uid)
    return NextResponse.json({ success: true, ...result })
  } catch (error: any) {
    console.error("[INVESTMENT_SYNC_STATUS]", error)
    return NextResponse.json({ error: error?.message || "Failed to sync investment status" }, { status: 500 })
  }
}
