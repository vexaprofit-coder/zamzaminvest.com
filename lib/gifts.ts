/**
 * Zamzam Invest — gift ladder + iPhone lucky draw (2026-12-04, item I;
 * draw eligibility changed 2026-12-12 by owner decision).
 * Configurable data for the referral gift milestones and the lucky draw. Trilingual labels live in lib/zamzam-i18n.ts
 * (t.performance / t.gifts / t.draw); this file holds only numbers,
 * thresholds and image paths.
 *
 * Gift plan (referral milestones; "active referral" = a referred user
 * with an activated investment):
 *   5 active referrals  → $25 USDT bonus
 *   10 active referrals → $75 USDT bonus
 *   25 active referrals → $250 USDT bonus + Gold Performer badge
 *   50 active referrals → $1,000 USDT bonus
 *
 * CREDITING (important): there is NO working automatic crediting path
 * for one-off bonuses. The legacy manuallyPayReferralBonus() throws
 * ("Referral bonuses are not configured yet — manual bonus payout is
 * disabled") and the daily cron only credits the 5/2/1% profit
 * commission. So gifts are CLAIMABLE: a claim writes a pending row to
 * `user_gift_claims` for admin review, and NO money moves automatically.
 * The admin approves/credits from the claim record.
 *
 * Lucky draw (prize upgraded 2026-12-12 by owner decision): 8 phones
 * total — 4x iPhone 17 Pro Max + 4x iPhone 18 Pro Max, in different
 * colours, 8 winners. EVERY eligible customer is entered automatically
 * — there is no entry cap. Eligible =
 * total invested (active + completed) >= $500 OR >= 5 active referrals
 * (referred users with an activated investment, same definition as the
 * gift ladder). This replaced the old capped Level 3 ($10,000+) rule,
 * which the owner judged too high; old Level 3 customers remain
 * eligible under the $500 path. Investor levels are unchanged (Level 3
 * badge is still $10,000+; only draw eligibility changed). No
 * winner-picker is built (future admin action); draw date is "to be
 * announced".
 */
export interface GiftTier {
  id: string
  referralsRequired: number
  bonusUsdt: number
  badge: "gold-performer" | null
  image: string
}

export const GIFT_TIERS: GiftTier[] = [
  { id: "gift-5", referralsRequired: 5, bonusUsdt: 25, badge: null, image: "/images/gift-usdt-bonus.webp" },
  { id: "gift-10", referralsRequired: 10, bonusUsdt: 75, badge: null, image: "/images/gift-usdt-bonus.webp" },
  { id: "gift-25", referralsRequired: 25, bonusUsdt: 250, badge: "gold-performer", image: "/images/gold-performer-badge.webp" },
  { id: "gift-50", referralsRequired: 50, bonusUsdt: 1000, badge: null, image: "/images/gift-usdt-bonus.webp" },
]

export const IPHONE_DRAW = {
  prize: "8 iPhones — 4× iPhone 17 Pro Max + 4× iPhone 18 Pro Max",
  /** Total prizes / winners. */
  winners: 8,
  phones17ProMax: 4,
  phones18ProMax: 4,
  /** Total invested (active + completed) that qualifies on its own. */
  investedRequired: 500,
  /** Active referrals (referred users who invested) that qualify on their own. */
  activeReferralsRequired: 5,
  image: "/images/iphone-17-pro-max.webp",
  /** Owner-supplied 18 Pro Max colours photo; embedded data URI in
   * lib/iphone18-image.ts until the binary is uploaded via GitHub web. */
  image18: "/images/iphone-18-pro-max.jpg",
  /** No admin-settable draw date exists yet — shown as "to be announced". */
  drawDate: null as string | null,
} as const

/**
 * Ready-to-send announcement text for the draw (admin pastes / uses the
 * template button on the Admin Announcements page; the send flow itself
 * is unchanged). One message carrying all three languages, since
 * announcements render as stored and are never auto-translated.
 */
export const IPHONE_DRAW_ANNOUNCEMENT = {
  title: "Lucky Draw — 8 iPhones to Win!",
  message: [
    "EN: Every eligible customer is entered automatically into our lucky draw — 8 phones to win: 4 iPhone 17 Pro Max and 4 iPhone 18 Pro Max, in different colours, with 8 winners! Qualify either way: invest $500 or more in total, OR bring 5 paid referrals (referrals who invested). There is no limit on entries. Winning is a chance, not a guarantee. Draw date: to be announced.",
    "AR: كل عميل مؤهل يدخل تلقائيًا في السحب — 8 هواتف للفوز: 4 أجهزة iPhone 17 Pro Max و4 أجهزة iPhone 18 Pro Max، بألوان مختلفة، و8 فائزين! تأهل بأي من الطريقتين: استثمر 500 دولار أو أكثر إجمالًا، أو أحضر 5 إحالات مدفوعة (مُحالين استثمروا بالفعل). لا يوجد حد لعدد المشتركين. الفوز فرصة وليس مضمونًا. موعد السحب: سيُعلن لاحقًا.",
    "UR: ہر اہل صارف خودکار طور پر لکی ڈرا میں شامل ہو جاتا ہے — 8 فون جیتنے کا موقع: 4 عدد iPhone 17 Pro Max اور 4 عدد iPhone 18 Pro Max، مختلف رنگوں میں، اور 8 فاتحین! کسی بھی ایک طریقے سے اہل ہوں: مجموعی طور پر $500 یا زیادہ سرمایہ کاری کریں، یا 5 پیڈ ریفرلز لائیں (وہ ریفرلز جنہوں نے سرمایہ کاری کی)۔ اندراجات کی کوئی حد نہیں۔ جیتنا ایک موقع ہے، ضمانت نہیں۔ ڈرا کی تاریخ: بعد میں اعلان کی جائے گی۔",
  ].join("\n\n"),
} as const
