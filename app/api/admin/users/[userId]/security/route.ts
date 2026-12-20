/**
 * POST /api/admin/users/[userId]/security — admin security actions on a
 * user (2026-12-04, item G3). Admin-only (Bearer ID token, users-doc role
 * + ADMIN_EMAILS allowlist). Every action is written to `admin_logs`.
 *
 * Actions:
 * - reset-otp-skip: clear the user's 48h trusted-device OTP skip (next login asks for a code).
 * - lock / unlock: accountStatus "suspended" / "active" (login rejects suspended).
 * - ban / unban: isBanned + accountStatus "banned" / "active", with a reason.
 *
 * Force password reset is NOT done here: the profile page calls the
 * existing POST /api/auth/forgot-password with the user's email (the
 * Resend-based reset flow), then logs the action with action
 * "force-password-reset" through this route.
 */
import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { logAdminAction, verifyAdmin } from "@/lib/admin-api-auth"
import { sendAccountBanEmail } from "@/lib/account-status-email"

export const runtime = "nodejs"

const ACTIONS = ["reset-otp-skip", "lock", "unlock", "ban", "unban", "force-password-reset"] as const
type SecurityAction = (typeof ACTIONS)[number]

export async function POST(request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  try {
    const { adminId, adminEmail, db } = await verifyAdmin(request)
    const { userId } = await context.params
    const body = await request.json().catch(() => ({}))
    const action = body.action as SecurityAction
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : ""

    if (!userId || !ACTIONS.includes(action)) {
      return NextResponse.json({ error: "Unknown security action." }, { status: 400 })
    }
    if ((action === "ban" || action === "lock") && !reason) {
      return NextResponse.json({ error: "A reason is required for this action." }, { status: 400 })
    }
    if (userId === adminId) {
      return NextResponse.json({ error: "You cannot run security actions on your own account." }, { status: 400 })
    }

    const userRef = db.collection("users").doc(userId)
    const userSnap = await userRef.get()
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User not found." }, { status: 404 })
    }
    const userData = userSnap.data() || {}
    const targetEmail = String(userData.email || "")

    if (action === "force-password-reset") {
      // Logged only — the reset mail itself is sent by the profile page
      // through POST /api/auth/forgot-password (the existing Resend flow).
      await logAdminAction(db, { action, adminId, adminEmail, targetUserId: userId, targetEmail, reason })
      return NextResponse.json({ ok: true })
    }

    const updates: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() }
    if (action === "reset-otp-skip") {
      updates.otpVerifiedUntil = FieldValue.delete()
      updates.lastOtpVerifiedAt = FieldValue.delete()
      updates.trustedDevices = FieldValue.delete()
    } else if (action === "lock") {
      updates.accountStatus = "suspended"
      updates.suspensionReason = reason
    } else if (action === "unlock") {
      updates.accountStatus = "active"
      updates.suspensionReason = FieldValue.delete()
    } else if (action === "ban") {
      updates.isBanned = true
      updates.accountStatus = "banned"
      updates.banReason = reason
    } else if (action === "unban") {
      updates.isBanned = false
      updates.accountStatus = "active"
      updates.banReason = FieldValue.delete()
    }

    await userRef.update(updates)
    await logAdminAction(db, { action, adminId, adminEmail, targetUserId: userId, targetEmail, reason })
    // Ban/unban notice to the user, only on an actual state change.
    if (action === "ban" && userData.isBanned !== true) {
      await sendAccountBanEmail({ userData, banned: true, reason })
    } else if (action === "unban" && userData.isBanned === true) {
      await sendAccountBanEmail({ userData, banned: false })
    }
    return NextResponse.json({ ok: true })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    console.error("[ADMIN_USER_SECURITY]", error?.message || error)
    return NextResponse.json({ error: "Security action failed" }, { status })
  }
}
