/**
 * Zamzam Invest — POOLED investment plan (Option B, updated 2026-12-01 14:24).
 * REPLACES the old Zamzam Invest model in lib/investment-data.ts.
 * MODEL CHANGE 2026-12-01: pooled / overall invest — investor invests ONCE
 * in Zamzam Invest overall. The company allocates the money across its
 * businesses (below) and pays the return. Investor does NOT pick a
 * project to invest in. The 5 items below are ALLOCATION businesses,
 * not separate investable products. Citizenship stays a service.
 *
 * OLD MODEL — DELETE, DO NOT REUSE:
 *   5 markets (Oil, Gold, Crypto, Stock, Forex), $50 min, durations
 *   3/5/10/15/30 days, fixed tiers $0.50–$25/day.
 *   That file is kept in the pack only as a reference for what to remove;
 *   the live code must import from THIS file instead.
 *
 * NEW MODEL — POOLED, LOCKED by Gamca 2026-12-01, updated 14:24:
 *   ONE pooled plan. Investor invests once in Zamzam Invest overall.
 *   Company allocates across Property, Mobile & Electronics Trading,
 *   Trading Fund and Perfumes (Citizenship is a separate service).
 *   Min 100 USDT, max 1,000,000 USDT.
 *   TIERED PROFIT (approved 2026-12-01 22:14, Zamzam bhai's ask — bigger
 *   capital = bigger target return). All tiers: 60 days, capital locked
 *   60 days, daily profit credited daily.
 *   RATES CHANGED 2026-12-04 (Gamca — BIG INCREASE, old 15–30% over 60d
 *   superseded). Rates are now PER MONTH; total over 60 days = monthly × 2.
 *     Starter  100–999 USDT       → 30%/month, 60% total, 1.00%/day
 *     Growth   1,000–9,999 USDT   → 40%/month, 80% total, 1.3333%/day
 *     Premium  10,000–99,999 USDT → 50%/month, 100% total, 1.6667%/day
 *     Elite    100,000–1M USDT    → 60%/month, 120% total, 2.00%/day
 *   Daily profit = amount × tierRate / 60 = amount × monthlyRate / 30. The
 *   tier is fixed by the amount AT INVESTMENT TIME and stored on the
 *   investment doc, so a later tier change never alters an existing
 *   investment — existing investments keep their OLD stored rate.
 *   Capital locked 60 days, daily profit credited daily, capital back day 60.
 *   Currency: USDT (TRC20).
 *
 * RISK LANGUAGE (locked): tier %s are EXPECTED / TARGET returns, never a
 * guarantee. Never write "guaranteed profit" or "99% guaranteed" anywhere.
 * Capital is at risk. See ZAMZAM_RISK_WARNING in lib/zamzam-config.ts.
 */

import { ZAMZAM_PROGRAMME, ZAMZAM_REFERENCE_SITES } from "@/lib/zamzam-config"

export const ZAMZAM_MIN_INVEST = ZAMZAM_PROGRAMME.minInvestUsdt // 100 USDT
export const ZAMZAM_MAX_INVEST = ZAMZAM_PROGRAMME.maxInvestUsdt // 1,000,000 USDT
export const ZAMZAM_DURATION_DAYS = ZAMZAM_PROGRAMME.durationDays // 60
/** Growth-tier rates, kept as the plan-level reference (see ZAMZAM_TIERS). */
export const ZAMZAM_TOTAL_PROFIT_RATE = ZAMZAM_PROGRAMME.totalProfitRate // 0.20
export const ZAMZAM_DAILY_PROFIT_RATE = ZAMZAM_PROGRAMME.dailyProfitRate // 0.003333…

export type ZamzamTierId = "starter" | "growth" | "premium" | "elite"

export type ZamzamTier = {
  id: ZamzamTierId
  name: string
  minAmount: number // USDT, inclusive
  maxAmount: number // USDT, inclusive
  totalProfitRate: number // total target over 60 days, e.g. 0.15
  dailyProfitRate: number // totalProfitRate / 60, e.g. 0.0025
  popular?: boolean
}

/**
 * TIERED PROFIT — locked 2026-12-01 22:14 (Zamzam bhai's ask, Gamca approved).
 * Bigger capital = bigger target return. All tiers: fixed 60 days, capital
 * locked 60 days, daily profit credited daily. The tier is decided ONLY by
 * the invested amount, at investment time, and stored on the investment doc.
 */
