/**
 * GET /api/draw/status — public iPhone lucky draw status (2026-12-04,
 * item I). No auth required for the count (it is public promo data).
 * With an optional Bearer ID token, the response also says whether
 * THAT user is entered and their rank among the first 10 Level 3
 * customers.
 */
import { NextResponse, type NextRequest } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { getDrawStatus } from "@/lib/draw"
import { IPHONE_DRAW } from "@/lib/gifts"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  try {
    const draw = await getDrawStatus()

    let entered = false
    let rank: number | null = null
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (token) {
      try {
        const { auth } = ensureAdminInitialized()
        const decoded = await auth.verifyIdToken(token)
        const entry = draw.entered.find((e) => e.userId === decoded.uid)
        if (entry) {
          entered = true
          rank = draw.entered.indexOf(entry) + 1
        }
      } catch {
        // Invalid/expired token — treat as signed out.
      }
    }

    return NextResponse.json({
      prize: IPHONE_DRAW.prize,
      level3Count: draw.level3Count,
      maxEntries: draw.maxEntries,
      spotsLeft: Math.max(0, draw.maxEntries - draw.level3Count),
      entered,
      rank,
      drawDate: IPHONE_DRAW.drawDate,
    })
  } catch (error: any) {
    console.error("[DRAW_STATUS]", error?.message || error)
    return NextResponse.json({ error: "Failed to load draw status" }, { status: 500 })
  }
}
