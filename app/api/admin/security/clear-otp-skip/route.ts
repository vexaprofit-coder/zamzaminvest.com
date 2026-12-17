/**
 * POST /api/admin/security/clear-otp-skip — clear the calling admin's own
 * 48h trusted-device OTP skip (2026-12-04, item G2). Admin-only (Bearer ID token).
 * Deletes `otpVerifiedUntil` + `lastOtpVerifiedAt` + `trustedDevices` from the admin's own
 * user doc, so the next user-side login asks for an OTP code again.
 * Logged to `admin_logs`.
 */
import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { logAdminAction, verifyAdmin } from "@/lib/admin-api-auth"

export const runtime = "nodejs"

export async function POST(request: NextRequest) {
  try {
    const { adminId, adminEmail, db } = await verifyAdmin(request)
    await db.collection("users").doc(adminId).update({
      otpVerifiedUntil: FieldValue.delete(),
      lastOtpVerifiedAt: FieldValue.delete(),
      trustedDevices: FieldValue.delete(),
    })
    await logAdminAction(db, { action: "admin_otp_skip_cleared", adminId, adminEmail })
    return NextResponse.json({ ok: true })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    console.error("[ADMIN_CLEAR_OTP_SKIP]", error?.message || error)
    return NextResponse.json({ error: "Could not clear OTP skip" }, { status })
  }
}