export const ZAMZAM_TIERS: ZamzamTier[] = [
  { id: "starter", name: "Starter", minAmount: 100, maxAmount: 999, totalProfitRate: 0.6, dailyProfitRate: 0.6 / 60 },
  { id: "growth", name: "Growth", minAmount: 1000, maxAmount: 9999, totalProfitRate: 0.8, dailyProfitRate: 0.8 / 60, popular: true },
  { id: "premium", name: "Premium", minAmount: 10000, maxAmount: 99999, totalProfitRate: 1.0, dailyProfitRate: 1.0 / 60 },
  { id: "elite", name: "Elite", minAmount: 100000, maxAmount: 1000000, totalProfitRate: 1.2, dailyProfitRate: 1.2 / 60 },
]

/** Tier for an amount. Amounts below the minimum fall back to Starter. */
export const getZamzamTier = (amount: number): ZamzamTier => {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0
  // Display ranges end in whole USDT; tier boundaries are lower bounds.
  // 9,999.99 is still Growth, and 10,000 starts Premium.
  return [...ZAMZAM_TIERS].reverse().find((t) => safe >= t.minAmount) ?? ZAMZAM_TIERS[0]
}

export const getZamzamTierById = (id: string): ZamzamTier =>
  ZAMZAM_TIERS.find((t) => t.id === id) ?? ZAMZAM_TIERS[0]

/** Single pooled plan — the only investable product. No per-project choice.
 *  dailyProfitRate / totalProfitRate here are the Growth-tier reference;
 *  the actual rate for an investment comes from its tier (getZamzamTier). */
export const ZAMZAM_POOLED_PLAN = {
  id: "zamzam-pooled",
  name: "Zamzam Invest — Pooled Plan",
  nameAr: "خطة زمزم الاستثمارية الموحدة",
  nameUr: "زمزم انویسٹ — مجموعی پلان",
  minAmount: ZAMZAM_MIN_INVEST,
  maxAmount: ZAMZAM_MAX_INVEST,
  durationDays: ZAMZAM_DURATION_DAYS,
  dailyProfitRate: ZAMZAM_DAILY_PROFIT_RATE,
  totalProfitRate: ZAMZAM_TOTAL_PROFIT_RATE,
  principalReturnDays: 60,
  /** Where the company allocates pooled money (not investor choices). */
  allocationBusinesses: ["property", "mobile-electronics", "trading", "perfumes"],
} as const

/**
 * How It Works — the pooled journey. Single source of truth for the
 * frontend "How It Works" section (EN/AR/UR copy lives in the frontend).
 * No per-project picker, no duration picker: one investment, fixed 60 days.
 */
export const ZAMZAM_HOW_IT_WORKS = [
  {
    step: 1,
    title: "Invest once",
    detail: "Invest once in Zamzam Invest overall — 100 to 1,000,000 USDT. You do not pick a project.",
  },
  {
    step: 2,
    title: "Zamzam allocates",
    detail: "The company allocates your money across its Dubai businesses: Property, Mobile & Electronics Trading, Trading Fund and Perfumes.",
  },
  {
    step: 3,
    title: "Daily profit credited",
    detail: "Expected / target profit of 60% to 120% over 60 days depending on your tier is credited daily — 1.00% to 2.00% per day. Daily profit is withdrawable; capital stays locked.",
  },
  {
    step: 4,
    title: "Day 30 — halfway",
    detail: "By day 30 about half of the target return has been credited.",
  },
  {
    step: 5,
    title: "Day 60 — capital back",
    detail: "On day 60 your full capital is returned to your wallet, plus the daily profit already credited — a total target return of amount × 1.80.",
  },
] as const

/**
 * Firestore seed document for the `investmentProducts` collection.
 * Seed ONE pooled plan only — never seed per-project products.
 * Used by lib/investment-sync.ts (syncInvestmentProducts).
 */
