# FIREBASE-SETUP.md — Zamzam Invest Firebase setup checklist

> Status: **READY — REUSE, not new.** REUSE DECISION (Gamca, 2026-12-01
> 14:35): reuse Gamca's own original Firebase project **vexa-a7d64** exactly as
> it was — web config in `lib/firebase-config.ts`, used as the defaults
> with env vars as overrides. This is Gamca's own project; these values
> are NOT invented. Do NOT create a new Firebase project.
>
> The one thing still missing: server-side Admin SDK credentials
> (`FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` /
> `FIREBASE_SERVICE_ACCOUNT_JSON`) were NOT in the original platform zip. They
> must be set from Gamca's original service account (§6) or the
> admin/cron routes will fail. The client web config works out of the box
> with no env set.

## 1. Project — REUSED, nothing to create

- [ ] Confirm the project in the Firebase console is **vexa-a7d64**
      (Gamca's own project). No new project.
- [ ] Single source of truth in code: `lib/firebase-config.ts` — env vars
      override the reused vexa-a7d64 defaults below. `lib/firebase.ts`
      initialises from it.
  - apiKey `AIzaSyCuWSgtHqI0L7Azg9DM28QZq7_ExnaDxOM`
  - authDomain `vexa-a7d64.firebaseapp.com`
  - projectId `vexa-a7d64`
  - storageBucket `vexa-a7d64.firebasestorage.app`
  - messagingSenderId `961727309157`
  - appId `1:961727309157:web:b29613a8a47ebc76862d8c`
  - measurementId `G-0437C7DT1T`

## 2. Web app — already registered

- [ ] Project settings → **Your apps** → the existing web app
      (`zamzaminvest-web` / original web app) — values above match it.
- [ ] Only set the `NEXT_PUBLIC_FIREBASE_*` env vars if the project ever
      moves; otherwise the built-in defaults apply. See `.env.example`.

## 3. Auth — check, don't recreate

- [ ] Build → **Authentication** → sign-in method **Email/Password**
      is enabled (it was in the original app).
- [ ] Settings → **Authorized domains** → add BOTH (if not already there):
  - `zamzaminvest.com`
  - `www.zamzaminvest.com`
  - (keep `localhost` for local development)
- [ ] Note: password-reset / verification emails go through Resend from
      `noreply@zamzaminvest.com` (see `.env.example`: `RESEND_API_KEY`,
      `SMTP_FROM_EMAIL`)

## 4. Firestore — check + deploy rules

- [ ] Build → **Firestore Database** — the existing database in
      vexa-a7d64 is reused (users, investments, deposits already live there
      from the original platform — do NOT delete live user data without Gamca's say-so).
- [ ] Collections used by the backend (created automatically on first write):
      `users`, `userStats`, `investments`, `investmentProducts` (seed ONE
      pooled plan only — `lib/investment-sync.ts`),
      `deposits`, `withdrawals`, `transactions`, `referrals`,
      `referralBonuses`, `monthlySalaries`, `notifications`,
      `userNotifications`, `adminAnnouncements`, `paymentMethods`,
      `email_tokens`
- [ ] Deploy the rules from this repo:
  `firebase deploy --only firestore:rules` (uses `firestore.rules`)

## 5. Storage — check + deploy rules

- [ ] Build → **Storage** — the existing bucket in vexa-a7d64 is reused.
- [ ] Deploy the rules from this repo:
  `firebase deploy --only storage` (uses `storage.rules`)

## 6. Service account (server / Admin SDK) — STILL NEEDED

- [ ] Project settings → **Service accounts** → use Gamca's ORIGINAL
      original service account (the zip did not contain it).
- [ ] Store it as env vars on the host (Vercel → Project Settings →
      Environment Variables), ONE of:
  - Option A: `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`
    (keep the `\n` line breaks in the private key), or
  - Option B: `FIREBASE_SERVICE_ACCOUNT_JSON` (whole JSON, single line)
- [ ] Until these are set, `ensureAdminInitialized()` throws and the
      admin + cron routes (`/api/process-deposit`, `/api/cron/*`,
      `/api/investments/create`, …) will fail. Client-side auth/reads
      still work.
- [ ] NEVER commit the JSON file or paste a real key into chat, code, or
      `.env.example`. Rotate the key in the console if it ever leaks.

## 7. Deploy + verify

- [ ] Set env vars from `.env.example` in Vercel (Production + Preview),
      including `CRON_SECRET`, `RESEND_API_KEY`,
      `NEXT_PUBLIC_ZAMZAM_TRC20_WALLET` (= the reused live wallet
      `TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS`), `ADMIN_EMAILS`,
      `NEXT_PUBLIC_APP_URL=https://zamzaminvest.com`
- [ ] Deploy, then check `GET /api/health` — `hasRequiredVars` must be
      `true` and `missingVars` empty
- [ ] Sign up a test user, confirm the user doc lands in `users` and a
      `userStats` doc is created with zero balances
- [ ] Confirm `investmentProducts/zamzam-pooled` exists (seeded by
      `syncInvestmentProducts`) and NO `oil / gold / crypto / stock / forex`
      products exist

## Blockers (do not go live without these)

1. **Admin service-account credentials** — not in the zip; needed from
   Gamca's original service account (§6). Client config is done.
2. **Referral bonus / salary rates** — NOT confirmed; payout paths are
   disabled with TODOs in `lib/server-referrals.ts`,
   `lib/referral-service.ts`, `lib/referral-salary-service.ts`.
3. ~~New Firebase project / new TRC20 wallet~~ — SUPERSEDED 2026-12-01
   14:35 by Gamca's reuse decision: vexa-a7d64 + wallet
   `TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS` are live and reused.
