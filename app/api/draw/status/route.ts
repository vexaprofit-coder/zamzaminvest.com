/**
 * GET /api/draw/status — public iPhone lucky draw status (2026-12-04,
 * item I; eligibility changed 2026-12-12). No auth required for the
 * entered count (it is public promo data). With an optional Bearer ID
 * token, the response also says whether THAT user is entered and their
 * progress toward the two thresholds. Every eligible customer is
 * entered (New Year Offer: $100+ total invested OR 5+ active referrals) — no cap.
 */
import { NextResponse, type NextRequest } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { drawProgressFor, getDrawStatus, type DrawProgress } from "@/lib/draw"
import { IPHONE_DRAW } from "@/lib/gifts"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  try {
    const draw = await getDrawStatus()

    let entered = false
    let progress: DrawProgress | null = null
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (token) {
      try {
        const { auth } = ensureAdminInitialized()
        const decoded = await auth.verifyIdToken(token)
        progress = drawProgressFor(draw, decoded.uid)
        entered = progress.entered
      } catch {
        // Invalid/expired token — treat as signed out.
      }
    }

    return NextResponse.json({
      prize: IPHONE_DRAW.prize,
      winners: IPHONE_DRAW.winners,
      enteredCount: draw.enteredCount,
      investedRequired: IPHONE_DRAW.investedRequired,
      activeReferralsRequired: IPHONE_DRAW.activeReferralsRequired,
      entered,
      progress,
      drawDate: IPHONE_DRAW.drawDate,
    })
  } catch (error: any) {
    console.error("[DRAW_STATUS]", error?.message || error)
    return NextResponse.json({ error: "Failed to load draw status" }, { status: 500 })
  }
}
