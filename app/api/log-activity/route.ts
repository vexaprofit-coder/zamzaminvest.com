/**
 * POST /api/log-activity — record a user activity (SECURITY AUDIT 2026-12-04).
 *
 * Was fully unauthenticated: anyone could POST any userId/userEmail and
 * forge login / deposit / withdrawal history for any account. Now the
 * caller must present their Firebase ID token; the userId and email are
 * taken from the VERIFIED token, never from the body. Client-supplied
 * userId/userEmail in the body are ignored.
 *
 * Written via the Admin SDK (the old ActivityLogger used the client SDK
 * with no auth, which the tightened Firestore rules now deny).
 *
 * NOTE (follow-up for the deposit page owner): app/deposit/page.tsx calls
 * this route without an Authorization header, so its calls now 401 and
 * are skipped (its logActivity() swallows errors, deposits still work).
 * Add `Authorization: Bearer <idToken>` there to restore activity logging.
 */
import { type NextRequest, NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

const ALLOWED_TYPES = new Set([
  "login",
  "logout",
  "registration",
  "deposit",
  "withdrawal",
  "failed_login",
  "otp_verification",
])

const DESCRIPTIONS: Record<string, string> = {
  login: "User logged in",
  logout: "User logged out",
  registration: "User registered",
  deposit: "Deposit submitted",
  withdrawal: "Withdrawal requested",
  failed_login: "Failed login attempt",
  otp_verification: "OTP verified successfully",
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!token) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    const userId = decoded.uid
    if (!userId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const { activityType, metadata, amount } = body

    if (!activityType || !ALLOWED_TYPES.has(String(activityType))) {
      return NextResponse.json({ success: false, error: "Invalid activity type" }, { status: 400 })
    }

    const userEmail = String(decoded.email || "")
    const safeAmount =
      typeof amount === "number" && Number.isFinite(amount) ? Math.min(Math.abs(amount), 1000000) : undefined

    await db.collection("user_activities").add({
      userId,
      userEmail,
      activityType: String(activityType),
      description: String(body?.description || DESCRIPTIONS[String(activityType)] || "Activity logged"),
      metadata: metadata && typeof metadata === "object" ? metadata : {},
      ...(safeAmount !== undefined ? { amount: safeAmount } : {}),
      ipAddress: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "Unknown",
      userAgent: request.headers.get("user-agent") || "Unknown",
      timestamp: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    })

    return NextResponse.json({ success: true, message: "Activity logged successfully" })
  } catch (error: any) {
    console.error("[LOG_ACTIVITY]", error?.message || error)
    return NextResponse.json({ success: false, error: "Failed to log activity" }, { status: 500 })
  }
}
