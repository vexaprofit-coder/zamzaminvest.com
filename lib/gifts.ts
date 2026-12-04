/**
 * Zamzam Invest — gift ladder + iPhone lucky draw (2026-12-04, item I).
 * Configurable data for the referral gift milestones and the Level 3
 * lucky draw. Trilingual labels live in lib/zamzam-i18n.ts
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
 * Lucky draw: the FIRST 10 Level 3 customers are entered automatically
 * to win an iPhone 17 Pro Max. No winner-picker is built (future admin
 * action); draw date is "to be announced".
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
  prize: "iPhone 17 Pro Max",
  levelRequired: 3,
  maxEntries: 10,
  image: "/images/iphone-17-pro-max.webp",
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
  title: "Lucky Draw — Win an iPhone 17 Pro Max!",
  message: [
    "EN: The first 10 Level 3 customers are entered automatically into our lucky draw to win an iPhone 17 Pro Max! Reach Level 3 (invest $10,000+) and you are in. Draw date: to be announced.",
    "AR: أول 10 عملاء من المستوى 3 يدخلون تلقائيًا في السحب للفوز بجهاز iPhone 17 Pro Max! وصِل إلى المستوى 3 (استثمر 10,000 دولار أو أكثر) وستكون ضمن السحب. موعد السحب: سيُعلن لاحقًا.",
    "UR: پہلے 10 لیول 3 صارفین خودکار طور پر iPhone 17 Pro Max جیتنے کے لکی ڈرا میں شامل ہو جائیں گے! لیول 3 تک پہنچیں (10,000 ڈالر یا زیادہ سرمایہ کاری کریں) اور آپ شامل ہیں۔ ڈرا کی تاریخ: بعد میں اعلان کی جائے گی۔",
  ].join("\n\n"),
} as const
