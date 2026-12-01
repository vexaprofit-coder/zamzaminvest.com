/**
 * Cron: daily earnings — GET /api/cron/daily-earnings
 * Vercel Cron schedule (vercel.json): "5 0 * * *" (00:05 UTC daily).
 * Auth: Authorization: Bearer <CRON_SECRET>.
 *
 * What it does (lib/server-investments.ts processDailyInvestmentProfits):
 *   Pooled plan only: daily credit = the STORED dailyProfit on each
 *   investment doc (amount × tier rate / 60, unrounded; tiers 15–30%
 *   expected/target total over 60 days by tier). The 60th (final) credit
 *   is topped up to exactly totalProfit − profitEarnedSoFar so the sum of
 *   all daily credits is exactly the tier %. On day 60 the final credit
 *   runs FIRST, then the capital is returned to the wallet. Never a
 *   guarantee — the tier % is an expected/target return (see
 *   ZAMZAM_RISK_WARNING).
 */
import { type NextRequest, NextResponse } from "next/server"
import { processDailyInvestmentProfits } from "@/lib/server-investments"

export async function GET(request: NextRequest) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured — see FIREBASE-SETUP.md / .env.example" },
      { status: 500 },
    )
  }
  const authHeader = request.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const result = await processDailyInvestmentProfits()
    return NextResponse.json({
      success: true,
      credited: result.credited,
      completed: result.completed,
      principalReturned: result.principalReturned,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to credit daily earnings",
      },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  return GET(request)
}
