/**
 * Zamzam Invest — central brand + programme config.
 * Option B (project-based rebuild), locked by Gamca 2026-12-01.
 *
 * DO NOT invent values here. Anything Zamzam has not supplied yet is a
 * clearly-marked TODO placeholder. Nothing in this file is a live wallet,
 * phone number or email address.
 *
 * Risk language (locked): the 60% to 120% return (by tier) is an EXPECTED / TARGET return,
 * never a guarantee. Never write "guaranteed profit" / "99% guaranteed".
 * Capital is at risk and can be lost.
 *
 * TIER RATES (Gamca, 2026-12-04 — BIG INCREASE, supersedes 15–30% over 60 days):
 *   Starter 30%/month (60% over 60d), Growth 40%/mo (80%), Premium 50%/mo (100%),
 *   Elite 60%/mo (120%). Daily credit = monthly rate / 30.
 *   Existing investments keep their OLD stored rate (see lib/server-investments.ts).
 */

export const ZAMZAM_BRAND = {
  name: "Zamzam Invest",
  operator: "Zamzam Brothers",
  tagline: "Invest once in Zamzam Invest — the company invests across its Dubai businesses and pays you daily",
  model: "pooled" as const,
  modelDescription: "Pooled / overall invest: one investment in Zamzam Invest, company allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes, returns paid daily for 60 days.",
  domain: "www.zamzaminvest.com",
  url: "https://www.zamzaminvest.com",
  // Logo: unique gold-Z mark installed 2026-12-01 (public/zamzam-logo.png/.webp).
  logoPath: "/zamzam-logo.png",
} as const

export const ZAMZAM_POOLED_MODEL = {
  plan: "pooled" as const,
  investorChoosesProject: false,
  companyAllocates: true,
  allocationBusinesses: ["property", "mobile-electronics", "trading", "perfumes"],
  citizenshipIsServiceOnly: true,
  howItWorks: [
    "Invest once — 100 to 1,000,000 USDT",
    "Zamzam allocates across its Dubai businesses",
    "Daily profit credited every day",
    "Day 30 — half the profit earned",
    "Day 60 — capital + full target return back (60% to 120% by tier)",
  ],
} as const

export const ZAMZAM_PROGRAMME = {
  currency: "USDT",
  currencyNetwork: "TRC20", // Tron — USDT only on TRC20
  minInvestUsdt: 100,
  maxInvestUsdt: 1_000_000,
  durationDays: 60,
  capitalLockedDays: 60,
  /** Total expected/target return over the full 60 days. NOT per month.
   *  Growth-tier reference (40%/month × 2 months = 80%). See ZAMZAM_TIERS. */
  totalProfitRate: 0.8, // 80%
  /** Daily rate = 80% / 60 = 1.3333…% per day. */
  dailyProfitRate: 0.8 / 60, // 0.013333…
  /** Daily profit is credited daily; capital returns at day 60. */
  profitCredited: "daily" as const,
  capitalReturned: "day 60" as const,
} as const

export const ZAMZAM_AUDIENCE = {
  priority: ["AE", "SA", "QA", "KW", "OM", "BH"], // Gulf first
  priorityLabel: "Gulf countries first",
  openGlobally: true,
  languages: ["en", "ar", "ur"] as const,
  defaultLanguage: "en" as const,
  // Arabic + Urdu need RTL layout (dir="rtl"). See ZAMZAM-REBUILD.md §7.
  rtlLanguages: ["ar", "ur"] as const,
} as const

export const ZAMZAM_CONTACT = {
  // TODO — Zamzam to provide / confirm. Do NOT use the numbers/emails
  // below until confirmed; they are published on Zamzam's own reference
  // sites, not confirmed as the invest-platform contact.
  // Published on https://zamzamcitizenship.com/ (fetched 2026-12-01):
  //   Phone: +971 58 127 4545 — TODO: confirm this is the invest contact.
  phone: "TODO: confirm Zamzam Invest phone / WhatsApp",
  phonePublishedOnCitizenshipSite: "+971 58 127 4545", // unconfirmed for this platform
  whatsapp: "TODO: confirm Zamzam Invest WhatsApp number",
  email: "TODO: confirm Zamzam Invest support email",
  // Published reference-site emails (unconfirmed for this platform):
  //   info@zamzam-properties.com, sales@zamzamelectronics.com
  propertyOffice:
    "Office 212, Building A2, Business Park, Dubai South, Dubai, UAE", // per zamzam-properties.com
} as const

