/**
 * Cron: process salaries — DISABLED.
 * Monthly referral salaries are NOT configured (rates not confirmed by
 * Gamca/Zamzam — see lib/referral-salary-service.ts). This route returns
 * 503 and pays nothing. The vercel.json cron entry for this path has been
 * removed. Re-enable only after confirmed salary rates: restore the cron
 * entry and remove the early return in lib/referral-salary-service.ts
 * processDueSalaryPayments.
 */
import { type NextRequest, NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return NextResponse.json(
    {
      success: false,
      processedCount: 0,
      totalPaid: 0,
      message: "Referral salaries are not configured yet — no salary payments processed.",
    },
    { status: 503 },
  )
}
