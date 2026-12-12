/**
 * Zamzam Invest — user analytics aggregation (2026-12-12).
 *
 * Pure functions over plain record shapes so the maths can be
 * fixture-tested without Firestore. Used by GET /api/user/analytics.
 * Real records only — nothing here invents numbers.
 *
 * Schema notes (verified against the writing code):
 * - deposits: { amount, status: pending|approved|rejected|completed }
 * - withdrawals: { amount (debited, incl. $1 fee), finalAmount (received),
 *   status: pending|processing|completed|rejected }
 * - investments: { amount, status: active|completed|released|...,
 *   tierName, dailyProfit, totalProfit, profitEarned, daysCredited,
 *   durationDays, startDate, principalReturnAt|lockUntil, createdAt }
 *   "released" = plan finished and capital returned to the main wallet.
 * - transactions: { type: deposit|investment|daily_profit|referral_bonus|
 *   principal_return|withdrawal|refund, amount, status, createdAt }
 * - referralBonuses: { bonusAmount, level }
 * - userStats: { balance, earning_wallet, locked_wallet, totalEarned }
 */

export type RecordLike = Record<string, unknown>

export interface ActiveInvestmentSummary {
  amount: number
  tierName: string
  dailyProfit: number
  totalProfit: number
  earnedSoFar: number
  day: number
  durationDays: number
  capitalBackAt: string | null
  startedAt: string | null
}

export interface EarningsPoint {
  /** ISO date (yyyy-mm-dd, UTC) */
  date: string
  /** Profit + referral bonus credited that day. */
  daily: number
  /** Running total up to and including that day. */
  cumulative: number
}

export interface UserAnalytics {
  totalDeposited: number
  /** Active + completed only (same basis as investor levels / draw). */
  totalInvestedActiveCompleted: number
  /** All time, including released (finished, capital returned) plans. */
  totalInvestedAllTime: number
  /** Daily profit actually credited, from the transactions ledger. */
  totalProfitCredited: number
  referralEarnings: number
  /** Amount debited for completed withdrawals (includes the $1 fee). */
  totalWithdrawn: number
  /** Amount actually received for completed withdrawals. */
  totalWithdrawnReceived: number
  balances: { wallet: number; earning: number; locked: number; total: number }
  /** balances.total + totalWithdrawn - totalDeposited */
  netPosition: number
  counts: {
    depositsApproved: number
    depositsPending: number
    withdrawalsCompleted: number
    withdrawalsPending: number
    investmentsTotal: number
    investmentsActive: number
  }
  activeInvestments: ActiveInvestmentSummary[]
  earningsSeries: EarningsPoint[]
}

const num = (value: unknown): number => {
  const n = typeof value === "string" ? Number(value) : (value as number)
  return typeof n === "number" && Number.isFinite(n) ? n : 0
}

const statusOf = (rec: RecordLike): string => String(rec.status ?? "").toLowerCase()

export function toDate(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === "object") {
    const v = value as { toDate?: unknown; seconds?: unknown; _seconds?: unknown }
    if (typeof v.toDate === "function") {
      const d = (v.toDate as () => Date)()
      return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null
    }
    const seconds = typeof v.seconds === "number" ? v.seconds : typeof v._seconds === "number" ? v._seconds : null
    if (seconds !== null) return new Date(seconds * 1000)
    return null
  }
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

const DAY_MS = 24 * 60 * 60 * 1000

