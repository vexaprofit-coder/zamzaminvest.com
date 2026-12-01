/**
 * POST /api/investments/create — activate a pooled investment.
 * Pooled model: ONE plan ("zamzam-pooled"), 100–1,000,000 USDT, fixed 60
 * days, expected/target 20% total, daily credit = amount / 300 (unrounded).
 * The client may send any productId (including a legacy market id) and any
 * durationDays — both are ignored/pinned by lib/server-investments.ts.
 * Auth: Firebase ID token (Bearer). Deducts from the user's wallet balance.
 */
import { NextResponse, type NextRequest } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createInvestmentForUser } from "@/lib/server-investments"
import { createUserNotification } from "@/lib/server-notifications"
import { ZAMZAM_POOLED_PLAN, ZAMZAM_DURATION_DAYS } from "@/lib/zamzam-investment-data"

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

    if (!decoded.uid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    // productId/durationDays are accepted for backwards compatibility only.
    // Any productId resolves to the pooled plan; duration is always 60 days.
    const productId = (body?.productId as string) || ZAMZAM_POOLED_PLAN.id
    const amount = Number(body?.amount || 0)
    const durationDays = ZAMZAM_DURATION_DAYS

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "amount must be greater than 0" }, { status: 400 })
    }

    const result = await createInvestmentForUser(decoded.uid, productId, amount, durationDays)
    await createUserNotification({
      db,
      userId: decoded.uid,
      title: "Investment Activated",
      message: `Your ${result.productName} investment for $${amount.toFixed(2)} is now active for ${durationDays} days. Expected daily profit $${result.dailyProfit.toFixed(2)} (target, not guaranteed).`,
      type: "success",
      priority: "normal",
      metadata: {
        event: "investment_activated",
        investmentId: result.id,
        productId: result.productId,
        amount,
        durationDays,
        dailyProfit: result.dailyProfit,
        dailyProfitRate: result.dailyProfitRate,
        totalProfitRate: result.totalProfitRate,
      },
      dedupeKey: `investment-activated:${result.id}`,
    })

    return NextResponse.json({ success: true, investment: result })
  } catch (error: any) {
    console.error("[INVESTMENT_CREATE_POST]", error)
    return NextResponse.json({ error: error?.message || "Failed to create investment" }, { status: 500 })
  }
}
