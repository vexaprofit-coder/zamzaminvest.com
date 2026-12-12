/**
 * Zamzam Invest — Investment Assistant (rule-based, NO external AI key).
 *
 * The assistant answers ONLY from the user's live Firestore records, via a
 * ChatSnapshot built by lib/chat-service.ts. It never invents figures: every
 * number in a reply comes from the snapshot. If the user has no investment,
 * it shows the tiers and invites the first investment.
 *
 * Intents (keyword matching, EN/AR/UR): greeting, profit, tier, invest,
 * withdraw, deposit, capital, days, referral, help/default.
 * Upsell: every reply that shows a tier also shows the gap to the next tier
 * (real numbers), and the server posts a congratulations + next-tier message
 * when an investment is activated (lib/server-chat.ts).
 * All returns are worded expected/target, never guaranteed.
 */
import { GIFT_TIERS } from "@/lib/gifts"
import { ZAMZAM_TIERS, getZamzamTier, type ZamzamTier } from "@/lib/zamzam-investment-data"

export type ChatInvestment = {
  id: string
  amount: number
  tierId: string
  tierName: string
  dailyProfit: number
  totalProfit: number
  profitEarned: number
  daysCredited: number
  daysLeft: number
  lockUntil: string | null // ISO date
}

export type ChatSnapshot = {
  displayName: string
  investedTotal: number
  activeInvestments: ChatInvestment[]
  totalEarned: number
  earningWallet: number
  balance: number
  referralEarnings: number
  referralCode: string
  referralLink: string
  /** Spec-exact active referrals (activated investment), from /api/user/performance. */
  activeReferrals: number
  /** Investor level from total invested (active + completed): 0 = under $100. */
  level: number
  /** USD still needed to reach the next level (0 at the top level). */
  amountToNextLevel: number
  /** Next level number, null at the top level. */
  nextLevel: number | null
  /** iPhone draw: customers entered so far (null = live count unavailable). */
  drawEnteredCount: number | null
  /** True when this user is eligible ($500+ invested or 5+ paid referrals). */
  drawEntered: boolean
  /** Draw-basis total invested (active + completed), null if unavailable. */
  drawTotalInvested: number | null
  /** Draw-basis active referrals, null if unavailable. */
  drawActiveReferrals: number | null
}

export type ChatLang = "en" | "ar" | "ur"

export type ChatTemplates = {
  greetingHasInvestments: string
  greetingNoInvestments: string
  profitReply: string
  tierReply: string
  nextTierLine: string
  topTierLine: string
  investReply: string
  withdrawReply: string
  depositReply: string
  capitalReply: string
  daysReply: string
  referralReply: string
  helpReply: string
  upsellReply: string
  rewardsReply: string
  nextGiftLine: string
  allGiftsLine: string
  iphoneReply: string
  drawEnteredLine: string
  drawProgressLine: string
  drawStatusUnknownLine: string
  tiersReply: string
  levelsReply: string
  levelLineNoLevel: string
  levelLineHas: string
  nextLevelLine: string
  topLevelLine: string
  humanReply: string
  humanResolved: string
}

export type ChatIntent =
  | "greeting"
  | "profit"
  | "tier"
  | "tiers"
  | "levels"
  | "rewards"
  | "iphone"
  | "invest"
  | "withdraw"
  | "deposit"
  | "capital"
  | "days"
  | "referral"
  | "help"
  | "human"