export const ZAMZAM_POOLED_SEED = {
  id: ZAMZAM_POOLED_PLAN.id,
  name: ZAMZAM_POOLED_PLAN.name,
  nameAr: ZAMZAM_POOLED_PLAN.nameAr,
  nameUr: ZAMZAM_POOLED_PLAN.nameUr,
  description:
    "One pooled investment in Zamzam Invest overall. The company allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes. Expected / target return 60–120% over 60 days depending on the tier, credited daily; capital locked 60 days and returned on day 60. Returns are not guaranteed.",
  category: "pooled",
  investmentModel: "pool" as const,
  minAmount: ZAMZAM_MIN_INVEST,
  maxAmount: ZAMZAM_MAX_INVEST,
  durationDays: ZAMZAM_DURATION_DAYS,
  dailyProfitRate: ZAMZAM_DAILY_PROFIT_RATE,
  totalProfitRate: ZAMZAM_TOTAL_PROFIT_RATE,
  principalReturnDays: 60,
  allocationBusinesses: [...ZAMZAM_POOLED_PLAN.allocationBusinesses],
  isActive: true,
  order: 1,
} as const

export type ZamzamCategoryId =
  | "property"
  | "mobile-electronics"
  | "trading"
  | "perfumes"
  | "citizenship"

export type ZamzamInvestmentModel = "pool" | "service"

/**
 * "pool"    — invest USDT into the project pool, 80% target over 60 days.
 * "service" — a real service / long programme, NOT a 60-day profit pool.
 *             Citizenship is "service": its card must show Consult / Apply
 *             as well as Invest, and its programme prices ($130k / $170k)
 *             are separate from the 100 USDT pool minimum. Do NOT present
 *             citizenship as "invest 100 USDT, get 80% in 60 days" unless
 *             Zamzam confirms that in writing — see ZAMZAM-REBUILD.md.
 */
export type ZamzamInvestmentProduct = {
  id: ZamzamCategoryId
  name: string
  nameAr?: string
  nameUr?: string
  description: string
  category: string
  investmentModel: ZamzamInvestmentModel
  minAmount: number // USDT
  maxAmount: number // USDT
  durationDays: number // fixed 60 for pool products
  dailyProfitRate: number
  totalProfitRate: number
  principalReturnDays: number // 60
  isActive: boolean
  referenceUrl?: string
  highlights: string[]
  /** Programme price shown INSTEAD of the pool maths, for service products. */
  programmePriceNote?: string
  ctaInvest?: string
  ctaConsult?: string
  /** Inline CSS gradient for the business-card icon square (Tailwind cannot
      generate gradient classes stored as strings in lib/).
      Still used by app/market-guides — do NOT delete. */
  iconGradient?: string
  icon?: string
  order?: number
  /** TODO: replace with a real Zamzam photo once supplied. */
  imagePath?: string
  /** Homepage photo-card fields — exact copy + photo from the design
      preview (muse.ai/library/artifacts/zamzam-invest). The homepage
      renders these as photo-banner cards; market-guides still uses
      name/description/highlights above. cardImage undefined = text-only
      card (Trading has no photo in the preview). */
  cardEyebrow?: string
  cardTitle?: string
  cardDescription?: string
  cardLocation?: string
  cardImage?: string
}

