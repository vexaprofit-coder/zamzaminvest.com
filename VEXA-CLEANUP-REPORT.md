# Vexa Cleanup — Inventory Report

Date: 2026-12-02. Repo: `~/workspace/zamzaminvest/` (Zamzam Invest, Next.js + Firebase).
Scope: remove every leftover from the old brand project that is no longer needed.
NEVER touched: Firebase project `vexa-a7d64`, TRC20 wallet `TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS`,
pooled model + 4 tiers, referral 5/2/1%, chat, email system, deposit/withdrawal/investment/cron logic,
Firestore rules, env var names, new gold-Z logo, `public/business/*.webp`.

## 1. `vexa` grep — 89 hits (case-insensitive, excl. node_modules/.next/.git)

**Code hits — ALL intentional `vexa-a7d64` reuse refs (KEEP, do not touch):**
- `lib/firebase-config.ts:30-32,42` — project id / authDomain / storageBucket defaults (Gamca's own project, cannot be renamed).
- `lib/firebase.ts:24`, `lib/firebase-admin.ts:8`, `app/api/health/route.ts:44` — comments noting the reused defaults.
- `app/admin/page.tsx:27,33,313` — `FIREBASE_PROJECT_ID` env fallback `"vexa-a7d64"` + explanatory comment.
- Zero old-domain / old demo-domain / `vexalogo` strings anywhere in `app/`, `components/`, `lib/`.

**Docs hits — scrubbed 2026-12-02 (user confirmed the old domain has no use anywhere):**
- `ZAMZAM-REBUILD.md`, `BUILD-REPORT.md`, `FIREBASE-SETUP.md`, `README.md`, `.env.example`
  — all describe the reuse decision ("reuse Gamca's own original project vexa-a7d64", 2026-12-01 14:35)
  and the rebuild history. `ZAMZAM-REBUILD.md` and `BUILD-REPORT.md` were scrubbed of the old brand
  name/domain in this pass (old-domain strings replaced with "the old domain" / "the original project"
  placeholders); remaining `vexa` hits in docs are the intentional `vexa-a7d64` reuse refs only.

## 2. Vexa-era public/ files

| File | Referenced anywhere? | Verdict |
|---|---|---|
| `public/vexalogo.png` | No | DELETE (binary — browser delete follow-up) |
| `public/<old-brand>-logo-192.png` | No | DELETE (binary — browser delete follow-up) |
| `public/placeholder-logo.png`, `public/placeholder-logo.svg` | No | DELETE (binary — browser delete follow-up) |
| `public/placeholder-user.jpg` | No | DELETE (binary — browser delete follow-up) |
| `public/placeholder.jpg` | No | DELETE (binary — browser delete follow-up) |
| `public/placeholder.svg` | **Yes** — fallback `src` in `app/admin/deposits`, `components/profile-picture-upload`, `components/file-upload`, `components/image-gallery` | **KEEP** |
| `public/icon.svg` | No (generic black/white SVG, not referenced by layout/manifest) | DELETE (binary — browser delete follow-up) |
| `public/browserconfig.xml` | No; references `/mstile-*.png` files that do not exist, TileColor `#2563eb` (old blue) | DELETE (text — goes in push) |
| `public/TRC20.jpeg`, `public/new-trc20-qr-code.jpeg` | No code refs; verified 2026-12-01 to decode to the correct wallet `TN1Q…` — valid backups only; live QR is `public/zamzam-trc20-qr.png` | DELETE (binary — browser delete follow-up) |
| `public/markets/*.jpg` (9: apple, crypto, forex, gas, gold, mining, oil, stock, tesla) | No — `lib/marketing-content.ts` referenced `/markets/property.jpg` etc., which never existed; nothing references the 9 real files | DELETE (binary — browser delete follow-up) |
| `public/zamzam-logo.png/.webp`, `public/business/*.webp`, `public/dubai-hero.jpg`, `public/zamzam-trc20-qr.png`, icons, `manifest.json`, `robots.txt`, `sitemap.xml`, `service-worker.js` | Yes / live | **KEEP** |

## 3. Dead code — old model

- **5 old markets (Oil, Gold, Crypto, Stock, Forex), durations 3/5/10/15/30, fixed $0.50–$25/day:** already deleted in the rebuild. Only history comments remain (`lib/zamzam-investment-data.ts:11`, `lib/investment-data.ts` header, `lib/marketing-content.ts:8-9`). `calculateZamzamProfit` is tier-based (verified). No live code path uses them.
- **Demo mode:** fully gone — no `components/demo-*.tsx`, no old demo-domain check, no demo route. (`lib/referral-service.ts:231-232` "Demo Plan" string lives only inside the dead `processReferralBonus` body — removed with it.)
- **Jobs page:** gone (`app/jobs` does not exist).
- **Monthly salary system:** DISABLED at payout level — no cron entry in `vercel.json`, `process-salaries` route early-returns, `REFERRAL_PAYOUTS_CONFIGURED = false`. BUT still referenced by live referral stats (`lib/referral-service.ts:474` `getUserPendingSalary`, `lib/server-referrals.ts:750-758` reads `monthlySalaries` for `pendingSalary`). **KEEP the service files; only the two dead endpoints are removed** (below). Full removal needs a stats refactor — user decision.
- **Old first-deposit referral bonus (5% of deposit, $5/$10/$25/$50/$100 table):** disabled behind early returns in `lib/referral-service.ts` `processReferralBonus` (no callers) and `lib/referral-bonus-processor.ts` `processReferralBonusOnActivation` (no callers; file has no importers at all). The NEW profit-based bonus (5/2/1% daily) in `lib/server-referral-bonus.ts` is NOT gated by `REFERRAL_PAYOUTS_CONFIGURED` — that flag only gates the old deposit bonus. **REMOVE:** `processReferralBonus` function from `lib/referral-service.ts`; **DELETE:** `lib/referral-bonus-processor.ts` (whole file, zero importers). Keep `manuallyPayReferralBonus` (admin utility, no callers today — left in place, harmless).
- **`lib/investment-data.ts` (compat stub):** ZERO importers (its header comment naming 4 importing files is stale). **DELETE whole file.**
- **`lib/marketing-content.ts`:** only importer is `components/risk-disclosure-banner.tsx`, which itself has zero users (orphan). Its exports carry stale flat-20% wording, "referral not confirmed" lines, and broken `/markets/*.jpg` paths. **DELETE file + DELETE `components/risk-disclosure-banner.tsx`.**
- **`app/api/referrals/check-salary-eligibility/route.ts`:** zero callers, returns disabled answer. **DELETE.**
- **`app/api/cron/process-salaries/route.ts`:** not scheduled in `vercel.json`, early-return disabled, zero callers. **DELETE.**
- **`app/blog/`:** empty directory, no files, not linked. **DELETE dir** (git does not track empty dirs; no push entry).
- **`app/auth/*` legacy duplicates:** `app/auth/login` is a redirect to `/login` (keep); `app/auth/forgot-password` is linked from `app/admin-login` (keep); `app/auth/reset-password` is the target of password-reset emails (keep). No Vexa content in them. **KEEP all three.**
- **`/packages`:** permanent redirect to `/invest`. **KEEP.**
- **`/market-guides`:** linked from navbar, footer, `conditional-footer`. **KEEP (do not delete).** Tier wording fixed in this pass.

## 4. Firestore collections — code vs rules

Collections used in code (all present in `firestore.rules`): users (58 refs), transactions, investments,
userNotifications, withdrawals, referrals, monthlySalaries (stats read only), deposits, userStats,
referralBonuses, chatMessages, chats, notifications, adminAnnouncements, userSettings, mail,
investmentProducts (single doc `zamzam-pooled` only), notificationTemplates, activationTokens,
paymentMethods, emailTokens, contactMessages, adminEmailCampaigns.
Rules contain extra legacy matches (jobApplications, packages, packageSubscriptions, userPackages,
userTasks, tasks, taskSubmissions) for collections the code no longer uses. **Rules NOT changed** (out of scope).

## 5. Routes no longer linked from anywhere

- `/market-guides` — still linked (nav/footer). KEEP.
- `/packages` — redirect, unlinked but intentional. KEEP.
- `/auth/login`, `/auth/forgot-password`, `/auth/reset-password` — legacy auth flow, still reachable. KEEP.
- `/blog` — empty dir, no route. DELETE dir.
- No other orphan pages found. Sitemap (`app/sitemap.ts`) lists only Zamzam URLs.

## 6. Stale flat "20% over 60 days" wording (tier fix in this pass)

Fixed to "15% to 30% over 60 days depending on your tier" (or equivalent) in:
`app/layout.tsx` (description, Open Graph, Twitter), `app/terms-of-service/page.tsx` (pooled-plan sentence only),
`app/market-guides/page.tsx` (illustrative note + step 5 referral line now shows confirmed 5/2/1% rates),
`app/about/page.tsx`, `app/dashboard/page.tsx`, `components/user-onboarding-dialog.tsx`,
`components/seo-head.tsx`, `lib/notification-service.ts` (welcome message), `lib/investment-service.ts`,
`lib/zamzam-investment-data.ts` (product detail/description strings, lines 119/124/241/295),
`lib/zamzam-config.ts` (`ZAMZAM_RISK_WARNING` EN/AR/UR, `ZAMZAM_POOLED_MODEL.howItWorks` day-60 step,
stale logo TODO comment), `app/compliance/page.tsx:52`.
NOT changed: numeric constants (`ZAMZAM_PROGRAMME.totalProfitRate/dailyProfitRate` — calculation constants,
only re-exported by the deleted stub), tier-table comments that correctly describe the Growth tier (20%),
i18n AR/UR (already tier-aware). `/risk-disclosure` full text was NOT rewritten — only 2 lines in its
"Key facts" list were fixed to tier wording (return + referral rates).

## 7. Still linked / needs user decision (NOT deleted)

1. Monthly-salary service files (`lib/referral-salary-service.ts`, salary fields in `lib/referral-service.ts` /
   `lib/server-referrals.ts`, `monthlySalaries` collection reads) — disabled but wired into referral stats.
2. `manuallyPayReferralBonus` in `lib/referral-service.ts` — admin manual-pay utility, no callers.
3. `firestore.rules` legacy matches for unused collections (jobApplications, packages, tasks, …).
4. Docs history (`ZAMZAM-REBUILD.md`, `BUILD-REPORT.md`, `FIREBASE-SETUP.md`, `README.md`, `.env.example`)
   still mention `vexa-a7d64` — intentional reuse record, not user-facing.
5. Firebase-side Vexa leftovers (NOT code — parent agent's Firebase audit 2026-12-02 12:52): authorized
   domains are only the old brand domain (apex, www, and its Vercel app) — `zamzaminvest.com` and
   `zamzaminvestcom.vercel.app` are NOT there; email templates are Firebase defaults branded with the old domain
   (sender `noreply@vexa-a7d64.firebaseapp.com`); Admin SDK service account has 5 private keys
   (7 Jun 2025 – 8 Jan 2026). These need the user's decision in the Firebase console, not code changes.

## 8. Outcome (filled in after Step 2–4)

- **Build: PASS, exit 0** (2026-12-02, after all removals + wording fixes).
- **`vexaprofit` scrub: COMPLETE.** Repo-wide grep for `vexaprofit` now returns zero hits except the
  GitHub account name `vexaprofit-coder` (the repo owner — cannot be renamed from code). Code/config/
  emails/metadata/sitemap/robots were already clean; `ZAMZAM-REBUILD.md` (39 lines) and `BUILD-REPORT.md`
  (1 line) were scrubbed of the old brand name/domain (`<old-domain>` / "the original project"
  placeholders). The `vexa-a7d64` Firebase project id intentionally remains everywhere (cannot be renamed).
- **GitHub push: commit `da0ed4d7d20c52b218d845f5dbca3f23c1e43fc5`** (2026-12-02, account vexaprofit-coder,
  message "Remove unneeded Vexa leftovers, backend fully Zamzam"). 17 changed text files pushed; verified
  on GitHub (remote `lib/zamzam-config.ts` shows the tier-aware risk wording). **Limitation: the snapshot
  push tool cannot delete files** — it failed on the first attempt when deleted paths were in the manifest
  ("open snapshot file ... No such file or directory"), so the 7 deleted text files below still exist in
  the repo and need browser deletion (same as binaries).
- **Zip: `~/workspace/your_files/zamzaminvest-full.zip`, 4,764,990 bytes, 413 entries,
  md5 `0a746f06d2d7bcafbc739e9bfb54f8ec`** (was 8,227,855 / 441 — 28 entries removed). Verified: contains
  `VEXA-CLEANUP-REPORT.md`, does NOT contain `lib/investment-data.ts`, `marketing-content`,
  `vexalogo`, `markets/` or `browserconfig`.
- **Files changed (17, pushed):** `app/layout.tsx`, `app/terms-of-service/page.tsx`, `app/about/page.tsx`,
  `app/dashboard/page.tsx`, `app/market-guides/page.tsx`, `app/compliance/page.tsx`,
  `app/risk-disclosure/page.tsx`, `components/user-onboarding-dialog.tsx`, `components/seo-head.tsx`,
  `lib/notification-service.ts`, `lib/investment-service.ts`, `lib/zamzam-investment-data.ts`,
  `lib/zamzam-config.ts`, `lib/referral-service.ts`, `ZAMZAM-REBUILD.md`, `BUILD-REPORT.md`,
  `VEXA-CLEANUP-REPORT.md`.
- **Files removed locally, still in GitHub — browser delete needed (7 text):**
  `lib/investment-data.ts`, `lib/marketing-content.ts`, `lib/referral-bonus-processor.ts`,
  `components/risk-disclosure-banner.tsx`, `app/api/referrals/check-salary-eligibility/route.ts`,
  `app/api/cron/process-salaries/route.ts`, `public/browserconfig.xml`.
- **Binary files removed locally, still in GitHub — browser delete needed (19 files):**
  `public/vexalogo.png`, `public/vexaprofit-logo-192.png`, `public/placeholder-logo.png`,
  `public/placeholder-logo.svg`, `public/placeholder-user.jpg`, `public/placeholder.jpg`,
  `public/icon.svg`, `public/TRC20.jpeg`, `public/new-trc20-qr-code.jpeg`,
  `public/markets/apple.jpg`, `public/markets/crypto.jpg`, `public/markets/forex.jpg`,
  `public/markets/gas.jpg`, `public/markets/gold.jpg`, `public/markets/mining.jpg`,
  `public/markets/oil.jpg`, `public/markets/stock.jpg`, `public/markets/tesla.jpg`.
- **Also removed locally:** dead `processReferralBonus` function from `lib/referral-service.ts`
  (old $5–$100 table + "Demo Plan" string), empty `app/blog/` directory.
- **NOT removed (still in repo, needs user decision):** monthly-salary service (disabled but wired into
  referral stats), `manuallyPayReferralBonus`, legacy `firestore.rules` matches, docs history wording
  (see §7). Firebase-console side (authorized domains, email templates, service-account keys) is separate
  work in the user's browser, not code.