export const ZAMZAM_DEPOSIT = {
  method: "USDT (TRC20)",
  network: "TRC20", // Tron — USDT only on TRC20
  currency: "USDT",
  // REUSE DECISION (Gamca, 2026-12-01 14:35): reuse the original TRC20
  // wallet TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS as the LIVE Zamzam receiving
  // wallet. That is Gamca's own public wallet — not invented. The
  // "[TO BE PROVIDED]" placeholder is removed for TRC20.
  // SINGLE SOURCE OF TRUTH: this value + env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET
  // (env wins) + getZamzamTrc20Wallet() below. The frontend deposit pages
  // (app/deposit/page.tsx, app/deposit/guide/page.tsx) must read this same
  // value — they still hard-code the address today (frontend worker).
  // QR images public/TRC20.jpeg + public/new-trc20-qr-code.jpeg were also
  // verified 2026-12-01 to decode to exactly this wallet address.
  trc20WalletAddress: "TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS",
  // Fresh QR generated + decode-verified 2026-12-01 (jsQR): encodes exactly
  // the wallet above. See public/zamzam-trc20-qr.png.
  qrImage: "/zamzam-trc20-qr.png",
} as const

/**
 * TRC20 receiving wallet — single source of truth for the whole codebase.
 * Reads env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET; falls back to the live reused
 * wallet in ZAMZAM_DEPOSIT above (Gamca's own wallet, 2026-12-01).
 */
export const getZamzamTrc20Wallet = (): string => {
  const fromEnv = (process.env.NEXT_PUBLIC_ZAMZAM_TRC20_WALLET || "").trim()
  return fromEnv || ZAMZAM_DEPOSIT.trc20WalletAddress
}

/** True when the wallet is a well-formed TRON address (T + 33 chars). */
export const isZamzamTrc20WalletConfigured = (): boolean =>
  /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(getZamzamTrc20Wallet())

export const ZAMZAM_REFERENCE_SITES = {
  property: "https://zamzam-properties.com/",
  electronics: "https://www.zamzamelectronics.com/",
  perfumes: "https://zamzamperfumes.com",
  citizenship: "https://zamzamcitizenship.com/",
  citizenshipAlt: "https://zamzamcitizenship.co/",
} as const

export const ZAMZAM_RISK_WARNING = {
  en: "Risk warning: investing involves risk. The 60% to 120% return is an expected / target return over 60 days depending on your tier, not a guarantee. Returns may be lower, or you may lose some or all of your capital. Capital is locked for 60 days. Only invest money you can afford to lose.",
  ar: "تحذير من المخاطر: الاستثمار ينطوي على مخاطر. نسبة 60٪ إلى 120٪ هي عائد متوقع / مستهدف خلال 60 يومًا حسب فئتك، وليست مضمونة. قد تكون العوائد أقل، أو قد تخسر جزءًا من رأس مالك أو كله. رأس المال مقفل لمدة 60 يومًا. استثمر فقط المال الذي يمكنك تحمل خسارته.",
  ur: "خطر کی وارننگ: سرمایہ کاری میں خطرہ ہوتا ہے۔ 60٪ سے 120٪ ایک متوقع / ہدف منافع ہے 60 دن میں، آپ کے ٹیئر پر منحصر ہے، یہ گارنٹی نہیں ہے۔ منافع کم بھی ہو سکتا ہے، یا آپ اپنا کچھ یا سارا سرمایہ کھو سکتے ہیں۔ سرمایہ 60 دن کے لیے لاک رہے گا۔ صرف وہ رقم لگائیں جس کا نقصان آپ برداشت کر سکیں۔",
} as const