// ALLOCATION businesses — where the company puts pooled money.
// Do NOT render these as separate Invest buttons / product pickers.
export const ZAMZAM_INVESTMENT_PRODUCTS: ZamzamInvestmentProduct[] = [
  {
    id: "property",
    name: "Property",
    nameAr: "العقارات",
    nameUr: "پراپرٹی",
    description:
      "Dubai real estate with Zamzam Properties — luxury apartments, villas, townhouses and off-plan projects across Dubai Marina, Downtown Dubai, Business Bay, Palm Jumeirah and JVC.",
    category: "real-estate",
    investmentModel: "pool",
    minAmount: 100,
    maxAmount: 1_000_000,
    durationDays: 60,
    dailyProfitRate: ZAMZAM_DAILY_PROFIT_RATE,
    totalProfitRate: ZAMZAM_TOTAL_PROFIT_RATE,
    principalReturnDays: 60,
    isActive: true,
    referenceUrl: ZAMZAM_REFERENCE_SITES.property,
    highlights: [
      "RERA-registered, per zamzam-properties.com",
      "Developers: Emaar, Damac, Danube, Sobha, Meraas, Binghatti",
      "Areas: Dubai Marina, Downtown, Business Bay, Palm Jumeirah, JVC",
      "Dubai rental yields typically 7–9% a year (published by Zamzam Properties) — that is an annual rental yield, separate from this platform's 60% to 120% / 60-day target (by tier)",
      "Office: Office 212, Building A2, Business Park, Dubai South",
    ],
    iconGradient: "linear-gradient(135deg, #047857, #059669, #14b8a6)",
    icon: "building",
    order: 1,
    imagePath: "/business/property.webp",
    cardEyebrow: "Dubai real estate",
    cardTitle: "Zamzam Property",
    cardDescription:
      "Residential and commercial property across Dubai — Business Bay, JVC, Marina and Downtown. Rental income and resale margins from one of the world's strongest property markets, with 7–9% typical rental yields in prime areas.",
    cardLocation: "Dubai, UAE",
    cardImage: "/business/property.webp",
  },
  {
    id: "mobile-electronics",
    name: "Mobile & Electronics Trading",
    nameAr: "تجارة الهواتف والإلكترونيات",
    nameUr: "موبائل اور الیکٹرانکس ٹریڈنگ",
    description:
      "Bulk mobile and electronics trading with Zamzam Electronics, Dubai — smartphones, laptops, TVs, gaming and home appliances from Samsung, Apple, Sony and LG.",
    category: "electronics-trading",
    investmentModel: "pool",
    minAmount: 100,
    maxAmount: 1_000_000,
    durationDays: 60,
    dailyProfitRate: ZAMZAM_DAILY_PROFIT_RATE,
    totalProfitRate: ZAMZAM_TOTAL_PROFIT_RATE,
    principalReturnDays: 60,
    isActive: true,
    referenceUrl: ZAMZAM_REFERENCE_SITES.electronics,
    highlights: [
      "Brands: Samsung, Apple, Sony, LG, Asus, Dell, HP, Lenovo",
      "Bulk & corporate orders — sales@zamzamelectronics.com (published on their site)",
      "100% authentic, manufacturer warranty, TRA-approved electronics",
      "COD available across all Emirates; EN / العربية; AED / USD / GBP",
    ],
    iconGradient: "linear-gradient(135deg, #0369a1, #2563eb, #6366f1)",
    icon: "smartphone",
    order: 2,
    imagePath: "/business/mobile-electronics.webp",
    cardEyebrow: "Wholesale trade",
    cardTitle: "Mobile & Electronics Trading",
    cardDescription:
      "Bulk buying and selling of smartphones and electronics — Samsung, Apple, Sony and LG — through Zamzam Electronics' UAE distribution network, with cash-on-delivery sales across the Emirates.",
    cardLocation: "UAE · Gulf distribution",
    cardImage: "/business/mobile-electronics.webp",
  },
  {
    id: "trading",
    name: "Trading",
    nameAr: "التداول",
    nameUr: "ٹریڈنگ",
    description:
      "General trading pool managed by the Zamzam team — diversified trading activity across the group's trading lines. Expected target return 60% to 120% over 60 days depending on your tier; returns are not guaranteed.",
    category: "trading",
    investmentModel: "pool",
    minAmount: 100,
    maxAmount: 1_000_000,
    durationDays: 60,
    dailyProfitRate: ZAMZAM_DAILY_PROFIT_RATE,
    totalProfitRate: ZAMZAM_TOTAL_PROFIT_RATE,
    principalReturnDays: 60,
    isActive: true,
    highlights: [
      "Diversified trading pool — no single-market exposure",
      "Same 60-day lock and daily credit as the other pool categories",
    ],
    iconGradient: "linear-gradient(135deg, #166534, #16a34a, #4ade80)",
    icon: "line-chart",
    order: 3,
    // No photo for Trading in the design preview — text-only card.
    cardEyebrow: "General trading",
    cardTitle: "Zamzam Trading Fund",
    cardDescription:
      "A diversified trading pool run by the Zamzam team in Dubai, spread across fast-moving goods and regional trade routes so no single deal carries the whole fund.",
    cardLocation: "Dubai · Gulf markets",
  },
  {
    id: "perfumes",
    name: "Perfumes",
    nameAr: "العطور",
    nameUr: "پرفیومز",
    description:
      "Zamzam Perfumes — Gazal, Excellence, Desert Wood, Crystal Leaf and the Opal range. Fragrance trading and retail with the ZamZam Brothers brand, launched in the USA as well.",
    category: "retail",
    investmentModel: "pool",
    minAmount: 100,
    maxAmount: 1_000_000,
    durationDays: 60,
    dailyProfitRate: ZAMZAM_DAILY_PROFIT_RATE,
    totalProfitRate: ZAMZAM_TOTAL_PROFIT_RATE,
    principalReturnDays: 60,
    isActive: true,
    referenceUrl: ZAMZAM_REFERENCE_SITES.perfumes,
    highlights: [
      "Fragrances: Gazal, Excellence, Desert Wood, Crystal Leaf, Opal",
      "Retail prices $29.99–$69.99 on zamzamperfumes.com (Opal $29.99, Excellence $34.99, Desert Wood / Crystal Leaf on the site)",
      "ZamZam Perfumes USA launch — @zamzamperfumesllc",
    ],
    iconGradient: "linear-gradient(135deg, #a21caf, #9333ea, #8b5cf6)",
    icon: "sparkles",
    order: 4,
    imagePath: "/business/perfumes.webp",
    cardEyebrow: "Fragrance brand",
    cardTitle: "Zamzam Perfumes",
    cardDescription:
      "Oriental fragrances — Gazal, Excellence, Desert Wood, Crystal Leaf and Opal — sold from $29.99 to $69.99 through Zamzam Perfumes' online store and Gulf retail demand for oud and Arabian scents.",
    cardLocation: "USA launch · Gulf demand",
    cardImage: "/business/perfumes.webp",
  },
  {
    // SERVICE only — not part of the pooled plan.
    id: "citizenship",
    name: "Dual Nationality / Citizenship",
    nameAr: "الجنسية المزدوجة",
    nameUr: "دوہری شہریت",
    description:
      "Second passport and citizenship-by-investment guidance with Zamzam Citizenship — Vanuatu, Dominica, St Kitts & Nevis, Turkey, Portugal, Antigua & Barbuda. This is a service and a long programme, not a 60-day trading pool: book a consultation first.",
    category: "citizenship",
    investmentModel: "service",
    // SERVICE ONLY — not a pooled product. Pool maths deliberately zeroed
    // so no code path can credit it 80% / 60 days by accident. Programme
    // prices live in programmePriceNote / highlights instead.
    minAmount: 0,
    maxAmount: 0,
    durationDays: 0,
    dailyProfitRate: 0,
    totalProfitRate: 0,
    principalReturnDays: 0,
    isActive: true,
    referenceUrl: ZAMZAM_REFERENCE_SITES.citizenship,
    highlights: [
      "Vanuatu: $130,000 single applicant / $170,000 family of 4 (government donation, per zamzamcitizenship.com)",
      "Vanuatu processing 60–90 days; 90+ visa-free countries",
      "Also: Dominica, St Kitts & Nevis, Turkey, Portugal, Antigua & Barbuda",
      "Staged payments: $5,000 FIU clearance, then 25%, then 75% after approval (per their site)",
    ],
    programmePriceNote:
      "Programme price from $130,000 (Vanuatu, single) — separate from the 100 USDT pool minimum. Consult / Apply first; do not present this card as a 60-day 80% profit pool unless Zamzam confirms it in writing.",
    ctaInvest: "Invest",
    ctaConsult: "Consult / Apply",
    iconGradient: "linear-gradient(135deg, #0f766e, #0891b2, #0ea5e9)",
    icon: "shield-check",
    order: 5,
    imagePath: "/business/citizenship.webp",
    cardEyebrow: "Citizenship by investment",
    cardTitle: "Dual Nationality & Citizenship",
    cardDescription:
      "Second citizenship programs — Vanuatu from $130,000, plus Dominica, St Kitts, Turkey, Portugal and Antigua — with 90+ visa-free countries and 60–90 day processing. This is a long-term service program, separate from the pool.",
    cardLocation: "Global programs",
    cardImage: "/business/citizenship.webp",
  },
]

