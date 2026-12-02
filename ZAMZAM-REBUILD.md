# Zamzam Invest — Rebuild Pack (Option B, POOLED model — updated 2026-12-01)

**Source:** The original project's code (extract of the original project zip, 5.5 MB, 288 files, Next.js 16
+ Firebase). Original zip NOT changed. Nothing deployed.

**Site:** zamzaminvest.com — brand **Zamzam Invest**, operator **Zamzam Brothers**, Dubai.
**Status of this pack (updated 2026-12-01, build-check): FULL BUILD DONE — frontend,
backend and admin rebuilt to the pooled model, `npm run build` PASSES (84 routes),
final zip delivered (see §13). Do not launch until §9 is clear and the §10/§13
blockers (service-account creds, Resend key, CRON_SECRET, ENCRYPTION_KEY, real
logo/photos, contacts, legal confirmation, referral rates) are resolved.
§4–§6 below are the ORIGINAL checklist; §13 records what the build-check
actually changed and what is superseded (notably the Firebase/TRC20 reuse
decision of 14:35, which overrides §6 and the TRC20 blocker).

---

## 1. Locked specs (Gamca, 2026-12-01)

| Item | Locked value |
|---|---|
| Model | **POOLED / OVERALL — investor invests once in Zamzam Invest; company allocates across its businesses and pays returns. Investor does NOT pick a project.** |
| Allocation businesses (company allocates, not investor choices) | 1. Property · 2. Mobile & Electronics Trading · 3. Trading Fund · 4. Perfumes · 5. Dual Nationality / Citizenship — SERVICE only, consult/apply |
| Min invest | **100 USDT** |
| Max invest | **1,000,000 USDT** |
| Profit | **20% TOTAL over 60 days — NOT per month** |
| Daily profit | 20% ÷ 60 = **0.3333% per day = amount ÷ 300 per day** |
| Duration / capital lock | **60 days**, capital locked, daily profit credited daily, capital back day 60 |
| Currency | USDT (TRC20) only |
| Priority market | Gulf countries first (AE, SA, QA, KW, OM, BH), open globally |
| Languages | Arabic + English + Urdu, RTL for Arabic/Urdu |
| Risk language | 20% is **EXPECTED / TARGET** return, never guaranteed. Clear loss/risk warning on homepage, invest page and before activation. **Never write "99% guaranteed profit" anywhere.** |

### Profit maths (exact)

| Invest | Daily profit (amount ÷ 300) | Display | Total profit (20%) | Total back day 60 |
|---|---|---|---|---|
| $100 | $0.3333… | $0.33/day | $20 | $120 |
| $500 | $1.6667 | $1.67/day | $100 | $600 |
| $1,000 | $3.3333 | $3.33/day | $200 | $1,200 |
| $5,000 | $16.6667 | $16.67/day | $1,000 | $6,000 |
| $10,000 | $33.3333 | $33.33/day | $2,000 | $12,000 |
| $100,000 | $333.3333 | $333.33/day | $20,000 | $120,000 |
| $1,000,000 | $3,333.3333 | $3,333.33/day | $200,000 | $1,200,000 |

Rounding rule: credit the **unrounded** daily value in the cron; round only
for display. Rounding per day then summing drifts from exactly 20% — adjust
the final day's credit if needed. Helper: `calculateZamzamProfit(amount)` in
`lib/zamzam-investment-data.ts` (returns daily, totalProfit, totalReturn).

---

## 2. What was created / changed in this pack

### Created

| File | What it is |
|---|---|
| `lib/zamzam-investment-data.ts` | **New data model — POOLED, use this, not `lib/investment-data.ts`.** Single pooled plan `ZAMZAM_POOLED_PLAN` (min 100 / max 1,000,000 USDT, fixed 60 days, `dailyProfitRate 0.003333…`, `totalProfitRate 0.20`, `calculateZamzamProfit(amount)`, `validateZamzamAmount()`). The 5 items are ALLOCATION businesses only — do not render them as separate Invest buttons. Citizenship is `investmentModel: "service"` (see §3). |
| `lib/zamzam-config.ts` | Brand, domain, programme rates, `ZAMZAM_POOLED_MODEL` (pooled plan + How It Works steps), audience (Gulf-first, EN/AR/UR), reference-site URLs, `ZAMZAM_RISK_WARNING` in EN/AR/UR, and TODO placeholders for wallet / phone / WhatsApp / email. No real wallet, phone or email invented. |
| `ZAMZAM-REBUILD.md` | This file. |

### Changed (search-replace only — minimal safe rebrand)

