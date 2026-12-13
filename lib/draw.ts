/**
 * Zamzam Invest — iPhone lucky draw entry computation (2026-12-04, item I;
 * eligibility changed 2026-12-12 and 2026-12-13 by owner decision).
 * Server-side only
 * (Admin SDK). Used by GET /api/draw/status and GET /api/user/performance.
 *
 * Entry rule: EVERY eligible customer is entered automatically — there is
 * no cap and no first-come ordering, so no entry date is computed.
 * Eligible = either of:
 *   - total invested >= $100 (New Year Offer threshold, down from
 *     $500 on 2026-12-13; a single 100 USDT plan qualifies), summed
 *     over investments with status
 *     "active" or "completed" (same basis as the investor levels), OR
 *   - >= 5 active referrals, where an active referral is a referred user
 *     with an activated investment (status active/completed) — the same
 *     definition as the gift ladder (lib/server-active-referrals.ts).
 * Thresholds read from IPHONE_DRAW in lib/gifts.ts (single source).
 * This replaced the old capped Level 3 ($10,000+) rule; anyone who
 * qualified under earlier rules still qualifies via the $100 path.
 *
 * Method / query cost: two collection reads, same scale as the previous
 * implementation (which read all active/completed investments plus all
 * users): (1) investments where status in [active, completed], selecting
 * only userId + amount; (2) referrals, selecting only referrerId +
 * referredUserId. Everything else is in-memory aggregation, so the
 * signed-in user's progress comes from the same pass — no extra queries.
 *
 * Counting details: active referrals are counted as DISTINCT referred
 * users (duplicate referral docs for the same person count once, and a
 * self-referral never counts). The gift-ladder helper counts referral
 * docs, so in the presence of duplicate docs the draw progress can read
 * one lower than the gift count; distinct people is the defensible basis
 * for "5 paid referrals".
 */
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { IPHONE_DRAW } from "@/lib/gifts"

export interface DrawProgress {
  /** Total invested over active + completed investments. */
  totalInvested: number
  investedRequired: number
  /** Distinct referred users with an activated investment. */
  activeReferrals: number
  activeReferralsRequired: number
  /** True when either threshold is met — the user is in the draw. */
  entered: boolean
}

export interface DrawStatus {
  /** Total number of eligible (entered) customers. No cap. */
  enteredCount: number
  /** Per-user progress for every user seen in investments/referrals. */
  progressByUser: Map<string, DrawProgress>
}

const emptyProgress = (): DrawProgress => ({
  totalInvested: 0,
  investedRequired: IPHONE_DRAW.investedRequired,
  activeReferrals: 0,
  activeReferralsRequired: IPHONE_DRAW.activeReferralsRequired,
  entered: false,
})

/** Progress for a user with no investments/referrals on record. */
export const drawProgressFor = (draw: DrawStatus, userId: string): DrawProgress =>
  draw.progressByUser.get(userId) ?? emptyProgress()

export const getDrawStatus = async (): Promise<DrawStatus> => {
  const { db } = ensureAdminInitialized()
  const [invSnap, refSnap] = await Promise.all([
    db
      .collection("investments")
      .where("status", "in", ["active", "completed"])
      .select("userId", "amount")
      .get(),
    db.collection("referrals").select("referrerId", "referredUserId").get(),
  ])

  const progressByUser = new Map<string, DrawProgress>()
  const progressFor = (userId: string): DrawProgress => {
    let progress = progressByUser.get(userId)
    if (!progress) {
      progress = emptyProgress()
      progressByUser.set(userId, progress)
    }
    return progress
  }

  // Invested path + the set of users who have an activated investment.
  const investedUserIds = new Set<string>()
  invSnap.docs.forEach((docSnap) => {
    const data = docSnap.data() || {}
    const userId = String(data.userId || "")
    if (!userId) return
    const amount = Number(data.amount || 0)
    if (!Number.isFinite(amount) || amount <= 0) return
    investedUserIds.add(userId)
    progressFor(userId).totalInvested += amount
  })

  // 5-active-referrals path: distinct referred users who invested.
  const activeReferredByReferrer = new Map<string, Set<string>>()
  refSnap.docs.forEach((docSnap) => {
    const data = docSnap.data() || {}
    const referrerId = String(data.referrerId || "")
    const referredUserId = String(data.referredUserId || "")
    if (!referrerId || !referredUserId || referrerId === referredUserId) return
    if (!investedUserIds.has(referredUserId)) return
    let referred = activeReferredByReferrer.get(referrerId)
    if (!referred) {
      referred = new Set<string>()
      activeReferredByReferrer.set(referrerId, referred)
    }
    referred.add(referredUserId)
  })
  activeReferredByReferrer.forEach((referred, referrerId) => {
    progressFor(referrerId).activeReferrals = referred.size
  })

  let enteredCount = 0
  progressByUser.forEach((progress) => {
    progress.entered =
      progress.totalInvested >= IPHONE_DRAW.investedRequired ||
      progress.activeReferrals >= IPHONE_DRAW.activeReferralsRequired
    if (progress.entered) enteredCount += 1
  })

  return { enteredCount, progressByUser }
}