export function aggregateUserAnalytics(input: {
  stats: RecordLike
  deposits: RecordLike[]
  withdrawals: RecordLike[]
  investments: RecordLike[]
  transactions: RecordLike[]
  referralBonuses: RecordLike[]
  now?: Date
}): UserAnalytics {
  const now = input.now ?? new Date()

  const approvedDeposits = input.deposits.filter((d) => ["approved", "completed"].includes(statusOf(d)))
  const totalDeposited = approvedDeposits.reduce((s, d) => s + num(d.amount), 0)

  const completedWithdrawals = input.withdrawals.filter((w) => statusOf(w) === "completed")
  const totalWithdrawn = completedWithdrawals.reduce((s, w) => s + num(w.amount), 0)
  const totalWithdrawnReceived = completedWithdrawals.reduce(
    (s, w) => s + (w.finalAmount !== undefined && w.finalAmount !== null ? num(w.finalAmount) : num(w.amount)),
    0,
  )

  let totalInvestedActiveCompleted = 0
  let totalInvestedAllTime = 0
  const activeInvestments: ActiveInvestmentSummary[] = []
  for (const inv of input.investments) {
    const status = statusOf(inv) || "active"
    const amount = num(inv.amount)
    if (status === "active" || status === "completed") totalInvestedActiveCompleted += amount
    if (status === "active" || status === "completed" || status === "released") totalInvestedAllTime += amount
    if (status !== "active") continue
    const durationDays = Math.max(1, Math.round(num(inv.durationDays)) || 60)
    const started = toDate(inv.startDate) ?? toDate(inv.createdAt)
    const elapsed = started ? Math.floor((now.getTime() - started.getTime()) / DAY_MS) + 1 : 1
    const capitalBack = toDate(inv.principalReturnAt) ?? toDate(inv.lockUntil)
    activeInvestments.push({
      amount,
      tierName: String(inv.tierName ?? ""),
      dailyProfit: num(inv.dailyProfit),
      totalProfit: num(inv.totalProfit),
      earnedSoFar: num(inv.profitEarned),
      day: Math.min(durationDays, Math.max(1, elapsed)),
      durationDays,
      capitalBackAt: capitalBack ? capitalBack.toISOString() : null,
      startedAt: started ? started.toISOString() : null,
    })
  }
  activeInvestments.sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? ""))

  // Credited earnings from the ledger. Referral bonuses are counted from
  // referralBonuses below, so referral_bonus transactions are excluded
  // here to avoid double counting; they are added back into the series
  // via the bonus docs' own dates when available.
  let totalProfitCredited = 0
  const byDay = new Map<string, number>()
  const addToDay = (date: Date | null, amount: number) => {
    if (!date || amount === 0) return
    const key = date.toISOString().slice(0, 10)
    byDay.set(key, (byDay.get(key) ?? 0) + amount)
  }
  for (const tx of input.transactions) {
    if (statusOf(tx) !== "completed") continue
    if (String(tx.type ?? "") !== "daily_profit") continue
    const amount = num(tx.amount)
    totalProfitCredited += amount
    addToDay(toDate(tx.createdAt) ?? toDate(tx.date), amount)
  }

  let referralEarnings = 0
  for (const bonus of input.referralBonuses) {
    const amount = num(bonus.bonusAmount)
    referralEarnings += amount
    addToDay(toDate(bonus.createdAt) ?? toDate(bonus.date), amount)
  }

  const earningsSeries: EarningsPoint[] = []
  let cumulative = 0
  for (const date of [...byDay.keys()].sort()) {
    const daily = byDay.get(date) ?? 0
    cumulative += daily
    earningsSeries.push({ date, daily, cumulative })
  }

  const wallet = num(input.stats.balance)
  const earning = num(input.stats.earning_wallet)
  const locked = num(input.stats.locked_wallet)
  const balancesTotal = wallet + earning + locked

  return {
    totalDeposited,
    totalInvestedActiveCompleted,
    totalInvestedAllTime,
    totalProfitCredited,
    referralEarnings,
    totalWithdrawn,
    totalWithdrawnReceived,
    balances: { wallet, earning, locked, total: balancesTotal },
    netPosition: balancesTotal + totalWithdrawn - totalDeposited,
    counts: {
      depositsApproved: approvedDeposits.length,
      depositsPending: input.deposits.filter((d) => statusOf(d) === "pending").length,
      withdrawalsCompleted: completedWithdrawals.length,
      withdrawalsPending: input.withdrawals.filter((w) => ["pending", "processing"].includes(statusOf(w))).length,
      investmentsTotal: input.investments.filter((i) =>
        ["active", "completed", "released"].includes(statusOf(i) || "active"),
      ).length,
      investmentsActive: activeInvestments.length,
    },
    activeInvestments,
    earningsSeries,
  }
}
