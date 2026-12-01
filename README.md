# Zamzam Invest — zamzaminvest.com

Pooled investment platform for Zamzam Brothers, Dubai. Built on the original platform code (Next.js 16 + Firebase), fully rebuilt and rebranded.

**Brand:** Zamzam Invest · **Domain:** zamzaminvest.com · **Operator:** Zamzam Brothers, Dubai

## The model (locked, Gamca 2026-12-01)

**POOLED / OVERALL — invest once, the company allocates.** The investor does
NOT pick a project and does NOT pick a duration.

| Item | Value |
|---|---|
| Invest | Once, **100 – 1,000,000 USDT** (USDT TRC20 only) |
| Allocation (company decides) | Property · Mobile & Electronics Trading · Trading Fund · Perfumes |
| Citizenship | **Service only** (consult / apply) — NOT part of the investment pool |
| Term | **60 days fixed**, capital locked |
| Return | **20% TOTAL over 60 days — expected / target, NEVER guaranteed** |
| Daily profit | amount ÷ 300 per day (e.g. $100 → $0.33/day, $20 total) |
| Capital | Back on **day 60** (final-day top-up makes the total exactly 20%) |
| Languages | Arabic + English + Urdu (RTL for AR/UR) |
| Markets | Gulf first (AE, SA, QA, KW, OM, BH), open globally |

Single source of truth for the plan: `lib/zamzam-investment-data.ts`
(`ZAMZAM_POOLED_PLAN`); `lib/investment-data.ts` is only a compat stub.
Referral bonus + salary payouts are **DISABLED** until Gamca confirms rates
in writing (`lib/server-referrals.ts`: `REFERRAL_PAYOUTS_CONFIGURED = false`).

## Reuse decision (Gamca, 2026-12-01 14:35 — overrides any "new project" note)

- **Firebase project `vexa-a7d64` is REUSED as-is** — it is Gamca's own
  project. Web config lives in `lib/firebase-config.ts` as env vars with
  those values as defaults (apiKey `AIzaSyCuWSgtHqI0L7Azg9DM28QZq7_ExnaDxOM`,
  authDomain `vexa-a7d64.firebaseapp.com`, projectId `vexa-a7d64`,
  storageBucket `vexa-a7d64.firebasestorage.app`, messagingSenderId
  `961727309157`, appId `1:961727309157:web:b29613a8a47ebc76862d8c`,
  measurementId `G-0437C7DT1T`). Do NOT create a new project.
- **TRC20 wallet `TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS` is the LIVE receiving
  wallet** — Gamca's own original wallet. Single source of truth:
  `lib/zamzam-config.ts` (`ZAMZAM_DEPOSIT` + `getZamzamTrc20Wallet()`) and
  env `NEXT_PUBLIC_ZAMZAM_TRC20_WALLET`. QR: `public/zamzam-trc20-qr.png`
  (decode-verified to that exact address).
- These two are Gamca's own **public** values — they are not secrets and
  must not be stripped. Everything else secret stays in env vars only.

## Deploy (Vercel)

1. **Firebase (reused):** project `vexa-a7d64` — confirm Auth (Email/Password),
   Firestore and Storage are enabled; add authorised domains
   `zamzaminvest.com`, `www.zamzaminvest.com` in Firebase Auth. Deploy
   `firestore.rules` + `storage.rules` from this repo. Full steps:
   `FIREBASE-SETUP.md`.
2. **Env vars in Vercel** (see `.env.example` — never commit real values):
   - Firebase web (optional — defaults already carry the reused project):
     `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`,
     `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`,
     `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`,
     `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`
   - **Still needed from Gamca's original service account** (not in the zip):
     `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (or a single
     `FIREBASE_SERVICE_ACCOUNT_JSON`) — admin/cron routes do not work without
     these. **This is the one hard blocker for going live.**
   - `NEXT_PUBLIC_ZAMZAM_TRC20_WALLET=TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS`
   - `RESEND_API_KEY` + `SMTP_FROM_EMAIL` (a `zamzaminvest.com` address)
   - `CRON_SECRET`, `ENCRYPTION_KEY`, `ADMIN_EMAILS` (comma-separated admin
     emails — deposit/withdrawal approval checks this allowlist when set)
3. **Vercel:** import the repo, framework Next.js, Node 24.x
   (Node 20 fails — `firebase-admin` needs Node ≥ 22). Build command
   `npm run build`. Set the custom domain `zamzaminvest.com` (+ `www`).
4. **Cron (Vercel Cron, `vercel.json`):** daily earnings
   `/api/cron/daily-earnings` — protected by `CRON_SECRET` (Bearer).
   Salary cron `/api/cron/process-salaries` exists but pays nothing while
   referral rates are unconfirmed.
5. **Seed Firestore:** delete old per-market products from
   `investmentProducts` and seed **ONE pooled plan** (not 5 investable
   products). The 5 businesses are allocation info only.

## Test flow ($100)

1. Register → verify email → log in.
2. Deposit $100 USDT (TRC20) to `TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS`
   (QR on `/deposit`), submit the transaction hash.
3. Admin approves the deposit in `/admin/deposits`
   (requires `users/{uid}.role === "admin"`).
4. Invest $100 on `/invest` — one pooled plan, fixed 60 days.
5. Expect **$0.33/day** credited daily, **$20 total**, **$120 back on day 60**
   ($100 capital + $20 profit). Verify in `/dashboard` and `/wallet`.
6. Withdraw daily profit from `/wallet` (USDT TRC20 only).

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the service-account + Resend values
npm run dev                  # http://localhost:3000
npm run build                # production build — must exit 0
```

Build status 2026-12-01: **PASS** (Next.js 16.0.10, 84 routes). Details:
`BUILD-REPORT.md`. Rebuild history + checklists: `ZAMZAM-REBUILD.md`.

## Still needed before launch (blockers)

- Service-account credentials from Gamca's original Vexa service account.
- `RESEND_API_KEY` + verified sender on zamzaminvest.com.
- `CRON_SECRET`, `ENCRYPTION_KEY`, `ADMIN_EMAILS`.
- Real logo file + real photos (logo is currently a text mark;
  `public/zamzam-logo.png` is a placeholder; market images are placeholders).
- Phone / WhatsApp / support email confirmation.
- Legal confirmation of the pooled model and the 20%-target wording.
- Referral bonus + salary rates (payouts disabled until confirmed in writing).
