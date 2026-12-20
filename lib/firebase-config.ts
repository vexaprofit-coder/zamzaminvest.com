/**
 * Zamzam Invest — Firebase web (client) configuration.
 *
 * REUSE DECISION (Gamca, 2026-12-01 14:35): reuse Gamca's own original
 * Firebase project (vexa-a7d64) exactly as it was in this file. This is
 * Gamca's own project — these values are NOT invented. Do NOT create a
 * new Firebase project.
 *
 * Env vars override the defaults below, so the build works out of the box
 * with no env set, and a future move to a different project only needs env
 * changes. Single source of truth: this file (defaults) + env (overrides).
 *
 * Env vars (see .env.example + FIREBASE-SETUP.md):
 *   NEXT_PUBLIC_FIREBASE_API_KEY
 *   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
 *   NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
 *   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
 *   NEXT_PUBLIC_FIREBASE_APP_ID
 *   NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID (optional — Analytics only)
 *
 * NOTE: server-side Admin SDK credentials (FIREBASE_CLIENT_EMAIL /
 * FIREBASE_PRIVATE_KEY / FIREBASE_SERVICE_ACCOUNT_JSON) were NOT in the
 * Zamzam Invest zip — they still need to be set from Gamca's original
 * service account for admin/cron routes to work. See FIREBASE-SETUP.md §6.
 */

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyCuWSgtHqI0L7Azg9DM28QZq7_ExnaDxOM",
  // Custom auth domain (2026-12-20): Google sign-in shows
  // www.zamzaminvest.com instead of vexa-a7d64.firebaseapp.com.
  // Requires the /__/auth rewrite in next.config.mjs proxying to the
  // Firebase handler, and www.zamzaminvest.com in Firebase authorized
  // domains (already added). If NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN is set
  // in Vercel it overrides this default and must also be updated.
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "www.zamzaminvest.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "vexa-a7d64",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "vexa-a7d64.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "961727309157",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:961727309157:web:b29613a8a47ebc76862d8c",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-0437C7DT1T",
}

/** True only when the minimum client config (apiKey + projectId) is set. */
export const isFirebaseConfigured = (): boolean =>
  Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain)

/** The Firebase project id in use — "vexa-a7d64" (reused, Gamca's own). */
export const getFirebaseProjectId = (): string => firebaseConfig.projectId
