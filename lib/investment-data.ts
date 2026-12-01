/**
 * Zamzam Invest — backwards-compatibility stub for the old Zamzam Invest model.
 *
 * The old model is DELETED: 5 markets (Oil/Gold/Crypto/Stock/Forex),
 * $50 minimum, durations 3/5/10/15/30 days, fixed tiers $0.50–$25/day.
 * Do NOT reintroduce it. The live model is the single pooled plan in
 * lib/zamzam-investment-data.ts (ZAMZAM_POOLED_PLAN):
 *   100–1,000,000 USDT, fixed 60 days, 20% expected/target total return,
 *   daily profit = amount / 300 (0.3333%/day, unrounded in storage),
 *   capital locked 60 days, capital back day 60.
 *
 * This file exists ONLY so old imports in frontend/admin files do not break
 * the build while those files are migrated by their owners. Every export
 * below maps to the pooled model; legacy names that have no pooled meaning
 * (profit tiers) return safe empty values. New code must import from
 * "@/lib/zamzam-investment-data" directly.
 *
 * Files still importing this stub (frontend/admin owned — NOT fixed here):
 *   app/page.tsx, app/invest/page.tsx, app/market-guides/page.tsx,
 *   app/admin/products/page.tsx
 */

import {
  ZAMZAM_POOLED_PLAN,
  ZAMZAM_INVESTMENT_PRODUCTS,
  ZAMZAM_MIN_INVEST,
  ZAMZAM_MAX_INVEST,
  ZAMZAM_DURATION_DAYS,
  ZAMZAM_DAILY_PROFIT_RATE,
  ZAMZAM_TOTAL_PROFIT_RATE,
  calculateZamzamProfit,
  validateZamzamAmount,
  normalizeZamzamProduct,
  type ZamzamInvestmentProduct,
} from "@/lib/zamzam-investment-data"

export {
  ZAMZAM_POOLED_PLAN,
  ZAMZAM_INVESTMENT_PRODUCTS,
  calculateZamzamProfit,
  validateZamzamAmount,
}

/** Pooled-plan product type. Legacy optional fields exist only so old call
 *  sites still type-check; they are always derived from the pooled plan. */
export type ProfitTier = {
  minAmount: number
  maxAmount?: number | null
  dailyProfit: number
}

export type InvestmentProduct = ZamzamInvestmentProduct & {
  minDays?: number
  maxDays?: number
  allowedDurations?: number[]
  profitTiers?: ProfitTier[]
  principalReturnMinDays?: number
  principalReturnMaxDays?: number
}

/** The only investable product id. Old market ids no longer exist. */
export const CORE_INVESTMENT_PRODUCT_IDS = ["zamzam-pooled"] as const

/**
 * No tiers in the pooled model — profit is a rate, not a tier table.
 * Kept as an empty array so old `.map()` / JSON.stringify call sites render
 * nothing instead of crashing. Do NOT repopulate.
 */
export const DEFAULT_PROFIT_TIERS: ProfitTier[] = []

/** Fixed 60-day duration — the only allowed duration. */
export const DEFAULT_DURATIONS = [ZAMZAM_DURATION_DAYS]

export const DEFAULT_PRINCIPAL_RETURN_RANGE = {
  minDays: ZAMZAM_DURATION_DAYS,
  maxDays: ZAMZAM_DURATION_DAYS,
}

/**
 * Allocation businesses + citizenship service, for read-only display.
 * These are NOT separate investable products — the only investable product
 * is the pooled plan (ZAMZAM_POOLED_PLAN). Kept under the old name so
 * `DEFAULT_INVESTMENT_PRODUCTS.map(...)` call sites keep working.
 */
export const DEFAULT_INVESTMENT_PRODUCTS: InvestmentProduct[] =
  ZAMZAM_INVESTMENT_PRODUCTS.map((p) => ({
    ...p,
    minDays: p.durationDays,
    maxDays: p.durationDays,
    allowedDurations: p.durationDays > 0 ? [p.durationDays] : [],
    profitTiers: [],
    principalReturnMinDays: p.principalReturnDays,
    principalReturnMaxDays: p.principalReturnDays,
  }))

/** Deprecated: tiers no longer exist. Always returns null. */
export const getTierForAmount = (_tiers: ProfitTier[], _amount: number): ProfitTier | null => null

/**
 * Backwards-compatible daily-profit helper.
 * Old signature: calculateDailyProfit(product, amount).
 * Pooled maths: daily = amount × 20% / 60 = amount / 300 (unrounded).
 * The product argument is ignored — every product uses the same pooled rate.
 */
export const calculateDailyProfit = (_product: InvestmentProduct, amount: number): number =>
  calculateZamzamProfit(amount).dailyProfit

/** Normalise a Firestore doc (or legacy id) to a Zamzam product. */
export const normalizeProduct = (
  product: Partial<ZamzamInvestmentProduct> & { id?: string },
): InvestmentProduct => {
  const base = normalizeZamzamProduct(product)
  return {
    ...base,
    minDays: base.durationDays,
    maxDays: base.durationDays,
    allowedDurations: base.durationDays > 0 ? [base.durationDays] : [],
    profitTiers: [],
    principalReturnMinDays: base.principalReturnDays,
    principalReturnMaxDays: base.principalReturnDays,
  }
}

export { ZAMZAM_MIN_INVEST, ZAMZAM_MAX_INVEST, ZAMZAM_DURATION_DAYS, ZAMZAM_DAILY_PROFIT_RATE, ZAMZAM_TOTAL_PROFIT_RATE }
