# Zamzam Invest — project memory

> Batch 1 selective-merge note (2026-12-11): only the owner-approved Batch 1 scope was merged locally. The OTP/login/session rewrite, contact API/inbox, server PIN-session package, payment/TRON approval policy, gift/draw default-off gating, toolchain upgrade, and Firebase rules changes described below were NOT merged in Batch 1. Gift/draw remain live and ungated.

- Read [PROJECT-HANDOFF.md](PROJECT-HANDOFF.md) for the 2026-12-10 fix log, SEO research, and pending release checks. [CLIENT-RELEASE-QA.md](CLIENT-RELEASE-QA.md) records the **pre-fix** baseline.
- Web app: Next.js App Router, Firebase Auth/Firestore/Storage, npm and Node 24 (24.12+). Use `npm ci`, `npm run lint`, `npm test`, `npm run typecheck`, and `npm run build`. Vercel uses the npm lockfile; `functions/` is a separate legacy Firebase package.
- `https://www.zamzaminvest.com` is the public canonical origin. Add only substantive public pages to `lib/seo.ts`; client account/admin pages are noindex. Do not add keyword-stuffed doorway pages, fake testimonials, or rank/licensing/return guarantees.
- Do not change the receiving wallet, investment terms, payout rules, or production credentials without explicit approval. Verify money and auth changes against isolated staging or emulators, never against the shared live Firebase by default. Do not put secrets or personal data in memory.
- Financial mutations use server APIs and atomic ledger writes. Admin finance and account mutations require a real server-verified PIN session; the browser marker is only UI state. Source-of-truth files: `firestore.rules`, `lib/payment-validation.ts`, `lib/server-tron.ts`, `lib/admin-api-auth.ts`.
- UI: interactive controls need a ≥44px touch target (password reveals, theme toggle, help links). Gold text on white uses `#765615`; `#C9A227` is for borders, icons and the logo only. Keep the `prefers-reduced-motion` block in `app/globals.css` and test new pages at 320/390px in both themes.

