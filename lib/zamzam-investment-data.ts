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
 *   Profit 20% TOTAL over 60 days (NOT per month).
 *   Daily profit = 20% / 60 = 0.3333% per day = amount / 300 per day.
 *   Capital locked 60 days, daily profit credited daily, capital back day 60.
 *   Currency: USDT (TRC20).
 *
 * RISK LANGUAGE (locked): 20% is an EXPECTED / TARGET return, never a
 * guarantee. Never write "guaranteed profit" or "99% guaranteed" anywhere.
 * Capital is at risk. See ZAMZAM_RISK_WARNING in lib/zamzam-config.ts.
 */

import { ZAMZAM_PROGRAMME, ZAMZAM_REFERENCE_SITES } from "@/lib/zamzam-config"

export const ZAMZAM_MIN_INVEST = ZAMZAM_PROGRAMME.minInvestUsdt // 100 USDT
export const ZAMZAM_MAX_INVEST = ZAMZAM_PROGRAMME.maxInvestUsdt // 1,000,000 USDT
export const ZAMZAM_DURATION_DAYS = ZAMZAM_PROGRAMME.durationDays // 60
export const ZAMZAM_TOTAL_PROFIT_RATE = ZAMZAM_PROGRAMME.totalProfitRate // 0.20
export const ZAMZAM_DAILY_PROFIT_RATE = ZAMZAM_PROGRAMME.dailyProfitRate // 0.003333…

/** Single pooled plan — the only investable product. No per-project choice. */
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
    detail: "Expected / target profit of 20% over 60 days is credited daily — amount / 300 per day (0.3333%/day). Daily profit is withdrawable; capital stays locked.",
  },
  {
    step: 4,
    title: "Day 30 — halfway",
    detail: "By day 30 about half of the 20% target return has been credited.",
  },
  {
    step: 5,
    title: "Day 60 — capital back",
    detail: "On day 60 your full capital is returned to your wallet, plus the daily profit already credited — a total target return of amount × 1.20.",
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
    "One pooled investment in Zamzam Invest overall. The company allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes. Expected / target return 20% over 60 days, credited daily; capital locked 60 days and returned on day 60. Returns are not guaranteed.",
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
 * "pool"    — invest USDT into the project pool, 20% target over 60 days.
 * "service" — a real service / long programme, NOT a 60-day profit pool.
 *             Citizenship is "service": its card must show Consult / Apply
 *             as well as Invest, and its programme prices ($130k / $170k)
 *             are separate from the 100 USDT pool minimum. Do NOT present
 *             citizenship as "invest 100 USDT, get 20% in 60 days" unless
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
      generate gradient classes stored as strings in lib/). */
  iconGradient?: string
  icon?: string
  order?: number
  /** TODO: replace with a real Zamzam photo once supplied. */
  imagePath?: string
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
      "Dubai rental yields typically 7–9% a year (published by Zamzam Properties) — that is an annual rental yield, separate from this platform's 20% / 60-day target",
      "Office: Office 212, Building A2, Business Park, Dubai South",
    ],
    iconGradient: "linear-gradient(135deg, #047857, #059669, #14b8a6)",
    icon: "building",
    order: 1,
    imagePath: "/images/zamzam-property.jpg", // TODO: real photo from Zamzam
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
    imagePath: "/images/zamzam-electronics.jpg", // TODO: real photo from Zamzam
  },
  {
    id: "trading",
    name: "Trading",
    nameAr: "التداول",
    nameUr: "ٹریڈنگ",
    description:
      "General trading pool managed by the Zamzam team — diversified trading activity across the group's trading lines. Expected target return 20% over 60 days; returns are not guaranteed.",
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
    imagePath: "/images/zamzam-trading.jpg", // TODO: real photo from Zamzam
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
    imagePath: "/images/zamzam-perfumes.jpg", // TODO: real photo from Zamzam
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
    // so no code path can credit it 20% / 60 days by accident. Programme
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
      "Programme price from $130,000 (Vanuatu, single) — separate from the 100 USDT pool minimum. Consult / Apply first; do not present this card as a 60-day 20% profit pool unless Zamzam confirms it in writing.",
    ctaInvest: "Invest",
    ctaConsult: "Consult / Apply",
    iconGradient: "linear-gradient(135deg, #0f766e, #0891b2, #0ea5e9)",
    icon: "shield-check",
    order: 5,
    imagePath: "/images/zamzam-citizenship.jpg", // TODO: real photo from Zamzam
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
  dailyProfitRate: number
  /** Unrounded daily credit (amount / 300). Round only for display. */
  dailyProfit: number
  totalProfitRate: number
  totalProfit: number
  totalReturn: number
}

/**
 * The only profit maths the new site may use.
 * daily = amount × 0.20 / 60 = amount / 300
 * total profit = amount × 0.20
 * total return = amount × 1.20 (capital + profit, day 60)
 *
 * Rounding: credit the unrounded daily value in the cron; round only when
 * displaying ($0.33/day for $100). If you round per day and sum, the total
 * will drift from exactly 20% — adjust the final day's credit if needed.
 */
export const calculateZamzamProfit = (amount: number): ZamzamProfit => {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0
  const dailyProfit = (safeAmount * ZAMZAM_TOTAL_PROFIT_RATE) / ZAMZAM_DURATION_DAYS
  const totalProfit = safeAmount * ZAMZAM_TOTAL_PROFIT_RATE
  return {
    amount: safeAmount,
    durationDays: ZAMZAM_DURATION_DAYS,
    dailyProfitRate: ZAMZAM_DAILY_PROFIT_RATE,
    dailyProfit,
    totalProfitRate: ZAMZAM_TOTAL_PROFIT_RATE,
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