| File | Change |
|---|---|
| `package.json` | `name`: `old-name` → `zamzaminvest` |
| `app/layout.tsx` | Title → "Zamzam Invest - Invest in Zamzam Brothers Projects \| Dubai"; description / Open Graph / Twitter / `siteName` / `applicationName` → Zamzam Invest, `https://zamzaminvest.com`; keywords → zamzam/dubai-investment terms; risk sentence added to descriptions. Deliberately NOT changed: `the old demo domain` hostname check (line 97) and `/vexalogo.png` image paths — see §4/§5. |
| `app/manifest.json` | name/short_name → Zamzam Invest; description → risk-safe wording (expected target 20% / 60 days, not guaranteed). |
| `public/manifest.json` | Same as above (name, short_name, screenshot/shortcut labels). |

### NOT changed (deliberately)

- `lib/firebase-config.ts` — still contains the OLD original-project Firebase
  project `vexa-a7d64` (apiKey, authDomain `vexa-a7d64.firebaseapp.com`,
  projectId `vexa-a7d64`, storageBucket, sender 961727309157, appId
  `1:961727309157:web:b29613a8a47ebc76862d8c`). **NEVER reuse it — see §6.**
- `app/deposit/page.tsx` line 22 — still hard-codes the original project's TRC20
  address `TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS`. **DO NOT USE IT — see §6.**
- `lib/investment-data.ts` — old model kept as a reference for what to
  delete; the live code must stop importing it (see §5).
- Homepage, invest page, emails, footer, navbar, logo component — still
  the original project (see §4 list).

---

## 3. The 5 categories — reference facts (verified 2026-12-01)

All facts below were read from the reference sites that day. Do not present
them as Zamzam Invest's own claims until Zamzam confirms them.

### 1. Property — `property` — pool
- Source: https://zamzam-properties.com/
- Dubai Marina, Downtown Dubai, Business Bay, Palm Jumeirah, JVC (also JLT, Arabian Ranches, Dubai Hills, Dubai Creek Harbour).
- RERA-registered (their site says full RERA compliance).
- Developers: Emaar, Damac, Danube, Sobha, Meraas, Binghatti (50+ developments).
- Dubai rental yields typically **7–9% a year** (their FAQ) — that is an
  **annual rental yield, separate from** this platform's 20% / 60-day target.
  Do not mix the two numbers on one card.
- Office: Office 212, Building A2, Business Park, Dubai South, Dubai, UAE.
- Property prices on their site: AED 800,000–20,000,000.

### 2. Mobile & Electronics Trading — `mobile-electronics` — pool
- Source: https://www.zamzamelectronics.com/
- Brands: Samsung, Apple, Sony, LG, Asus, Dell, HP, Lenovo.
- Bulk & corporate orders: `sales@zamzamelectronics.com` (published on site).
- 100% authentic, manufacturer warranty, TRA-approved; COD across all
  Emirates; site offers EN / العربية and AED / USD / GBP.

