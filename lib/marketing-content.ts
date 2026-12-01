/**
 * Zamzam Invest — marketing / guide copy.
 *
 * POOLED MODEL ONLY (Gamca, 2026-12-01): one pooled investment in Zamzam
 * Invest overall — 100–1,000,000 USDT, fixed 60 days, expected target return
 * 15–30% total over 60 days by tier (daily = amount × tier rate / 60),
 * capital locked 60 days and
 * returned on day 60. There are NO per-market products (no Oil / Gold /
 * Crypto / Stock / Forex plans, no duration picker, no project picker).
 * The company allocates pooled funds across Property, Mobile & Electronics
 * Trading, Trading Fund and Perfumes. Citizenship is a SERVICE, not an
 * investable pool. The 20% is an expected/target return — never a guarantee.
 */

export type MarketGuide = {
  eyebrow: string
  heroTitle: string
  summary: string
  tagline: string
  audience: string
  keyPoints: string[]
  howItWorks: string[]
  profitStory: string
  capitalReturn: string
  riskLens: string
}

export type MarketVisual = {
  image: string
  accent: string
  glow: string
  iconBg: string
}

// Allocation areas of the pooled fund — explainers only, NOT separate
// investable products. Images are placeholders until Zamzam supplies photos.
export const MARKET_VISUALS: Record<string, MarketVisual> = {
  property: {
    image: "/markets/property.jpg",
    accent: "from-emerald-600 via-emerald-500 to-teal-500",
    glow: "shadow-[0_30px_120px_-35px_rgba(16,185,129,0.55)]",
    iconBg: "from-emerald-300/45 via-emerald-400/35 to-teal-500/35",
  },
  mobile: {
    image: "/markets/mobile.jpg",
    accent: "from-sky-400 via-indigo-500 to-fuchsia-500",
    glow: "shadow-[0_30px_120px_-35px_rgba(99,102,241,0.45)]",
    iconBg: "from-sky-300/45 via-indigo-400/35 to-fuchsia-400/35",
  },
  trading: {
    image: "/markets/trading.jpg",
    accent: "from-emerald-400 via-green-500 to-lime-400",
    glow: "shadow-[0_30px_120px_-35px_rgba(16,185,129,0.45)]",
    iconBg: "from-emerald-300/45 via-green-400/35 to-lime-300/35",
  },
  perfumes: {
    image: "/markets/perfumes.jpg",
    accent: "from-fuchsia-500 via-purple-500 to-violet-500",
    glow: "shadow-[0_30px_120px_-35px_rgba(168,85,247,0.45)]",
    iconBg: "from-fuchsia-300/45 via-purple-400/35 to-violet-400/35",
  },
}

