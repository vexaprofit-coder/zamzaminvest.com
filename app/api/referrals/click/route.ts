import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { checkRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"

const MAX_CLICKS_PER_MINUTE = 10
const CLICK_WINDOW_MS = 60_000
const MAX_USER_AGENT_LENGTH = 300

const normalizeCode = (value: unknown) => (typeof value === "string" ? value.trim().toUpperCase() : "")

/**
 * POST /api/referrals/click — PUBLIC (no auth).
 *
 * Records one referral-link click in the `referral_clicks` collection.
 * Body: { code }.
 *
 * - Unknown/missing codes return { ok: true } without writing anything,
 *   so the response never reveals whether a code exists.
 * - Rate-limited to ~10 clicks per code per minute (Firestore-backed
 *   limiter in lib/rate-limit.ts, so it holds across serverless instances).
 * - Never returns 500: any failure (bad body, Admin SDK down, write
 *   failure) is logged and still answered with { ok: true }.
 * - No Firestore rules entry is needed: the write is server-side via the
 *   Admin SDK; default-deny keeps the collection closed to clients.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const code = normalizeCode(body?.code)
    if (!code) {
      return NextResponse.json({ ok: true })
    }

    // Rate-limit per code so one link cannot be flooded.
    try {
      const limit = await checkRateLimit({
        key: `referral-click:${code}`,
        max: MAX_CLICKS_PER_MINUTE,
        windowMs: CLICK_WINDOW_MS,
      })
      if (!limit.allowed) {
        return NextResponse.json({ ok: true })
      }
    } catch (error) {
      // Fail open: a limiter failure must never block recording the click.
      console.error("[REFERRAL_CLICK_RATE_LIMIT]", error)
    }

    const { db } = ensureAdminInitialized()
    const snap = await db.collection("users").where("referralCode", "==", code).limit(1).get()
    if (snap.empty) {
      // Do not reveal whether a code exists.
      return NextResponse.json({ ok: true })
    }

    const referrer = snap.docs[0]
    const referrerData = referrer.data() || {}
    const userAgent = (request.headers.get("user-agent") || "").slice(0, MAX_USER_AGENT_LENGTH)

    try {
      await db.collection("referral_clicks").add({
        code,
        referrerId: referrer.id,
        referrerEmail: String(referrerData.email || ""),
        createdAt: FieldValue.serverTimestamp(),
        userAgent,
      })
    } catch (error) {
      console.error("[REFERRAL_CLICK_WRITE]", error)
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    // Never 500 for a click — log and still return ok.
    console.error("[REFERRAL_CLICK]", error)
    return NextResponse.json({ ok: true })
  }
}
