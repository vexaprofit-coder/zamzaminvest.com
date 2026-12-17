/**
 * POST /api/verify-otp-server — server-side login-code check (SECURITY AUDIT 2026-12-04).
 *
 * Hardened:
 * - OTPs are generated server-side only (POST /api/send-login-otp); this
 *   route only compares. The code is never logged.
 * - Attempt limit: 5 wrong guesses deletes the code (6-digit codes are
 *   brute-forceable without one). Comparison is timing-safe.
 * - Banned / disabled accounts cannot complete login through an OTP.
 * - Uses the shared Admin SDK init (lib/firebase-admin) instead of its
 *   own duplicate initializer.
 * - Errors never leak internals (`details` / stack removed).
 *
 * On success it mints a Firebase custom token for the user and records
 * the 48h OTP window server-side (users/{uid}.otpVerifiedUntil) plus the
 * trusted-device hash (users/{uid}.trustedDevices). The next password
 * login skips the OTP only inside that window AND on a trusted device;
 * a new device always gets a code (owner decision 2026-12-17).
 */
import { timingSafeEqual } from "crypto"
import { type NextRequest, NextResponse } from "next/server"
import { Timestamp } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const MAX_ATTEMPTS = 5

const safeEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  try {
    return timingSafeEqual(bufA, bufB)
  } catch {
    return false
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId, otp, deviceIdHash } = await request.json().catch(() => ({}))

    if (!userId || typeof userId !== "string" || !otp || typeof otp !== "string") {
      return NextResponse.json({ error: "User ID and OTP are required" }, { status: 400 })
    }
    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: "Invalid OTP. Please try again." }, { status: 400 })
    }

    const { auth: adminAuth, db: adminDb } = ensureAdminInitialized()

    const otpDoc = await adminDb.collection("user_otps").doc(userId).get()

    if (!otpDoc.exists) {
      return NextResponse.json({ error: "No OTP found. Please request a new one." }, { status: 404 })
    }

    const otpData = otpDoc.data() || {}

    // Check if OTP has expired
    const now = new Date()
    const expiresAt = otpData.expiresAt?.toDate?.()

    if (!expiresAt || now > expiresAt) {
      await adminDb.collection("user_otps").doc(userId).delete()
      return NextResponse.json({ error: "OTP has expired. Please request a new one." }, { status: 400 })
    }

    // Attempt limit: too many wrong guesses burns the code.
    const attempts = Number(otpData.attempts || 0)
    if (attempts >= MAX_ATTEMPTS) {
      await adminDb.collection("user_otps").doc(userId).delete()
      return NextResponse.json(
        { error: "Too many wrong attempts. Please request a new code." },
        { status: 400 },
      )
    }

    if (!safeEqual(String(otpData.otp || ""), otp)) {
      await adminDb
        .collection("user_otps")
        .doc(userId)
        .set({ attempts: attempts + 1 }, { merge: true })
      return NextResponse.json({ error: "Invalid OTP. Please try again." }, { status: 400 })
    }

    // Delete the used OTP (single-use)
    await adminDb.collection("user_otps").doc(userId).delete()

    // Get user data
    const userDoc = await adminDb.collection("users").doc(userId).get()
    const userData = userDoc.data()

    if (!userData) {
      return NextResponse.json({ error: "User data not found" }, { status: 404 })
    }

    // Banned / disabled accounts cannot sign in through an OTP.
    if (userData.isBanned === true || userData.accountStatus === "banned" || userData.isActive === false) {
      return NextResponse.json({ error: "This account is disabled. Please contact support." }, { status: 403 })
    }

    // Generate custom token
    const customToken = await adminAuth.createCustomToken(userId)

    // OTP verified — record the 48h window + trusted device SERVER-SIDE
    // on users/{uid}. login() skips the OTP only while otpVerifiedUntil
    // is in the future AND this browser's device hash is trusted; a new
    // device always gets a code. Only a SHA-256 hash is stored, never
    // the raw device id. Best-effort: if this write fails the login
    // still succeeds, the user just gets an OTP again next time.
    try {
      const verifiedAt = Timestamp.now()
      const validDeviceHash =
        typeof deviceIdHash === "string" && /^[a-f0-9]{64}$/.test(deviceIdHash) ? deviceIdHash : null
      const existingDevices = Array.isArray(userData.trustedDevices) ? userData.trustedDevices : []
      const trustedDevices = validDeviceHash
        ? [
            ...existingDevices.filter(
              (entry: any) => entry && typeof entry === "object" && entry.hash !== validDeviceHash,
            ),
            { hash: validDeviceHash, trustedAt: verifiedAt },
          ].slice(-10)
        : existingDevices
      await adminDb
        .collection("users")
        .doc(userId)
        .update({
          lastOtpVerifiedAt: verifiedAt,
          otpVerifiedUntil: Timestamp.fromMillis(Date.now() + 48 * 60 * 60 * 1000),
          trustedDevices,
          updatedAt: verifiedAt,
        })
    } catch (stampError) {
      console.error("⚠️ Could not record OTP 48h window (login still succeeds):", stampError)
    }

    return NextResponse.json({
      success: true,
      token: customToken,
      user: {
        id: userId,
        email: userData.email || "",
        displayName: userData.displayName,
        role: userData.role || "user",
        emailVerified: userData.emailVerified || false,
        isActive: userData.isActive || false,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phone: userData.phone,
        referralCode: userData.referralCode,
        referredBy: userData.referredBy,
        twoFactorEnabled: userData.twoFactorEnabled || false,
        accountStatus: userData.accountStatus || "pending_verification",
      },
    })
  } catch (error: any) {
    console.error("[VERIFY_OTP_SERVER]", error?.message || error)
    return NextResponse.json({ error: "OTP verification failed" }, { status: 500 })
  }
}