export const MARKET_GUIDES: Record<string, MarketGuide> = {
  pooled: {
    eyebrow: "One Pooled Plan",
    heroTitle: "One investment in Zamzam Invest overall — the company allocates it across its Dubai businesses.",
    summary:
      "Zamzam Invest is a single pooled plan: invest once, 100 to 1,000,000 USDT, for a fixed 60 days. The expected target return is 20% over the 60 days, credited daily.",
    tagline: "Invest once. Zamzam allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes.",
    audience: "Best for users who want one simple investment in Zamzam's businesses instead of picking projects or markets.",
    keyPoints: [
      "One plan only: 100–1,000,000 USDT, fixed 60 days, no duration picker.",
      "Expected target return 15–30% over 60 days by tier — daily profit is amount × tier rate / 60, credited daily.",
      "Capital stays locked for the full 60 days and returns on day 60.",
    ],
    howItWorks: [
      "Deposit USDT to the Zamzam wallet and wait for admin approval.",
      "Invest any amount from 100 to 1,000,000 USDT in the single pooled plan.",
      "Daily profit (amount × tier rate / 60) is credited every day for 60 days; on day 60 the original capital returns to your wallet.",
    ],
    profitStory:
      "The pooled plan spreads your money across Zamzam's real businesses, so your return does not depend on any single business performing best.",
    capitalReturn:
      "When the fixed 60-day term finishes, the original capital unlocks back into the main wallet automatically, together with the final day's profit top-up to exactly 20% in total.",
    riskLens:
      "The 20% figure is an expected target, not a guarantee. Capital is at risk: invest only money you can afford to keep locked for the full 60 days.",
  },
  property: {
    eyebrow: "Allocation Area",
    heroTitle: "Property — one of the businesses the pooled fund is allocated to.",
    summary:
      "Property is one of the Zamzam businesses that pooled funds may be allocated to. It is an explainer, not a separate product you invest in.",
    tagline: "Dubai property is part of the pooled allocation — not a product you pick.",
    audience: "Best for users who want to understand where pooled money can go.",
    keyPoints: [
      "Explainer only — you invest in the pooled plan, not in Property directly.",
      "Same terms as the pooled plan: 60 days, 20% expected target in total.",
      "Allocation across businesses is the company's decision.",
    ],
    howItWorks: [
      "Invest once in the pooled plan (100–1,000,000 USDT).",
      "The company decides how much of the pool goes to Property and the other businesses.",
      "Daily profit is credited from the pool, not from one business.",
    ],
    profitStory:
      "Property gives the pool a real-asset anchor alongside trading and retail businesses.",
    capitalReturn:
      "Capital returns on day 60 from the pooled plan, whatever the allocation was.",
    riskLens:
      "Property values can fall as well as rise. The pooled 15–30% tier targets are not guarantees.",
  },
  mobile: {
    eyebrow: "Allocation Area",
    heroTitle: "Mobile & Electronics Trading — one of the businesses the pooled fund is allocated to.",
    summary:
      "Mobile & Electronics Trading is one of the Zamzam businesses that pooled funds may be allocated to. It is an explainer, not a separate product you invest in.",
    tagline: "Electronics trading is part of the pooled allocation — not a product you pick.",
    audience: "Best for users who want to understand where pooled money can go.",
    keyPoints: [
      "Explainer only — you invest in the pooled plan, not in Electronics Trading directly.",
      "Same terms as the pooled plan: 60 days, 20% expected target in total.",
      "Allocation across businesses is the company's decision.",
    ],
    howItWorks: [
      "Invest once in the pooled plan (100–1,000,000 USDT).",
      "The company decides how much of the pool goes to Mobile & Electronics Trading and the other businesses.",
      "Daily profit is credited from the pool, not from one business.",
    ],
    profitStory:
      "Electronics trading adds fast-moving retail turnover to the pool alongside property and perfumes.",
    capitalReturn:
      "Capital returns on day 60 from the pooled plan, whatever the allocation was.",
    riskLens:
      "Trading margins can shrink. The pooled 15–30% tier targets are not guarantees.",
  },
  trading: {
    eyebrow: "Allocation Area",
    heroTitle: "Trading Fund — one of the businesses the pooled fund is allocated to.",
    summary:
      "The Trading Fund is one of the areas pooled funds may be allocated to. It is an explainer, not a separate product you invest in.",
    tagline: "The Trading Fund is part of the pooled allocation — not a product you pick.",
    audience: "Best for users who want to understand where pooled money can go.",
    keyPoints: [
      "Explainer only — you invest in the pooled plan, not in the Trading Fund directly.",
      "Same terms as the pooled plan: 60 days, 20% expected target in total.",
      "Allocation across businesses is the company's decision.",
    ],
    howItWorks: [
      "Invest once in the pooled plan (100–1,000,000 USDT).",
      "The company decides how much of the pool goes to the Trading Fund and the other businesses.",
      "Daily profit is credited from the pool, not from one business.",
    ],
    profitStory:
      "The Trading Fund adds market trading to the pool alongside property, electronics and perfumes.",
    capitalReturn:
      "Capital returns on day 60 from the pooled plan, whatever the allocation was.",
    riskLens:
      "Trading can lose money. The pooled 15–30% tier targets are not guarantees.",
  },
  perfumes: {
    eyebrow: "Allocation Area",
    heroTitle: "Perfumes — one of the businesses the pooled fund is allocated to.",
    summary:
      "Perfumes is one of the Zamzam businesses that pooled funds may be allocated to. It is an explainer, not a separate product you invest in.",
    tagline: "Perfumes are part of the pooled allocation — not a product you pick.",
    audience: "Best for users who want to understand where pooled money can go.",
    keyPoints: [
      "Explainer only — you invest in the pooled plan, not in Perfumes directly.",
      "Same terms as the pooled plan: 60 days, 20% expected target in total.",
      "Allocation across businesses is the company's decision.",
    ],
    howItWorks: [
      "Invest once in the pooled plan (100–1,000,000 USDT).",
      "The company decides how much of the pool goes to Perfumes and the other businesses.",
      "Daily profit is credited from the pool, not from one business.",
    ],
    profitStory:
      "Perfumes add a retail brand business to the pool alongside property, electronics and trading.",
    capitalReturn:
      "Capital returns on day 60 from the pooled plan, whatever the allocation was.",
    riskLens:
      "Retail sales can be slow. The pooled 15–30% tier targets are not guarantees.",
  },
}

