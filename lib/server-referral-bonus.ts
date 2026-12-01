/**
 * Zamzam Invest — referral bonus engine (profit-based, locked 2026-12-01).
 *
 * RATES (Gamca approved): the bonus is a % of the referred user's PROFIT,
 * never of capital — Level 1 = 5%, Level 2 = 2%, Level 3 = 1%. It is
 * credited DAILY, alongside the referred user's daily profit credit, by the
 * daily-earnings cron (lib/server-investments.ts).
 *
 * Example: referred friend invests $1,000 at Growth 20% → $3.33/day profit
 * → L1 referrer earns $0.17/day (5%), $10 total over 60 days; L2 $0.07/day
 * ($4 total); L3 $0.03/day ($2 total).
 *
 * ANTI-ABUSE (enforced here, not just at signup):
 *  - a referrer never earns on their OWN investments (referrer === investor
 *    is skipped);
 *  - bonus is only credited when the investment is ACTIVE (the cron only
 *    calls this for real daily credits on active investments — never on
 *    signup, never on deposits, never on the referrer's own investments);
 *  - a missing referrer doc is skipped, never created;
 *  - the chain comes from the investor's user doc (referrerId /
 *    referrerL2Id / referrerL3Id, written at signup by
 *    lib/server-referrals.ts createReferralRelationship).
 *
 * Money: the bonus is the UNROUNDED share of the day's profit credit
 * (same rule as daily profit — round only for display). It lands in the
 * referrer's earning_wallet + totalEarned + referralEarnings and is
 * withdrawable under the same withdrawal rules. Each credit writes a
 * referralBonuses doc and a transaction, updates the referrals doc's
 * bonusAmount, and notifies the referrer (deduped per investment+day+level).
 *
 * The OLD first-deposit bonus (5% of deposit) stays DISABLED — see
 * lib/server-referrals.ts REFERRAL_PAYOUTS_CONFIGURED. The monthly-salary
 * system stays disabled too.
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { createUserNotification } from "@/lib/server-notifications"
import { REFERRAL_PROFIT_BONUS_RATES } from "@/lib/server-referrals"

const fmtUsd = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export type ReferralBonusCreditInput = {
  investorId: string
  investmentId: string
  /** The referred user's daily profit credit for this day (unrounded). */
  dailyCredit: number
  /** UTC date key, e.g. "2026-12-01". */
  profitDate: string
}

export const creditReferralBonusesForDailyProfit = async (
  db: Firestore,
  input: ReferralBonusCreditInput,
): Promise<{ credited: number; levels: number[] }> => {
  const { investorId, investmentId, dailyCredit, profitDate } = input
  if (!investorId || !investmentId || !(dailyCredit > 0)) {
    return { credited: 0, levels: [] }
  }

  const investorSnap = await db.collection("users").doc(investorId).get()
  if (!investorSnap.exists) return { credited: 0, levels: [] }
  const investorData = investorSnap.data() || {}
  const chain = [
    String(investorData.referrerId || ""),
    String(investorData.referrerL2Id || ""),
    String(investorData.referrerL3Id || ""),
  ]
    .map((id) => id.trim())
    .filter(Boolean)

  let credited = 0
  const levels: number[] = []

  for (let i = 0; i < chain.length && i < 3; i++) {
    const level = i + 1
    const referrerId = chain[i]
    const rate = REFERRAL_PROFIT_BONUS_RATES[level] || 0
    // Anti-abuse: never pay a referrer for their own investment.
    if (!referrerId || referrerId === investorId || rate <= 0) continue
    const bonus = dailyCredit * rate
    if (!(bonus > 0)) continue

    const referrerSnap = await db.collection("users").doc(referrerId).get()
    if (!referrerSnap.exists) continue
    const referrerData = referrerSnap.data() || {}

    const bonusRef = db.collection("referralBonuses").doc()
    const transactionRef = db.collection("transactions").doc()
    const statsRef = db.collection("userStats").doc(referrerId)
    const referralQuery = await db
      .collection("referrals")
      .where("referrerId", "==", referrerId)
      .where("referredUserId", "==", investorId)
      .where("level", "==", level)
      .limit(1)
      .get()

    await db.runTransaction(async (tx) => {
      tx.set(
        statsRef,
        {
          userId: referrerId,
          earning_wallet: FieldValue.increment(bonus),
          totalEarned: FieldValue.increment(bonus),
          referralEarnings: FieldValue.increment(bonus),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      )

      tx.set(bonusRef, {
        referrerId,
        referredUserId: investorId,
        investmentId,
        level,
        rate,
        dailyProfit: dailyCredit,
        bonusAmount: bonus,
        status: "completed",
        trigger: "daily_profit",
        profitDate,
        createdAt: FieldValue.serverTimestamp(),
        processedAt: FieldValue.serverTimestamp(),
      })

      tx.set(transactionRef, {
        userId: referrerId,
        type: "referral_bonus",
        amount: bonus,
        status: "completed",
        method: "referral",
        details: {
          referredUserId: investorId,
          investmentId,
          level,
          rate,
          dailyProfit: dailyCredit,
          profitDate,
          bonusType: "daily_profit_percentage",
        },
        date: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      })

      if (!referralQuery.empty) {
        tx.update(referralQuery.docs[0].ref, {
          bonusPaid: true,
          bonusAmount: FieldValue.increment(bonus),
          updatedAt: FieldValue.serverTimestamp(),
        })
      }
    })

    await createUserNotification({
      db,
      userId: referrerId,
      title: "Referral bonus earned",
      message: `You earned ${fmtUsd(bonus)} referral bonus (level ${level}, ${Math.round(rate * 100)}% of your referral's daily profit).`,
      type: "success",
      priority: "low",
      metadata: {
        event: "referral_bonus_earned",
        referredUserId: investorId,
        investmentId,
        level,
        rate,
        bonusAmount: bonus,
        profitDate,
      },
      dedupeKey: `referral-bonus:${investmentId}:${profitDate}:L${level}`,
    }).catch(() => undefined)

    credited += bonus
    levels.push(level)
    void referrerData
  }

  return { credited, levels }
}
