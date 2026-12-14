/**
 * POST /api/investments/create — activate a pooled investment.
 * Pooled model: ONE plan ("zamzam-pooled"), 100–1,000,000 USDT, fixed 60
 * days, expected/target 60–120% total by tier, daily credit = amount × tier rate / 60 (unrounded).
 * The client may send any productId (including a legacy market id) and any
 * durationDays — both are ignored/pinned by lib/server-investments.ts.
 * Auth: Firebase ID token (Bearer). Deducts from the user's wallet balance.
 */
import { NextResponse, type NextRequest } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createInvestmentForUser } from "@/lib/server-investments"
import { createUserNotification } from "@/lib/server-notifications"
import { notifyUplineOfInvestmentActivation } from "@/lib/server-referrals"
import { investmentActivatedEmail, tierUpgradeEmail } from "@/lib/email-templates"
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"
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

    // Referrer/upline notification (2026-12-14): every upline level is
    // told earnings start now, in-app + email, idempotent per investment.
    try {
      const investorSnap = await db.collection("users").doc(decoded.uid).get()
      const investorData = (investorSnap.data() || {}) as Record<string, any>
      await notifyUplineOfInvestmentActivation({
        db,
        investorId: decoded.uid,
        investorName: displayNameOf(investorData),
        amount,
        dailyProfit: result.dailyProfit,
        investmentId: result.id,
      })
    } catch (error) {
      console.warn("[referral-activation] failed (non-fatal):", error)
    }

    // (f) Investment-activated email + (g) tier-upgrade email (best-effort).
    try {
      const userSnap = await db.collection("users").doc(decoded.uid).get()
      const userData = userSnap.data() || {}
      const email = String(userData.email || decoded.email || "")
      if (email) {
        const name = displayNameOf(userData)
        const lang = langOf(userData)
        await sendZamzamEmail({
          to: email,
          email: investmentActivatedEmail({
            name,
            amount,
            tierName: result.tierName,
            rate: Math.round(result.totalProfitRate * 100),
            dailyProfit: result.dailyProfit,
            totalProfit: result.totalProfit,
            unlockDate: result.lockUntil,
            lang,
          }),
          templateId: "investment_activated",
        })
        const othersSnap = await db
          .collection("investments")
          .where("userId", "==", decoded.uid)
          .where("status", "==", "active")
          .get()
        const prevBest = othersSnap.docs
          .filter((d) => d.id !== result.id)
          .reduce((m, d) => Math.max(m, Number((d.data() as any).totalProfitRate || 0)), 0)
        if (prevBest > 0 && result.totalProfitRate > prevBest) {
          await sendZamzamEmail({
            to: email,
            email: tierUpgradeEmail({
              name,
              newTier: result.tierName,
              rate: Math.round(result.totalProfitRate * 100),
              amount,
              dailyProfit: result.dailyProfit,
            }),
            templateId: "tier_upgrade",
          })
        }
      }
    } catch (error) {
      console.warn("[investment-activated email] failed (non-fatal):", error)
    }

    return NextResponse.json({ success: true, investment: result })
  } catch (error: any) {
    console.error("[INVESTMENT_CREATE_POST]", error)
    return NextResponse.json({ error: error?.message || "Failed to create investment" }, { status: 500 })
  }
}