export const ZAMZAM_CORE_PRODUCT_IDS = [
  "property",
  "mobile-electronics",
  "trading",
  "perfumes",
  "citizenship",
] as const

export type ZamzamProfit = {
  amount: number
  durationDays: number
  /** The tier this amount falls in — decides the rates below. */
  tier: ZamzamTier
  dailyProfitRate: number
  /** Unrounded daily credit (amount × tierRate / 60). Round only for display. */
  dailyProfit: number
  totalProfitRate: number
  totalProfit: number
  totalReturn: number
}

/**
 * Tiered profit maths. The tier is decided ONLY by the amount:
 *   Starter 100–999 → 60% total (30%/month), daily = amount × 0.60 / 60
 *   Growth 1,000–9,999 → 80% total (40%/month), daily = amount × 0.80 / 60 = amount × 0.013333…
 *   Premium 10,000–99,999 → 100% total (50%/month), daily = amount × 1.00 / 60
 *   Elite 100,000–1M → 120% total (60%/month), daily = amount × 1.20 / 60
 * Examples (2026-12-04 rates): $100 → $1.00/day, $60 total, $160 back;
 *   $1,000 → $13.33/day, $800 total; $10,000 → $166.67/day, $10,000 total;
 *   $100,000 → $2,000/day, $120,000 total.
 * total profit = amount × tierRate
 * total return = amount × (1 + tierRate) (capital + profit, day 60)
 *
 * Rounding: credit the unrounded daily value in the cron; round only when
 * displaying ($1.00/day for $100 Starter). If you round per day and sum, the
 * total will drift from exactly the tier % — adjust the final day's credit
 * if needed. The tier + rates are STORED on the investment doc at creation
 * (lib/server-investments.ts) so the cron never recomputes them.
 */
