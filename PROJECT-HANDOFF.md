# Zamzam Invest — project handoff and agent memory

> Batch 1 selective-merge note (2026-12-11): only the owner-approved Batch 1 scope was merged locally. The OTP/login/session rewrite, contact API/inbox, server PIN-session package, payment/TRON approval policy, gift/draw default-off gating, toolchain upgrade, and Firebase rules changes described below were NOT merged in Batch 1. Gift/draw remain live and ungated.

**2026-12-10 · Local changes; no production deployment or real-money tests.**

## Search evidence and page map

Read-only public searches for “Zamzam Brothers Dubai”, “Zamzam Invest”, related business names, and `site:zamzaminvest.com` showed:

- The live apex redirects with **308** to `www`. Results included the homepage, About, Market Guides and **Wallet**. The previous sitemap used the redirecting apex and included routes unsuitable as landing pages.
- [Zam Zam Group of Companies](https://zamzam-groups.com/) lists sister brands including Zamelect Properties, Zam Zam Citizenship, Zam Zam Electronics and Zam Zam Perfumes. It did **not** show a Zamzam Invest link in the directory observed during review. [Gulf News](https://gulfnews.com/business/zamelect-properties-wins-2026-top-property-seller-award-from-shah-rukh-khan-at-the-launch-of-shah-rukh-residences-by-danube-1.500754933) also describes these businesses; neither source was treated as independent verification of this investment plan, its licence, or returns.
- Priorities are relevance-based, not measured monthly volumes or positions: **Zamzam Invest / Zam Zam Invest** → `/`; **Zamzam Brothers Dubai / Zamzam businesses** → `/zamzam-brothers`; **Zamzam pooled investment / 60-day plan / investment risks** → `/investment-plan` and `/risk-disclosure`; **Zamelect Properties, Zamzam Electronics, Zamzam Perfumes, Zamzam Citizenship** → branded explainer and `/market-guides`; **USDT TRC20 Zamzam** → `/deposit/guide`; **support and contact** → `/contact`.
- “Zamzam” alone and brand-plus-shopping, property-listing or citizenship-application queries can have unrelated or sister-brand intent. Do not copy other sites or claim to provide those services. New substantive pages use readable headings and contextual links, not repetitive exact-match pages. Public canonicals, `WebSite` JSON-LD, sitemap, robots and account noindex are aligned with `www`. Removed stale `app/` and `public/` XML/TXT copies so they cannot shadow the generated sitemap and robots file. The EN/AR/UR client switch is not localized routing; do not publish hreflang for URLs without distinct content.

## Fix log

- Mobile: wrapping hamburger controls with proper expanded state and short-screen scrolling; larger password toggles; homepage light-theme contrast fixes; removed the fixed minimum width on the example table; guest deposit history goes to login; account performance retains account navigation; public footer guides point at the public guide.
- Auth/support: removed the broken tokenless activation CTA and kept signup instructions visible. Public support submits to a validated, rate-limited API; admins review `/admin/contact-messages`. Monitor that inbox and provide the approved reply address.
- Funds: decimal tier boundaries fixed. Withdrawals share a server-side minimum and checksum validation. Approval and payout completion require a solidified TRON receipt matching USDT, recipient and amount, and transaction IDs are deduplicated. Deposit credit, audit entry and wallet balance are atomic. Withdrawal rejection reads before writing, records the refund atomically, and restores the actual debit split for new requests. Existing pre-fix records need reconciliation. TRON confirmation alone does not prove which customer paid into the shared receiving wallet; admin ownership checks still matter.
- Security: private pages and API data are no longer persisted by the service worker. Finance and account mutations require an expiring server-issued admin PIN cookie; changes to PIN revoke that session. Firestore profile field allowlists account for additions/deletions; financial writes go through the server. Verify deployed rules in staging. Homepage performance examples are explicitly hypothetical. Giveaways/gift claims are off by default pending client-operational approval. The web app dependencies were upgraded and unused Auth/Apollo dependencies removed.
- Scope: the new admin session protects deposit approval/rejection, withdrawal completion/refund, wallet adjustments, and user edit/delete endpoints. Accounts with financial history cannot be hard-deleted. Do not mistake this for a review of every admin feature or the separate legacy Firebase Functions package. The existing UI still has English-only copy in places, including newer SEO pages; additional AR/UR translation and native-device QA are separate release tasks.
- Deployment: no credentials are stored in this document. Firebase Admin uses the effective configured project ID. Public production health responds 503 when required environment settings are absent, without listing secret names.

## Before release

1. Set Vercel’s Node version to 24. Configure Firebase Admin, Resend with a verified sender, cron secret and the approved wallet in isolated staging first. Configure a server-side TronGrid key if needed for reliable quota, confirm the sending/receiving wallet matches operations, and reconcile historic deposits/withdrawals before enabling live approvals.
2. Verify Firebase rules, contact intake/review, auth/OTP, PIN creation and re-login, and approved/rejected payment and refund paths in staging. Re-run signed-in mobile and real iPhone/Android tests. Confirm the withdrawal sending policy: payout verification expects the configured Zamzam wallet to be the source. Finance staff must understand this before payout.
3. Confirm applicable licence/registration disclosures, performance claims, approved support contact, referral terms and gift/draw rules with the client. Do not market this as approved, guaranteed or launch-ready without sign-off.
4. After an authorized deployment, use the client’s Search Console domain property: submit `https://www.zamzaminvest.com/sitemap.xml`, inspect the homepage and new landing pages, verify that old Wallet results disappear after Google recrawls, and compare branded query performance by country/device over time. Ask the owner to add a natural editorial link to Zamzam Invest from the verified group directory and relevant sister sites. Do not buy links or promise #1.

## Reproducing verification locally

- Run `npm ci`, `npm run lint`, `npm test`, `npm run typecheck` and `npm run build` on Node 24. `npm test` uses local fixtures for tier boundaries, USDT amount validation, confirmed-transfer matching and SEO configuration.
- The Firestore rule smoke tests are loopback-only: `firebase emulators:exec --project demo-zamzam-qa --only firestore,storage "node --test scripts/firestore-rules.test.mjs"`. They exercise owner profile/read/write and ordinary pending deposit proof, and check denial of unrelated account reads. The emulator starts with the checked-in Storage rules; the test does not exercise screenshot uploads.
- The web app’s `npm audit --omit=dev` returned **0 reported vulnerabilities** on 2026-12-10. This does not audit every dependency environment or replace staging validation or an independent security review.
- Last local production build passed with type validation enabled. HTTP smoke tests confirmed all **11** sitemap URLs are served with matching `www` canonicals, seven account/admin URLs respond with `noindex`, and health/contact report unavailable when live Firebase configuration is absent.
- Post-fix Chrome touch emulation at **320px** verified the EN/AR/UR menu CTA fits, the decimal calculator tiers, the two new SEO pages and public layouts, contact’s unavailable state, accessible password toggles, and the signed-out deposits redirect. This was not a real-device or signed-in payments test.

## Follow-up: account help and OTP reliability (2026-12-10)

- Added indexable `/help/sign-in` and `/help/payment-status`, linked from the footer and relevant account/support screens. Public search spot-checks for branded login and payment queries showed mostly legal pages, unrelated similarly named results and an indexed account page, not dedicated support answers. These are informational landing pages; transactional screens remain `noindex`.
- The local environment has no `.env.local`, and production-mode local health reported `not_ready`. A client Firebase password login does not prove that Firebase Admin or Resend is configured. The OTP send endpoint now categorizes unavailable email setup, backend errors and delivery errors without returning credentials or logging a code.
- Confirmed the **pre-fix Next 16.0.10 build** reproduced `POST /api/send-login-otp` → HTTP 500 using a synthetic account with all mail/Admin credentials unset. This identifies a pre-existing unconfigured-local failure mode, not necessarily the exact server exception in a different running instance.
- Regular login raises the UI gate before password auth and signs out before surfacing an OTP send failure. Stale auth-listener callbacks cannot publish a signed-out or pending user. A failed email is not treated as an active code; accepted sends enable the challenge and code consumption/failed attempts are atomic. Admin sign-in remains on its separate password/PIN flow. No live email was sent during diagnostics.
- Follow-up verification: production build, type check, lint and five fixture tests passed. Browser checks at 320px verified the two help pages, the sign-in help link and rendered `www` canonicals. The sitemap now lists 13 public URLs. Per the owner's follow-up, real OTP verification is deferred to the configured deployment; no production credentials or data were changed.

## Final design pass (2026-12-10)

- Theme toggle is now a 44px touch target in both its loading and active states; the visible icon size is unchanged.
- The password reveal control on `/register` and `/auth/reset-password` now matches the already-fixed login/admin control: a 44px hit area with the field padding adjusted so the icon never overlaps text.
- The sign-in help link on `/login` and the two quick-help links on `/contact` are 44px rows; the contact links sit in a labelled "Quick help" card instead of a bare bordered strip.
- Tier percentage figures use a darker gold (`#765615`) in light mode so they clear contrast on the white card; dark mode keeps `#E8C15A`.
- `prefers-reduced-motion: reduce` now disables the decorative float/scanline loops and long transitions, while the short theme-toggle crossfade remains.
- Repeat 390px Chrome pass over 12 public routes in both themes: no horizontal overflow, no page errors, no undersized buttons (remaining sub-32px elements are inline text links). Screenshots were taken for visual review only and are not part of the source deliverable.