const KEYWORDS: Record<ChatIntent, string[]> = {
  // "human" is checked FIRST in detectChatIntent so "I want a human about
  // my profit" offers the handover instead of answering profit. NOTE: bare
  // "live" is deliberately NOT a keyword — "my live profit" must still
  // answer profit; only "live person / live agent / live chat" count.
  human: [
    "human", "real person", "live person", "live agent", "live chat", "talk to someone",
    "speak to someone", "speak to a", "talk to a", "agent", "representative",
    "customer service", "support team", "contact support", "someone real", "person",
    "support", "شخص حقيقي", "انسان", "موظف", "وكيل", "الدعم", "تحدث مع", "أريد التحدث",
    "ممثل", "خدمة العملاء", "لائیو شخص", "اصلی شخص", "ایجنٹ", "سپورٹ", "نمائندہ",
    "کسی سے بات", "شخص سے بات",
  ],
  greeting: ["hello", "hi", "hey", "salam", "aoa", "assalam", "السلام", "سلام", "مرحبا", "ہیلو", "سلام"],
  profit: ["profit", "earn", "earning", "earned", "income", "ربح", "أرباح", "منافع", "منافع", "کمایا", "کمائی", "منافع"],
  // "level" belongs to the levels intent (investor level L1–L3), NOT to
  // tiers — "what is my level?" must answer the level, "my tier" the tier.
  tier: ["tier", "upgrade", "فئة", "الفئة", "ترقية", "ٹیئر", "اپ گریڈ"],
  // "tiers" is checked BEFORE "tier" ("tiers" contains "tier"): the chip
  // "Tiers" lists ALL tiers, "My tier" answers the user's own tier.
  tiers: ["tiers", "all tiers", "rates", "الفئات", "المعدلات", "ٹیئرز"],
  levels: ["level", "levels", "المستوى", "المستويات", "لیول", "لیولز"],
  // NOTE: bare "draw" is deliberately NOT a keyword — "withdraw" contains
  // "draw", and the Arabic "سحب" means both draw and withdrawal. Only
  // iPhone/lucky-draw phrasings route here.
  iphone: ["iphone", "lucky draw", "lucky", "iphone draw", "آيفون", "ايفون", "قرعة", "آئی فون", "ڈرا", "لکی"],
  rewards: ["reward", "gift", "prize", "مكافأة", "هدية", "جائزة", "انعام", "تحفہ", "انعامات"],
  invest: ["invest", "start", "begin", "استثمر", "استثمار", "سرمایہ", "سرمایہ کاری", "شروع"],
  withdraw: ["withdraw", "withdrawal", "cash", "out", "سحب", "السحب", "نکال", "نکاسی", "کیش"],
  deposit: ["deposit", "add fund", "top up", "fund", "إيداع", "الايداع", "جمع", "ڈپازٹ", "فنڈ"],
  capital: ["capital", "unlock", "principal", "return", "رأس المال", "راس المال", "تحرير", "سرمایہ", "آزاد", "واپسی"],
  days: ["day", "days", "left", "remaining", "أيام", "يوم", "الأيام", "دن", "باقی", "بچے"],
  referral: ["referral", "refer", "invite", "friend", "إحالة", "احالة", "دعوة", "ریفرل", "ریفر", "دوست"],
  help: ["help", "what can", "options", "مساعدة", "مساعده", "مدد", "کیا کر"],
}

export const detectChatIntent = (text: string): ChatIntent => {
  const hay = ` ${text.toLowerCase()} `
  // Human handover first — a request for a real person beats every other
  // intent. Greeting last-ish so "hello, what is my profit?" still answers profit.
  const order: ChatIntent[] = ["human", "profit", "iphone", "rewards", "levels", "tiers", "tier", "withdraw", "deposit", "capital", "days", "referral", "invest", "help", "greeting"]
  for (const intent of order) {
    if (KEYWORDS[intent].some((k) => hay.includes(k.toLowerCase()))) return intent
  }
  return "help"
}

const fmtUsd = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const fmtDate = (iso: string | null) => {
  if (!iso) return "—"
  try {
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  } catch {
    return "—"
  }
}

const fill = (template: string, values: Record<string, string>) =>
  Object.entries(values).reduce((acc, [k, v]) => acc.replaceAll(`{${k}}`, v), template)

/** Next tier above the user's biggest active investment (null = already Elite). */
export const getNextTier = (snapshot: ChatSnapshot): { tier: ZamzamTier; gap: number } | null => {
  const biggest = snapshot.activeInvestments.reduce((m, i) => Math.max(m, i.amount), 0)
  const current = getZamzamTier(biggest)
  const next = ZAMZAM_TIERS.find((t) => t.minAmount > current.maxAmount)
  if (!next) return null
  return { tier: next, gap: Math.max(0, next.minAmount - biggest) }
}

const nextTierLine = (t: ChatTemplates, snapshot: ChatSnapshot): string => {
  const next = getNextTier(snapshot)
  if (!next) return t.topTierLine
  return fill(t.nextTierLine, {
    gap: fmtUsd(next.gap),
    nextTier: next.tier.name,
    nextRate: String(Math.round(next.tier.totalProfitRate * 100)),
  })
}

export const buildGreeting = (t: ChatTemplates, snapshot: ChatSnapshot): string => {
  if (snapshot.activeInvestments.length === 0) {
    return fill(t.greetingNoInvestments, { name: snapshot.displayName || "friend" })
  }
  const first = snapshot.activeInvestments[0]
  const daily = snapshot.activeInvestments.reduce((s, i) => s + i.dailyProfit, 0)
  const totalProfit = snapshot.activeInvestments.reduce((s, i) => s + i.totalProfit, 0)
  void totalProfit
  return fill(t.greetingHasInvestments, {
    name: snapshot.displayName || "friend",
    invested: fmtUsd(snapshot.investedTotal),
    count: String(snapshot.activeInvestments.length),
    tier: first.tierName,
    rate: String(Math.round(getZamzamTier(first.amount).totalProfitRate * 100)),
    daily: fmtUsd(daily),
    earned: fmtUsd(snapshot.totalEarned),
    unlockDate: fmtDate(first.lockUntil),
    daysLeft: String(first.daysLeft),
  })
}