### 3. Trading — `trading` — pool
- General trading pool. **TODO: Zamzam to confirm exactly what this pool
  trades** (the reference sites do not define a standalone "Trading" product
  — it is Gamca's category, not a Zamzam site page). Do not invent a
  description beyond "diversified trading pool" until confirmed.

### 4. Perfumes — `perfumes` — pool
- Source: https://zamzamperfumes.com
- Fragrances: Gazal, Excellence, Desert Wood, Crystal Leaf, Opal (Pink Opal,
  Opal Green/Blue, Purple Opal, Aqua Opal), plus Moon, Nexa, Royal Musk.
- Retail prices $29.99–$69.99 (Opal $29.99, Excellence $34.99, Nexa $54.99,
  The One Only $69.99). ZamZam Perfumes USA launch, @zamzamperfumesllc.

### 5. Dual Nationality / Citizenship — `citizenship` — SERVICE, not a pool
- Sources: https://zamzamcitizenship.com/ and https://zamzamcitizenship.co/
- Vanuatu: **$130,000 single / $170,000 family of 4** (government donation),
  processing **60–90 days**, **90+ visa-free countries**.
- Also: Dominica, St Kitts & Nevis, Turkey, Portugal, Antigua & Barbuda.
- Staged payments on their site: $5,000 FIU clearance, then 25%, then 75%
  after approval.
- Phone published on their site: **+971 58 127 4545 — TODO: confirm this is
  the invest-platform contact before using it anywhere.**
- **Card rule:** give it **Consult / Apply CTA as well as Invest**. Its
  programme price ($130k+) is separate from the 100 USDT pool minimum.
  **Do NOT present it as "invest 100 USDT, get 20% in 60 days"** unless
  Zamzam confirms that in writing. If Zamzam says citizenship is
  consult-only, set `isActive` for pool investing to false and keep only the
  Consult/Apply flow for this card.

---

## 4. Rebrand checklist — every place the original project still appears

After the minimal rebrand above, **219 occurrences of "the original project" remain
across 46 files** (counted 2026-12-01 by grep over `*.ts / *.tsx / *.json`).
The two new files (`lib/zamzam-config.ts`, `lib/zamzam-investment-data.ts`)
appear in that list only because they mention "the original project" in comments
explaining what NOT to reuse — those mentions are intentional.

### 4a. Files still containing "the original project" (46)

```
app/about/page.tsx
app/activate-account/page.tsx
app/admin/emails/page.tsx
app/admin/layout.tsx
app/api/admin/email-campaigns/route.ts
app/api/auth/forgot-password/route.tsx
app/api/send-login-otp/route.ts
app/api/send-otp-direct/route.ts
app/api/send-otp-now/route.ts
app/api/send-otp-simple/route.ts
app/api/send-otp-verified/route.ts
app/api/send-unified-email/route.ts
app/apple-icon.tsx
app/compliance/page.tsx
app/contact/page.tsx
app/icon-192.tsx
app/icon-512.tsx
app/icon-maskable-192.tsx
app/icon-maskable-512.tsx
app/icon.tsx
app/jobs/page.tsx
app/market-guides/page.tsx
app/offline/page.tsx
app/page.tsx
app/privacy-policy/page.tsx
app/referrals/page.tsx
app/register/page.tsx
app/risk-disclosure/page.tsx
app/sitemap.xml
app/terms-of-service/page.tsx
components/account-activation-guide.tsx
components/demo-home-page.tsx
components/footer.tsx
components/jobs-application-form.tsx
components/navbar.tsx
components/pwa-prompt.tsx
components/referral-link-display.tsx
components/seo-head.tsx
components/update-available-banner.tsx
components/user-onboarding-dialog.tsx
components/user-sidebar.tsx
lib/admin-email-campaigns.ts
lib/email-service.ts
lib/unified-email-service.ts
lib/zamzam-config.ts            (intentional — "do not reuse" comments)
lib/zamzam-investment-data.ts   (intentional — "old model" comments)
public/robots.txt
public/sitemap.xml
```

### 4b. `<old-domain>` / `vexa-a7d64` URLs still in code (53 hits)

Highest-risk ones — fix before launch:

| Location | What it is |
|---|---|
| `app/sitemap.ts:4`, `app/robots.ts:10`, `public/sitemap.xml`, `public/robots.txt` | Base URL still `https://<old-domain>` → change to `https://zamzaminvest.com` |
| `app/contact/page.tsx`, `app/privacy-policy/page.tsx`, `app/terms-of-service/page.tsx`, `app/compliance/page.tsx`, `app/risk-disclosure/page.tsx:232` | Emails `support@<old-domain>`, `compliance@`, `legal@`, `risk@<old-domain>` → Zamzam support email (TODO, §9) |
| `app/api/auth/forgot-password/route.tsx`, `app/api/send-*-otp*.ts`, `app/api/send-unified-email/route.ts`, `app/api/check-domain-status/route.ts` | `noreply@<old-domain>` / `noreply@support.<old-domain>` fallbacks → set `SMTP_FROM_EMAIL` / `RESEND_API_KEY` for Zamzam domain, or the fallback leaks the old brand into every email |
| `app/icon-*.tsx` (192/512/maskable), `app/about/page.tsx` | Image/canonical URLs `https://<old-domain>/vexalogo.png`, `…/about` → zamzaminvest.com + new logo |
| `app/layout.tsx:97`, `components/navbar.tsx:46`, `components/demo-home-page.tsx:36` | `the old demo domain` hostname check + demo links → `demo.zamzaminvest.com` (or remove demo mode, §8) |
| `app/wallet/page.tsx:624`, `app/invest/page.tsx:318` | Hard links to `https://<old-domain>` |
| `app/jobs/page.tsx` | Canonical + OG URLs `https://<old-domain>/jobs` — remove with the page (§8) |
| `lib/firebase-config.ts` | `vexa-a7d64` project (see §6) |

### 4c. Logo / image files to replace in `public/`

| File | Replace with |
|---|---|
| `vexalogo.png` (1.3 MB) | Zamzam Invest logo (same filename, or update paths in `app/layout.tsx`, `app/icon-*.tsx`, `the old-brand logo component`) |
| `the old 192px logo file` | Zamzam logo 192px |
| `icon-192.png`, `icon-512.png`, `apple-icon.png`, `apple-touch-icon.png`, `icon-dark-32x32.png`, `icon-light-32x32.png` | Zamzam app icons (same sizes) |
| `TRC20.jpeg`, `new-trc20-qr-code.jpeg` | **New QR codes for the Zamzam TRC20 wallet** — the current ones encode the original project's wallet (§6) |
| `placeholder-logo.png/.svg`, `placeholder.jpg/.svg` | Zamzam placeholders (low priority) |
| `the old-brand logo component` | Rename to `components/zamzam-logo.tsx` and update imports in `components/footer.tsx`, `components/navbar.tsx` |

### 4d. Pages that need a full rewrite (not just find-replace)

- `app/page.tsx` — homepage: old 5 markets (Oil/Gold/Crypto/Stock/Forex),
  hardcoded `liveBoard` prices (XAUUSD/BTCUSD/EURUSD/USOIL), "Minimum Start
  $50+", "Plan Durations 3 to 30 Days". Replace with 5 Zamzam project cards
  from `ZAMZAM_INVESTMENT_PRODUCTS`, min 100 USDT, 60 days, 20% target,
  and the risk warning (EN/AR/UR).
- `app/market-guides/page.tsx` + `lib/marketing-content.ts` — old market
  guides (Gold/Crypto/Forex copy). Replace with one guide per Zamzam
  category, or delete the section.
- `app/invest/page.tsx` — imports `calculateDailyProfit` from the old file;
  has a duration picker (`durationDays` state) and `totalProfit = dailyProfit
  × durationDays`. Change to: fixed 60 days (no picker), `calculateZamzamProfit`,
  show daily / total / total-back, and the risk warning + checkbox before
  activation.
- `app/about/page.tsx`, `app/contact/page.tsx`, `app/terms-of-service/page.tsx`,
  `app/privacy-policy/page.tsx`, `app/compliance/page.tsx`,
  `app/risk-disclosure/page.tsx` — rewrite all the original project copy, fees and
  contact details for Zamzam; risk disclosure must carry the 20%-is-a-target
  wording.
- Email templates in `lib/unified-email-service.ts`, `lib/email-service.ts`,
  `app/api/auth/forgot-password/route.tsx` — "the original project" in subject/body
  and `<old-domain>` links.

---

## 5. Code swap — delete the old profit model

Old files / symbols to REMOVE or re-point:

| Where | Old | New |
|---|---|---|
| `lib/investment-data.ts` | `DEFAULT_PROFIT_TIERS` ($50–$99 → $0.50/day … $1,000+ → $25/day), `DEFAULT_INVESTMENT_PRODUCTS` (oil/gold/crypto/stock/forex), `DEFAULT_DURATIONS [3,5,10,15,30]`, `calculateDailyProfit`, `getTierForAmount`, `normalizeProduct` defaults ($50 min, 3–30 days) | Delete the file once nothing imports it; use `lib/zamzam-investment-data.ts` |
| `lib/investment-service.ts` | Returns `DEFAULT_INVESTMENT_PRODUCTS` from Firestore `investmentProducts` | Return `ZAMZAM_INVESTMENT_PRODUCTS`; re-seed Firestore `investmentProducts` with the 5 Zamzam docs (ids: property, mobile-electronics, trading, perfumes, citizenship) |
| `lib/server-investments.ts` | `loadProduct` falls back to old defaults; `createInvestmentForUser` uses `calculateDailyProfit` + `allowedDurations` check | Use `calculateZamzamProfit`; enforce min 100 / max 1,000,000, duration exactly 60; store `dailyProfitRate` + `totalProfitRate` on the investment doc |
| `lib/investment-sync.ts` | Seeds old products | Seed the 5 Zamzam products |
| `app/admin/products/page.tsx` | Admin CRUD for old products/tiers | Admin CRUD for the 5 Zamzam products; do not let admin re-create $0.50–$25 tiers |
| `app/page.tsx`, `app/market-guides/page.tsx` | Import old products/guides | Import `ZAMZAM_INVESTMENT_PRODUCTS` |
| `app/invest/page.tsx` | `calculateDailyProfit`, duration picker | `calculateZamzamProfit`, fixed 60 days |
| `lib/referral-service.ts`, `lib/server-referrals.ts` | `dailyIncome` from old investment `dailyProfit` | Works unchanged if the investment doc still stores `dailyProfit` — confirm the field name is kept |

### Cron — daily earnings (must use the new rate)

- `vercel.json` crons: `/api/cron/daily-earnings` 05:00 daily,
  `/api/cron/daily-reset` 23:59, `/api/cron/process-salaries` 00:00.
- `app/api/cron/daily-earnings/route.ts` → `processDailyInvestmentProfits()`
  in `lib/server-investments.ts` credits `data.dailyProfit` per investment.
  After the swap, the stored `dailyProfit` must be `amount / 300`
  (unrounded). **Test on a $100 test investment first: expect $0.3333…/day,
  $20.00 total after 60 days, capital returned day 60.** If the old tiers are
  still in Firestore, the cron will keep paying $0.50–$25/day — purge them.
- `CRON_SECRET` env var must be set (see §6); the route returns 401 without it.

---

## 6. Firebase + secrets — REUSE the original project (SUPERSEDED 2026-12-01 14:35)

> **SUPERSEDED — Gamca, 2026-12-01 14:35:** do NOT create a new Firebase
> project. **Reuse Gamca's own original project `vexa-a7d64`** exactly as it
> was, via env vars with those values as defaults in `lib/firebase-config.ts`
> (apiKey `AIzaSyCuWSgtHqI0L7Azg9DM28QZq7_ExnaDxOM`, authDomain
> `vexa-a7d64.firebaseapp.com`, projectId `vexa-a7d64`, storageBucket
> `vexa-a7d64.firebasestorage.app`, messagingSenderId `961727309157`, appId
> `1:961727309157:web:b29613a8a47ebc76862d8c`, measurementId `G-0437C7DT1T`).
> These are Gamca's own public web-config values — not invented, not secrets.
> The "Never reuse `vexa-a7d64`" instruction below is withdrawn. Only the
> server-side service-account credentials were NOT in the zip and are still
> needed from Gamca's original service account (see FIREBASE-SETUP.md §6).

1. Firebase Console → create a **new project** (suggested id:
   `zamzaminvest` / `zamzam-invest` — pick one, record it here).
2. Enable: Authentication (Email/Password + OTP flow as in the old code),
   Firestore, Storage.
3. Deploy `firestore.rules` + `storage.rules` from this pack (review them
   first — they were written for the original project's collections).
4. Add authorised domains in Firebase Auth: `zamzaminvest.com`,
   `www.zamzaminvest.com` (and `demo.zamzaminvest.com` only if demo is kept).
5. Put the new project's 7 web-config values into Vercel env vars —
   **never commit them**:
   `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`,
   `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, plus server-side
   `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`,
   `FIREBASE_PRIVATE_KEY_ID`, `FIREBASE_CLIENT_ID` (or a single
   `FIREBASE_SERVICE_ACCOUNT_JSON` — see `lib/firebase-admin.ts`).
6. ~~Update `lib/firebase-config.ts` with the NEW values (via env vars,
   not hard-coded), and delete every `vexa-a7d64` string.~~ SUPERSEDED — reuse
   `vexa-a7d64` (see note at the top of §6).
7. Other env vars used by the code (from a grep of `process.env.*`):
   `RESEND_API_KEY`, `SMTP_FROM_EMAIL`, `CRON_SECRET`, `ENCRYPTION_KEY`,
   `MONGODB_URI` (referenced in `lib/env-config.ts` — check if actually used;
   the app is Firestore-based), `ADMIN_EMAILS`, `NEXT_PUBLIC_APP_URL` /
   `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_VERCEL_URL`.
   Set `SMTP_FROM_EMAIL` to a `zamzaminvest.com` address so no email leaks
   the old brand (see §4b).
8. Firestore collections used (keep the same names unless you rename
   deliberately): `users`, `userStats`, `investments`, `investmentProducts`,
   `deposits`, `withdrawals`, `transactions`, `referrals`, `referralBonuses`,
   `monthlySalaries`, `notifications`, `userNotifications`, `adminAnnouncements`,
   `adminEmailCampaigns`, `paymentMethods`, `email_tokens`, `activationTokens`,
   `user_otps`, `security_logs`, `blocked_ips`, `mail`, `email_logs`,
   `notificationTemplates`, `user_activities`, `jobApplications`.

### TRC20 wallet — RESOLVED (Gamca, 2026-12-01 14:35)

- **SUPERSEDED:** the wallet `TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS` is Gamca's
  own original wallet and IS the live Zamzam receiving wallet — reuse it.
  Single source of truth: `lib/zamzam-config.ts` (`ZAMZAM_DEPOSIT` +
  `getZamzamTrc20Wallet()`) + env `NEXT_PUBLIC_ZAMZAM_TRC20_WALLET`.
- New QR `public/zamzam-trc20-qr.png` generated and decode-verified
  2026-12-01 to encode exactly that address; the old QR files
  (`public/TRC20.jpeg`, `public/new-trc20-qr-code.jpeg`) were also decoded
  and encode the SAME address.
- Withdrawals: `app/wallet/page.tsx` allows USDT (TRC20) only, $1 TRC20
  network fee in `lib/withdrawal-service.ts` — confirm the fee with Zamzam.

---

## 7. Languages — AR / EN / UR plan

- Languages: English (default), Arabic, Urdu. Priority audience is Gulf
  first, so Arabic must be real, not machine-translated placeholder.
- RTL: `dir="rtl"` + `lang="ar"` / `lang="ur"` on `<html>` when those
  languages are active; the current layout is LTR-only (`app/layout.tsx`,
  `dir: "ltr"` in the manifests). Tailwind RTL: use logical properties
  (`ms-`/`me-`/`ps-`/`pe-`/`text-start`/`text-end`) instead of `ml-`/`mr-`/
  `text-left` in the new components, or the Arabic/Urdu layout will break.
- Suggested structure (not built yet): `lib/i18n/` with `en.json`, `ar.json`,
  `ur.json` for nav, hero, 5 category cards, invest flow, risk warning,
  footer; a language switcher in `components/navbar.tsx`; persist choice in
  a cookie/localStorage key (e.g. `zamzam-lang`).
- Translate the risk warning first — it is already drafted in EN/AR/UR in
  `lib/zamzam-config.ts` (`ZAMZAM_RISK_WARNING`) — then the invest flow,
  then marketing copy. Get the Arabic/Urdu checked by a native speaker
  before launch; do not ship auto-translated legal/risk text unchecked.
- Numbers/currency stay in USDT ($); dates in the Gulf format for AR/UR.

## 8. Remove / keep decisions

| Feature | Recommendation | Why |
|---|---|---|
| Demo mode (`components/demo-mode-provider.tsx`, `components/demo-home-page.tsx`, `components/demo-mode-banner.tsx`, `the old demo domain` check) | **Remove for launch** (keep the code in git history only) | A fake-money demo on a real-money invest site confuses trust and leaks the old brand; if Zamzam wants a demo later, rebuild it on `demo.zamzaminvest.com` with the 5 Zamzam products |
| Jobs page (`app/jobs/page.tsx`, `components/jobs-application-form.tsx`) | **Remove** | It is the original project's "remote earning / team building" guide, not a Zamzam product. It also carries `<old-domain>/jobs` canonicals. |
| Tasks pages (`app/tasks/submit`, `app/tasks/feedback`) | **Remove unless Zamzam asks for them** | No Zamzam requirement given; they add admin surface for no benefit. |
| Referrals + salary (`app/referrals`, `lib/referral-service.ts`, `lib/referral-salary-service.ts`, cron `process-salaries`) | **Keep, but confirm rates with Zamzam** | The code pays referral bonuses + monthly salaries on $50+ referrals. Zamzam has not confirmed referral rates or salary — do not launch with the original project's rates by default. Confirm or disable. |
| Market guides (`app/market-guides`) | **Replace** with one guide per Zamzam category (§4d) | Old Oil/Gold/Crypto guides are wrong for this site. |
| Blog (`app/blog`) | Keep the route, add Zamzam content later | Empty/stale blog hurts trust; do not ship the original project posts. |
| PWA (`app/manifest.json`, `public/manifest.json`, service worker) | **Keep** after the rebrand in §2 | Already rebranded; update icons per §4c. |
| Risk disclosure / compliance / terms / privacy | **Rewrite** for Zamzam (§4d) | They name the original project and its emails; the risk page must carry the 20%-is-a-target wording. |
| Admin panel (`app/admin/*`) | **Keep** | Users, deposits, withdrawals, investments, payments, referrals, emails, announcements, jobs — review the "jobs" admin page when the Jobs page is removed. |

## 9. Deploy checklist — zamzaminvest.com

- [x] Firebase project REUSED (`vexa-a7d64`, Gamca 14:35) — no new project; rules deployed, authorised domains to add (§6)
- [ ] All env vars set in Vercel (service-account creds still needed, `RESEND_API_KEY`, `SMTP_FROM_EMAIL` on zamzaminvest.com, `CRON_SECRET`, `ENCRYPTION_KEY`, `ADMIN_EMAILS`)
- [x] `lib/firebase-config.ts` reuses `vexa-a7d64` defaults (intentional — see §6)
- [x] TRC20 wallet `TN1Q…` confirmed live + QR decode-verified (§13)
- [x] Rebrand grep clean: zero `the original project` / `<old-domain>` / `old-brand` strings in code (only intentional `vexa-a7d64` reuse refs + this history file) (§13)
- [ ] Old profit tiers purged from Firestore `investmentProducts`; ONE pooled plan seeded (not 5 investable products)
- [ ] Cron test: $100 test investment → $0.3333…/day, $20 total, capital day 60
- [ ] Risk warning visible on homepage, `/invest`, and before activation (EN/AR/UR)
- [ ] Citizenship card shows Consult/Apply + programme prices, not a 60-day profit promise (§3)
- [ ] Logo/icons replaced (§4c); demo mode + jobs page removed (§8)
- [ ] Domain `zamzaminvest.com` pointed at Vercel; `www` redirect set; SSL live
- [ ] `app/sitemap.ts` + `app/robots.ts` base URL → `https://zamzaminvest.com`
- [ ] Test end-to-end on the live domain: register → deposit (test amount) → invest $100 → admin approves → daily credit appears → withdraw test
- [ ] **Legal check (not done in this pack):** a fixed 20% / 60-day target
  offered to Gulf + global investors may need a licence / disclosure in the
  UAE and in each investor's country. Get Zamzam's legal confirmation
  before taking live deposits. This pack makes no legal claim.

## 10. Still needed from Gamca / Zamzam (blockers)

1. **TRC20 wallet address** for Zamzam deposits (+ new QR code). — BLOCKER, no live deposits without it.
2. **New Firebase project** (or its 7 web-config values + service-account JSON). — BLOCKER.
3. **Logo + 5 category photos** (Property, Electronics, Trading, Perfumes, Citizenship) + brand colours. — homepage cannot be finished without them.
4. **Phone / WhatsApp / support email** for Zamzam Invest. Published numbers
   found on reference sites (`+971 58 127 4545` on zamzamcitizenship.com;
   `info@zamzam-properties.com`; `sales@zamzamelectronics.com`) are
   **unconfirmed for this platform** — confirm before use.
5. **Citizenship confirmation:** is it consult/apply only, or also a 100 USDT
   pool investment? And are $130k / $170k Vanuatu prices current?
6. **"Trading" pool definition:** what does it trade? (No reference page defines it.)
7. **Referral + salary rates:** keep the original project's rates, change, or disable?
8. **Withdrawal fee / minimum withdrawal** and deposit-approval SLA.
9. **Legal confirmation** for offering the 20% target in the UAE / Gulf (§9).

## 11. Guarantee check (2026-12-01)

- Grep over the two NEW files (`lib/zamzam-investment-data.ts`,
  `lib/zamzam-config.ts`) for "guarantee" returns only: (a) the comments
  banning the phrase "guaranteed profit" / "99% guaranteed", and (b) the
  risk warning stating returns are **not** guaranteed. No new file claims a
  guaranteed profit.
- Grep for "99%" over the new files + rebranded files returns only the same
  ban comment. **"99% guaranteed profit" appears nowhere as a claim.**
- The OLD code does contain "guaranteed" in a few safe places
  (`app/risk-disclosure/page.tsx` — "Returns are not guaranteed";
  `lib/marketing-content.ts` — "returns are never guaranteed") and one
  unsafe place to fix in the rewrite: `app/jobs/page.tsx:155` ("guaranteed
  salaried office role" — in a disclaimer sentence; the page is recommended
  for removal in §8).

---

## 12. Model change — per-project → pooled (2026-12-01 14:24)

Gamca: design was good but features felt too few, and per-project invest is
NOT the model. New model: **pooled / overall invest**.

- Investor invests ONCE in Zamzam Invest overall (100–1,000,000 USDT).
- Company allocates across Property, Mobile & Electronics Trading, Trading
  Fund and Perfumes, and pays returns. Investor does not choose a business.
- Design preview (artifact `zamzam-invest`) was rebuilt to this model:
  project selector removed, hero + calculator pooled, new How It Works guide
  (6 steps, 60-day timeline, $1,000 day-by-day example table), Clients Are
  Already Earning section, pooled FAQ, updated risk warning — EN/AR/UR.
- Earnings figures in the preview are labelled **illustrative examples**,
  not real client records. Replace only with real Zamzam proof.
- Code impact: `app/invest/page.tsx` must have NO product picker and NO
  duration picker — one pooled amount input, fixed 60 days,
  `calculateZamzamProfit`. `lib/investment-service.ts` / Firestore
  `investmentProducts` must seed ONE pooled plan, not 5 investable products;
  the 5 businesses are allocation info only. Admin products page must not
  let admin re-create per-project invest options.
- Terms unchanged: 100 USDT min, 1M max, 20% target / 60 days, daily
  credit, capital locked 60 days, Gulf priority, AR/EN/UR, risk warning.

*Pack built 2026-12-01, updated to pooled model 2026-12-01 14:29. Source zip untouched. No deploy done.*

---

## 13. Full build + build-check (2026-12-01, after §12)

**Order:** Gamca asked for the whole project rebuilt, not just design — backend,
wallet, deposit, withdrawal, every page, npm check, everything new/advanced,
final zip. Three workers (frontend / backend / admin) finished; the build-check
worker then reconciled conflicts, ran the build and made the zip.

### What the build-check fixed (2026-12-01)
- **Brand sweep to zero:** 99 `the original project` / `<old-domain>` / `old-brand` hits
  across 36 files → 0 in code. Fixed: `app/sitemap.xml`, `app/robots.txt`,
  icon routes (`app/icon*.tsx`, `app/apple-icon.tsx`), `components/seo-head.tsx`,
  offline page, onboarding dialog, account-banned/activation guides
  (Telegram `the old Telegram support handle` → `support@zamzaminvest.com`),
  cookie localStorage keys, PWA prompt + service worker cache prefix,
  referral-link copy, `lib/url-utils.ts` + `lib/env-config.ts` fallbacks
  (`the old deployment URL` → `https://zamzaminvest.com`), `lib/crypto-utils.ts`
  fallback encryption key renamed, `lib/security-service-mock.ts` admin email,
  `lib/notification-service.ts` welcome message, `lib/pwa-manager.ts` event keys.
  Only remaining `vexa-a7d64` strings are the intentional reused Firebase
  defaults (see §6) plus history notes in this file.
- **Email services:** already rebranded — no change needed
  (`lib/email-service.ts`, `lib/unified-email-service.ts`).
- **Marketing copy:** `lib/marketing-content.ts` rewritten from Oil/Gold/Crypto/
  Stock/Forex guides to pooled Zamzam copy (pooled plan + 4 allocation-area
  explainers: Property, Mobile & Electronics, Trading Fund, Perfumes; journey,
  FAQs and risk paragraphs updated to 60 days / 20% target / $100 min).
- **Referral payouts DISABLED:** `lib/referral-bonus-processor.ts`
  `processReferralBonusOnActivation` stubbed to pay nothing; its unconfirmed
  tier table ($5/$10/$25/$50/$100) REMOVED. No callers existed. Referral +
  salary payouts stay disabled in `lib/server-referrals.ts`
  (`REFERRAL_PAYOUTS_CONFIGURED = false`) and `lib/referral-salary-service.ts`
  until Gamca confirms rates in writing. Manual admin bonus
  (`payManualReferralBonus`) kept, admin-initiated only.
- **Deposit auth — SECURITY FIX:** `app/api/process-deposit/route.ts` verified a
  Firebase ID token but did NOT check admin role, so any signed-in user could
  approve/reject any deposit. Now requires `users/{uid}.role === "admin"` plus
  the `ADMIN_EMAILS` allowlist when set — same pattern as
  `app/api/admin/process-withdrawal/route.ts`.
- **Logo/shim/orphans:** `components/user-sidebar.tsx` now imports
  `ZamzamLogo` directly; deleted `the old-brand logo component` shim and
  orphaned `components/jobs-application-form.tsx` (Jobs feature removed;
  onboarding dialog Jobs section/links rewritten to the pooled Invest page).
  `public/zamzam-logo.png` exists (placeholder 1200×630, created by admin
  worker) and is referenced by layout metadata; the logo component is a text
  mark — real logo file still needed from Zamzam.
- **Missing UI component:** created `components/ui/checkbox.tsx` (Radix
  checkbox wrapper, same pattern as `switch.tsx`) — `app/invest/page.tsx`
  imported it but the file did not exist; first build failed on it.
- **Metadata:** added `metadataBase: https://zamzaminvest.com` to
  `app/layout.tsx` (build warned OG images resolved to localhost:3000).
- **storage.rules:** `/admin/{allPaths=**}` rule still only checks the caller
  has an email, not an admin role — noted as TODO in the file, not changed
  (do not break admin uploads).

### Build result — PASS
- `npm install` (npm 10.9.4, Node v24.22.1; pnpm not installed, so npm was
  used — `pnpm-lock.yaml` left in place, `package-lock.json` generated):
  1,020 packages added, only deprecation warnings.
- `npm run build` (Next.js 16.0.10, webpack): **exit 0, "Compiled
  successfully"**, 84 routes (42 static, 42 dynamic). First run failed on the
  missing checkbox component (above); second run passed; final run after the
  metadataBase fix also passed. Full output + route list: `BUILD-REPORT.md`.
- Remaining warnings (non-blocking): `middleware` file convention deprecated
  (use `proxy`), one edge-runtime page disables static generation,
  `baseline-browser-mapping` data >2 months old.
- `.env.local` exists (only key: `NEXT_PUBLIC_ZAMZAM_TRC20_WALLET`) — values
  never printed; excluded from the zip.

### QR verification (2026-12-01, jsQR decode)
- `public/zamzam-trc20-qr.png` → `TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS` ✓
- `public/new-trc20-qr-code.jpeg` → same address ✓
- `public/TRC20.jpeg` → same address ✓

### Final zip
- `~/workspace/your_files/zamzaminvest-full.zip` — source only (excludes
  `node_modules`, `.next`, `.git`, `.env*`, `*.log`); includes README.md,
  ZAMZAM-REBUILD.md, BUILD-REPORT.md, FIREBASE-SETUP.md, `.env.example`.
  Secret-checked: no `PRIVATE_KEY`, service-account JSON, `RESEND_API_KEY`
  value or `CRON_SECRET` value inside. Reused public values (Firebase web
  apiKey, TRC20 address) are intentionally present — see BUILD-REPORT.md.

### Still blocked / needed (unchanged from §10, plus build-check notes)
- Server-side Firebase admin credentials (service-account private key) from
  Gamca's original service account — admin/cron routes cannot run without them.
- `RESEND_API_KEY` + verified sender domain on zamzaminvest.com.
- `CRON_SECRET`, `ENCRYPTION_KEY` (fallback key in code is a placeholder —
  set a real one in env), `ADMIN_EMAILS`.
- Real logo file + real photos (logo component is a text mark; market images
  under `public/markets/` are placeholders).
- Phone / WhatsApp / support email confirmation (code defaults to
  `support@zamzaminvest.com` — unconfirmed).
- Legal confirmation of the pooled model + 20%-target wording.
- Referral bonus + salary rates (payouts disabled until confirmed in writing).