export const INVESTMENT_JOURNEY = [
  {
    step: "01",
    title: "Fund your main wallet",
    description: "Deposit USDT to the Zamzam wallet and wait for admin approval so the investment uses live balance.",
  },
  {
    step: "02",
    title: "Invest once in the pooled plan",
    description: "Choose any amount from 100 to 1,000,000 USDT. There is no project picker and no duration picker — one plan, fixed 60 days.",
  },
  {
    step: "03",
    title: "Review profit and lock timing",
    description: "The platform previews daily profit (amount × tier rate / 60), total expected profit (15–30% over 60 days by tier) and the exact lock period before you confirm.",
  },
  {
    step: "04",
    title: "Track the live plan",
    description: "Follow the active plan from the dashboard: daily profit is credited every day, and on day 60 the original capital unlocks back into the main wallet.",
  },
]

export const REFERRAL_PLAYBOOK = [
  {
    title: "Share one clean promise",
    description: "Lead with the official guide, the approved deposit flow, and the dashboard experience instead of unsupported claims.",
  },
  {
    title: "Referral rewards are not active yet",
    description: "Referral bonus rates have not been confirmed by Zamzam. Do not promise any referral amount until rates are confirmed in writing.",
  },
  {
    title: "Use the pooled plan, not old market names",
    description: "Talk about the single pooled plan (100–1,000,000 USDT, 60 days, 20% expected target) — never about separate Oil, Gold, Crypto, Stock or Forex products.",
  },
]

export const MARKET_FAQS = [
  {
    question: "How are profits shown before activation?",
    answer:
      "The investment panel shows daily profit (amount / 300) and total expected profit (20% of the amount over 60 days) before the plan starts. The 20% is an expected target, not a guarantee.",
  },
  {
    question: "When does the original capital return?",
    answer:
      "The fixed 60-day term is the full lock period. On day 60 the principal unlocks back into the main wallet automatically, together with the final day's profit top-up to exactly 20% in total.",
  },
  {
    question: "Can I withdraw locked capital during an active plan?",
    answer:
      "No. Locked capital remains inside the active plan until the 60 days complete.",
  },
  {
    question: "Can I choose which business my money goes to?",
    answer:
      "No. You invest once in Zamzam Invest overall and the company allocates pooled funds across Property, Mobile & Electronics Trading, Trading Fund and Perfumes. Citizenship is a separate service, not part of the investment pool.",
  },
]

export const RISK_WARNING_PARAGRAPHS = [
  "All investments involve risk and may result in both profit and loss. The Zamzam Invest pooled plan allocates funds across property, electronics trading, a trading fund and perfumes, and none of these businesses is risk-free.",
  "The 20% figure is an expected target return over 60 days, not a guarantee. The effect of market volatility is that both upside and downside move quickly, and past performance is never a guide to future results.",
  "It is your responsibility to make an informed decision before activating any investment plan. Review your objectives, trading knowledge, experience, and affordability before committing funds.",
  "Only use money you can afford to keep at risk for the full 60-day lock period. If you do not fully understand the risks involved, seek independent professional financial advice before proceeding.",
]