/** Answer a user message from the live snapshot. Pure function — no I/O. */
export const generateAssistantReply = (
  t: ChatTemplates,
  text: string,
  snapshot: ChatSnapshot,
): string => {
  const intent = detectChatIntent(text)
  const hasInvestments = snapshot.activeInvestments.length > 0
  const first = snapshot.activeInvestments[0]
  const daily = snapshot.activeInvestments.reduce((s, i) => s + i.dailyProfit, 0)
  const totalProfit = snapshot.activeInvestments.reduce((s, i) => s + i.totalProfit, 0)
  const daysCredited = first ? first.daysCredited : 0
  const daysLeft = first ? first.daysLeft : 0

  switch (intent) {
    case "human":
      return t.humanReply
    case "greeting":
      return buildGreeting(t, snapshot)
    case "profit":
      if (!hasInvestments) return buildGreeting(t, snapshot)
      return fill(t.profitReply, {
        earned: fmtUsd(snapshot.totalEarned),
        invested: fmtUsd(snapshot.investedTotal),
        daily: fmtUsd(daily),
        daysLeft: String(daysLeft),
        totalProfit: fmtUsd(totalProfit),
      })
    case "tier":
      if (!hasInvestments) return buildGreeting(t, snapshot)
      return fill(t.tierReply, {
        tier: first.tierName,
        rate: String(Math.round(getZamzamTier(first.amount).totalProfitRate * 100)),
        nextTierLine: nextTierLine(t, snapshot),
        daily: fmtUsd(daily),
        invested: fmtUsd(snapshot.investedTotal),
      })
    case "tiers":
      return t.tiersReply
    case "levels": {
      const levelLine =
        snapshot.level > 0
          ? fill(t.levelLineHas, { level: String(snapshot.level) })
          : t.levelLineNoLevel
      const nextLevelLine =
        snapshot.nextLevel === null
          ? t.topLevelLine
          : fill(t.nextLevelLine, {
              amount: fmtUsd(snapshot.amountToNextLevel),
              level: String(snapshot.nextLevel),
            })
      return fill(t.levelsReply, { levelLine, nextLevelLine })
    }
    case "rewards": {
      const next = GIFT_TIERS.find((g) => g.referralsRequired > snapshot.activeReferrals)
      const nextGiftLine = next
        ? fill(t.nextGiftLine, {
            bonus: String(next.bonusUsdt),
            count: String(next.referralsRequired),
            need: String(next.referralsRequired - snapshot.activeReferrals),
          })
        : t.allGiftsLine
      return fill(t.rewardsReply, {
        activeReferrals: String(snapshot.activeReferrals),
        nextGiftLine,
      })
    }
    case "iphone": {
      let drawLine: string
      if (snapshot.drawEnteredCount === null) {
        drawLine = t.drawStatusUnknownLine
      } else if (snapshot.drawEntered) {
        drawLine = fill(t.drawEnteredLine, { count: String(snapshot.drawEnteredCount) })
      } else {
        drawLine = fill(t.drawProgressLine, {
          invested: fmtUsd(snapshot.drawTotalInvested ?? snapshot.investedTotal),
          activeReferrals: String(snapshot.drawActiveReferrals ?? snapshot.activeReferrals),
          count: String(snapshot.drawEnteredCount),
        })
      }
      return fill(t.iphoneReply, { drawLine })
    }
    case "invest":
      return t.investReply
    case "withdraw":
      return fill(t.withdrawReply, { earning: fmtUsd(snapshot.earningWallet) })
    case "deposit":
      return t.depositReply
    case "capital":
      if (!hasInvestments) return buildGreeting(t, snapshot)
      return fill(t.capitalReply, {
        invested: fmtUsd(snapshot.investedTotal),
        unlockDate: fmtDate(first.lockUntil),
        daysLeft: String(daysLeft),
      })
    case "days":
      if (!hasInvestments) return buildGreeting(t, snapshot)
      return fill(t.daysReply, {
        daysCredited: String(daysCredited),
        daysLeft: String(daysLeft),
        daily: fmtUsd(daily),
        earned: fmtUsd(snapshot.totalEarned),
      })
    case "referral":
      return fill(t.referralReply, {
        referralEarnings: fmtUsd(snapshot.referralEarnings),
        referralCode: snapshot.referralCode || "—",
        referralLink: snapshot.referralLink || "—",
      })
    case "help":
    default:
      return t.helpReply
  }
}
