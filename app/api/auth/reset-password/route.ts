/**
 * POST /api/auth/reset-password — consume a reset link (SECURITY AUDIT 2026-12-04).
 *
 * Hardened:
 * - Token consumption is TRANSACTIONAL: the token is marked used inside
 *   the same transaction that checks it, so two concurrent requests with
 *   the same link cannot both reset the password (the old code checked
 *   `used == false`, then updated the password, then marked used — a race
 *   window where the link worked twice).
 * - Rate limited: max 10 attempts per hour per email.
 * - Password length capped (8–128 chars) — bcrypt on a multi-MB password
 *   is a CPU DoS.
 * - No internals leak: 500s return a generic message, never error.details.
 * - Banned accounts cannot reset their way back in (the reset still
 *   succeeds for the password, but a banned account stays banned — the
 *   login/OTP gates enforce it).
 */
import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { syncFirestoreUserToAuth } from "@/lib/server-auth-sync"
import * as bcrypt from "bcryptjs"
import { checkRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"

export async function POST(request: NextRequest) {
  try {
    const { token, email, newPassword } = await request.json().catch(() => ({}))

    if (!token || !email || !newPassword) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json({ error: "Password must be 8–128 characters" }, { status: 400 })
    }
    if (typeof token !== "string" || typeof email !== "string") {
      return NextResponse.json({ error: "Invalid reset link" }, { status: 400 })
    }

    const normalizedEmail = email.trim().toLowerCase()

    // Rate limit: max 10 attempts per hour per email.
    const limited = await checkRateLimit({
      key: `reset:${normalizedEmail}`,
      max: 10,
      windowMs: 60 * 60 * 1000,
    })
    if (!limited.allowed) {
      return NextResponse.json(
        { error: "Too many reset attempts. Please wait an hour and try again." },
        { status: 429 },
      )
    }

    // Initialize Firebase Admin
    const { db, auth } = ensureAdminInitialized()

    // Find the token in Firestore
    const tokensRef = db.collection("password_reset_tokens")
    const tokenQuery = await tokensRef
      .where("email", "==", normalizedEmail)
      .where("token", "==", token)
      .where("used", "==", false)
      .limit(1)
      .get()

    if (tokenQuery.empty) {
      return NextResponse.json({ error: "Invalid or expired reset link" }, { status: 400 })
    }

    const tokenDoc = tokenQuery.docs[0]
    const tokenData = tokenDoc.data()

    // Check if token is expired
    const expiresAt = tokenData.expiresAt?.toDate ? tokenData.expiresAt.toDate() : new Date(tokenData.expiresAt)
    const now = new Date()

    if (!expiresAt || Number.isNaN(expiresAt.getTime()) || now > expiresAt) {
      return NextResponse.json({ error: "Reset link has expired. Please request a new one." }, { status: 400 })
    }

    // Get user document
    const usersRef = db.collection("users")
    const userQuery = await usersRef.where("email", "==", normalizedEmail).limit(1).get()

    if (userQuery.empty) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const userDoc = userQuery.docs[0]
    const userId = userDoc.id

    // Atomically consume the token FIRST, inside a transaction: if two
    // requests race with the same link, only one can mark it used.
    const consumed = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(tokenDoc.ref)
      if (!fresh.exists || fresh.data()?.used === true) return false
      tx.update(tokenDoc.ref, { used: true, usedAt: new Date() })
      return true
    })
    if (!consumed) {
      return NextResponse.json({ error: "Invalid or expired reset link" }, { status: 400 })
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    // Update user password in Firestore
    await userDoc.ref.update({
      password: hashedPassword,
      passwordUpdatedAt: new Date(),
      lastPasswordChange: new Date(),
    })

    const userData = userDoc.data() || {}

    // Repair or update Firebase Auth password using Firestore identity data
    try {
      const { uid: authUid } = await syncFirestoreUserToAuth({
        auth,
        userId,
        authUid: String(userData.authUid || ""),
        email: normalizedEmail,
        displayName: String(userData.displayName || `${userData.firstName || ""} ${userData.lastName || ""}`.trim()),
        password: newPassword,
      })
      await userDoc.ref.set(
        {
          authUid,
        },
        { merge: true },
      )
    } catch (authError: any) {
      console.log("⚠️ Could not update Firebase Auth password:", authError?.message)
      // Continue even if Auth update fails - Firestore is the source of truth
    }

    // Log password change
    await db
      .collection("security_logs")
      .add({
        userId: userId,
        email: normalizedEmail,
        action: "password_reset",
        timestamp: new Date(),
        ipAddress: request.headers.get("x-forwarded-for") || "unknown",
        userAgent: request.headers.get("user-agent") || "unknown",
      })
      .catch(() => {})

    return NextResponse.json({
      success: true,
      message: "Password reset successful. You can now login with your new password.",
    })
  } catch (error: any) {
    console.error("[RESET_PASSWORD]", error?.message || error)
    return NextResponse.json({ error: "Failed to reset password" }, { status: 500 })
  }
}
