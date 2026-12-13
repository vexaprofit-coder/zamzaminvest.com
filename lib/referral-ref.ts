/**
 * Referral-code capture/persistence for share links (2026-12-13).
 *
 * A logged-in user shares https://www.zamzaminvest.com/iphone-draw?ref=CODE.
 * The draw page stores CODE in localStorage so it survives navigation, and
 * /register falls back to the stored code when no ?ref= param is present.
 * The stored code is cleared after a successful signup.
 */
import { SEO_ORIGIN } from "@/lib/seo"

export const REF_STORAGE_KEY = "zamzam_ref"

/** Codes are short alphanumeric (signup generates 8 uppercase chars). */
export function sanitizeRefCode(value: string | null | undefined): string {
  const code = (value || "").trim().toUpperCase()
  return /^[A-Z0-9]{4,16}$/.test(code) ? code : ""
}

export function storeRefCode(code: string): void {
  const clean = sanitizeRefCode(code)
  if (!clean) return
  try {
    window.localStorage.setItem(REF_STORAGE_KEY, clean)
  } catch {
    // Storage unavailable (private mode etc.) — the ?ref= param still works.
  }
}

export function getStoredRefCode(): string {
  try {
    return sanitizeRefCode(window.localStorage.getItem(REF_STORAGE_KEY))
  } catch {
    return ""
  }
}

export function clearStoredRefCode(): void {
  try {
    window.localStorage.removeItem(REF_STORAGE_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}

/**
 * The signed-in user's own referral code. Mirrors the referrals page:
 * stored code first, else the same fallback signup generates (first 8
 * chars of the uid, uppercase — see generateReferralCode in
 * lib/referral-service.ts, not imported here to keep Firestore out of
 * the homepage bundle).
 */
export function myReferralCode(
  user: { referralCode?: string | null; uid?: string; id?: string; email?: string | null } | null | undefined,
): string {
  if (!user) return ""
  const stored = sanitizeRefCode(user.referralCode)
  if (stored) return stored
  const uid = user.uid || user.id || ""
  if (uid.length >= 8) return sanitizeRefCode(uid.substring(0, 8))
  const emailPrefix = (user.email || "").split("@")[0].substring(0, 4)
  return sanitizeRefCode(`${emailPrefix}${uid.substring(0, 4)}`)
}

/** Draw share URL, carrying the sharer's referral code when known. */
export function drawShareUrl(referralCode?: string | null): string {
  const code = sanitizeRefCode(referralCode)
  return code ? `${SEO_ORIGIN}/iphone-draw?ref=${code}` : `${SEO_ORIGIN}/iphone-draw`
}
