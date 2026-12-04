/**
 * Zamzam Invest — server-side rate limiter (SECURITY AUDIT 2026-12-04).
 *
 * Firestore-backed fixed-window limiter, so it works across Vercel's
 * serverless instances (an in-memory map would not). State lives in the
 * `rate_limits` collection, which Firestore rules keep admin-only — only
 * the Admin SDK (this file) ever reads/writes it.
 *
 * Use on every unauthenticated or brute-forceable route: OTP send/verify,
 * forgot/reset password, admin login. Authenticated per-user routes get
 * their own key (usually the uid) so one abuser cannot lock out others.
 */
import { createHash } from "crypto"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export type RateLimitResult = {
  allowed: boolean
  /** ms until the window resets (0 when allowed). */
  retryAfterMs: number
}

/** Hash an identifier (email etc.) so raw PII never becomes a doc id. */
const keyHash = (value: string) =>
  createHash("sha256").update(value).digest("hex").slice(0, 32)

export async function checkRateLimit({
  key,
  max,
  windowMs,
}: {
  /** Stable key, e.g. `otp-send:<uid>` or `forgot:<email-hash>`. */
  key: string
  max: number
  windowMs: number
}): Promise<RateLimitResult> {
  const { db } = ensureAdminInitialized()
  const docId = key.startsWith("sha:") ? key.slice(4) : keyHash(key)
  const ref = db.collection("rate_limits").doc(docId)
  const now = Date.now()

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const data = snap.exists ? snap.data() || {} : {}
    const windowStart = Number(data.windowStart || 0)
    const count = Number(data.count || 0)

    if (!snap.exists || now - windowStart >= windowMs) {
      tx.set(ref, {
        key,
        count: 1,
        windowStart: now,
        updatedAt: FieldValue.serverTimestamp(),
      })
      return { allowed: true, retryAfterMs: 0 }
    }

    if (count < max) {
      tx.set(
        ref,
        { count: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      )
      return { allowed: true, retryAfterMs: 0 }
    }

    return { allowed: false, retryAfterMs: windowStart + windowMs - now }
  })

  return result
}

/** Clear a limiter bucket (e.g. after a successful login). Best-effort. */
export async function clearRateLimit(key: string): Promise<void> {
  try {
    const { db } = ensureAdminInitialized()
    const docId = key.startsWith("sha:") ? key.slice(4) : keyHash(key)
    await db.collection("rate_limits").doc(docId).delete()
  } catch {
    // never blocks the caller
  }
}