export const calculateZamzamProfit = (amount: number): ZamzamProfit => {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0
  const tier = getZamzamTier(safeAmount)
  const dailyProfit = (safeAmount * tier.totalProfitRate) / ZAMZAM_DURATION_DAYS
  const totalProfit = safeAmount * tier.totalProfitRate
  return {
    amount: safeAmount,
    durationDays: ZAMZAM_DURATION_DAYS,
    tier,
    dailyProfitRate: tier.dailyProfitRate,
    dailyProfit,
    totalProfitRate: tier.totalProfitRate,
    totalProfit,
    totalReturn: safeAmount + totalProfit,
  }
}

/** Backwards-compatible name for the old calculateDailyProfit call sites. */
export const calculateZamzamDailyProfit = (amount: number) => calculateZamzamProfit(amount).dailyProfit

export const validateZamzamAmount = (amount: number) => {
  if (!Number.isFinite(amount)) return { ok: false, error: "Enter an amount in USDT." }
  if (amount < ZAMZAM_MIN_INVEST)
    return { ok: false, error: `Minimum investment is ${ZAMZAM_MIN_INVEST} USDT.` }
  if (amount > ZAMZAM_MAX_INVEST)
    return { ok: false, error: `Maximum investment is ${ZAMZAM_MAX_INVEST.toLocaleString()} USDT.` }
  return { ok: true, error: null }
}

export const getZamzamProduct = (id: string) =>
  ZAMZAM_INVESTMENT_PRODUCTS.find((p) => p.id === id) ?? null

/** The only investable product. Anything else is an allocation business or a service. */
export const getZamzamPooledPlan = () => ZAMZAM_POOLED_PLAN

/**
 * Normalise a Firestore `investmentProducts` doc into a Zamzam product.
 * Unknown / legacy docs (oil, gold, crypto, stock, forex) resolve to the
 * pooled plan — the old Zamzam Invest markets no longer exist.
 */
export const normalizeZamzamProduct = (product: Partial<ZamzamInvestmentProduct> & { id?: string }): ZamzamInvestmentProduct => {
  const id = (product.id || "") as ZamzamCategoryId
  const known = ZAMZAM_INVESTMENT_PRODUCTS.find((p) => p.id === id)
  if (known) return { ...known, ...product, id: known.id }
  // Legacy Zamzam Invest product id (oil/gold/crypto/stock/forex) or unknown:
  // map to the pooled plan's allocation view, never invent a product.
  return {
    id: "property",
    name: ZAMZAM_POOLED_PLAN.name,
    description:
      "One pooled investment in Zamzam Invest overall. The company allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes.",
    category: "pooled",
    investmentModel: "pool",
    minAmount: ZAMZAM_MIN_INVEST,
    maxAmount: ZAMZAM_MAX_INVEST,
    durationDays: ZAMZAM_DURATION_DAYS,
    dailyProfitRate: ZAMZAM_DAILY_PROFIT_RATE,
    totalProfitRate: ZAMZAM_TOTAL_PROFIT_RATE,
    principalReturnDays: 60,
    isActive: true,
    referenceUrl: ZAMZAM_REFERENCE_SITES.property,
    highlights: [],
  }
}
