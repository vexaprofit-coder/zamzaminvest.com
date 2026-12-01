/**
 * Cron: weekly profit summary — GET /api/cron/weekly-summary
 * Vercel Cron schedule (vercel.json): "0 6 * * 1" (06:00 UTC, Mondays).
 * Auth: Authorization: Bearer <CRON_SECRET>.
 *
 * (l) Referral-earnings digest — batched weekly, never per-transaction.
 * (m) Weekly profit summary — invested, earned this week, total earned,
 *     days left, next-tier gap.
 *
 * One mail per user with an active investment: the weekly summary, plus
 * the referral digest in the same run when the user earned referral
 * bonuses in the last 7 days. Best-effort per user — one failed send
 * never blocks the others. No mail is sent to users with no active
 * investment.
 */
import { type NextRequest, NextResponse } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { referralEarningsEmail, weeklySummaryEmail } from "@/lib/email-templates"
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"
import { ZAMZAM_TIERS, getZamzamTier } from "@/lib/zamzam-investment-data"

export const runtime = "nodejs"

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

  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const toMs = (v: any): number => {
    if (!v) return 0
    if (typeof v.toMillis === "function") return v.toMillis()
    const t = new Date(v).getTime()
    return Number.isFinite(t) ? t : 0
  }

  try {
    const { db } = ensureAdminInitialized()
    const activeSnap = await db.collection("investments").where("status", "==", "active").get()

    const byUser = new Map<string, { invested: number; earned: number; daysLeft: number; largest: number }>()
    for (const docSnap of activeSnap.docs) {
      const d = docSnap.data() as any
      const userId = String(d.userId || "")
      if (!userId) continue
      const amount = Number(d.amount || 0)
      const earned = Number(d.profitEarnedSoFar || 0)
      const daysLeft = Math.max(0, 60 - Number(d.daysCredited || 0))
      const prev = byUser.get(userId)
      byUser.set(userId, {
        invested: (prev?.invested || 0) + amount,
        earned: (prev?.earned || 0) + earned,
        daysLeft: prev ? Math.min(prev.daysLeft, daysLeft) : daysLeft,
        largest: Math.max(prev?.largest || 0, amount),
      })
    }

    let sent = 0
    let referralDigests = 0
    let failed = 0
    for (const [userId, agg] of byUser) {
      try {
        const userSnap = await db.collection("users").doc(userId).get()
        const userData = userSnap.data() || {}
        const email = String(userData.email || "")
        if (!email) continue
        const name = displayNameOf(userData)
        const lang = langOf(userData)

        // Earned this week: daily_profit transactions in the last 7 days.
        let earnedThisWeek = 0
        try {
          const txSnap = await db
            .collection("transactions")
            .where("userId", "==", userId)
            .where("type", "==", "daily_profit")
            .get()
          for (const tx of txSnap.docs) {
            const td = tx.data() as any
            if (toMs(td.createdAt || td.date) >= weekAgo) earnedThisWeek += Number(td.amount || 0)
          }
        } catch {
          // weekly figure falls back to 0 — the summary still sends
        }

        const tier = getZamzamTier(agg.largest)
        const tierIndex = ZAMZAM_TIERS.findIndex((t) => t.id === tier.id)
        const nextTier = tierIndex >= 0 && tierIndex < ZAMZAM_TIERS.length - 1 ? ZAMZAM_TIERS[tierIndex + 1] : undefined
        const gap = nextTier ? nextTier.minAmount - agg.largest : 0
        const nextTierName = nextTier ? nextTier.name : undefined

        await sendZamzamEmail({
          to: email,
          email: weeklySummaryEmail({
            name,
            invested: agg.invested,
            earnedWeek: earnedThisWeek,
            totalEarned: agg.earned,
            daysLeft: agg.daysLeft,
            nextTierGap: gap > 0 ? gap : undefined,
            nextTierName,
            lang,
          }),
          templateId: "weekly_profit_summary",
        })
        sent += 1

        // (l) Referral digest — only when there were bonuses this week.
        try {
          const bonusSnap = await db.collection("referralBonuses").where("referrerId", "==", userId).get()
          let weekReferral = 0
          let weekL1 = 0
          let weekL2 = 0
          let weekL3 = 0
          for (const b of bonusSnap.docs) {
            const bd = b.data() as any
            const amt = Number(bd.bonusAmount || 0)
            if (toMs(bd.createdAt || bd.date) >= weekAgo) {
              weekReferral += amt
              if (Number(bd.level) === 1) weekL1 += amt
              else if (Number(bd.level) === 2) weekL2 += amt
              else if (Number(bd.level) === 3) weekL3 += amt
            }
          }
          if (weekReferral > 0) {
            await sendZamzamEmail({
              to: email,
              email: referralEarningsEmail({ name, weekTotal: weekReferral, level1: weekL1, level2: weekL2, level3: weekL3 }),
              templateId: "referral_earnings",
            })
            referralDigests += 1
          }
        } catch {
          // referral digest is optional — never blocks the summary
        }
      } catch (error) {
        failed += 1
        console.warn(`[weekly-summary] failed for ${userId}:`, error)
      }
    }

    return NextResponse.json({ success: true, sent, referralDigests, failed, timestamp: new Date().toISOString() })
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to send weekly summaries" },
      { status: 500 },
    )
  }
}
