import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

/**
 * POST /api/auth/verify-email
 *
 * Validates a Zamzam verification link server-side (Admin SDK, so
 * Firestore rules never gate it) and marks the user verified. This is
 * the ONLY place a user becomes verified from a link — no client code
 * may set emailVerified on its own.
 *
 * Primary store: `email_tokens`, type "email_verification" (created by
 * POST /api/auth/send-verification, 24h, single-use).
 * Legacy fallback: `activationTokens` (old custom mails + the email-change
 * flow) — same validation, same single-use marking, so links already sent
 * keep working.
 *
 * On success it sets the Firestore flag (users/{uid}.emailVerified = true
 * + emailVerifiedAt) and, best-effort, Firebase Auth's own flag via Admin
 * SDK updateUser when admin credentials are configured. If the Admin SDK
 * update fails, verification still succeeds — Firestore is the source of
 * truth for every gate in the app.
 */

export async function POST(request: NextRequest) {
  try {
    const { token, email } = await request.json().catch(() => ({}))

    if (!token || typeof token !== "string" || !email || typeof email !== "string") {
      return NextResponse.json({ error: "Invalid verification link." }, { status: 400 })
    }
    const normalizedEmail = email.trim().toLowerCase()

    let admin
    try {
      admin = ensureAdminInitialized()
    } catch {
      console.error("❌ verify-email: Firebase Admin SDK not configured")
      return NextResponse.json(
        { error: "Verification is not configured yet. Please contact support." },
        { status: 503 },
      )
    }
    const { db, auth } = admin

    // 1) New Resend flow: email_tokens / email_verification.
    let tokenDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null
    let tokenData: FirebaseFirestore.DocumentData | null = null
    let legacyType: string | null = null

    const tokenSnap = await db.collection("email_tokens").where("token", "==", token).limit(10).get()
    for (const d of tokenSnap.docs) {
      const data = d.data()
      if (data.email === normalizedEmail && data.type === "email_verification" && data.used !== true) {
        tokenDoc = d
        tokenData = data
        break
      }
    }

    // 2) Legacy fallback: activationTokens (old custom mails, email-change).
    if (!tokenDoc) {
      const legacySnap = await db.collection("activationTokens").where("token", "==", token).limit(10).get()
      for (const d of legacySnap.docs) {
        const data = d.data()
        if (data.email === normalizedEmail && data.used !== true) {
          tokenDoc = d
          tokenData = data
          legacyType = String(data.type || "")
          break
        }
      }
    }

    if (!tokenDoc || !tokenData) {
      return NextResponse.json(
        { error: "Invalid or expired verification link. Please request a new one." },
        { status: 400 },
      )
    }

    const rawExpires = tokenData.expiresAt
    const expiresAt = rawExpires?.toDate ? rawExpires.toDate() : rawExpires ? new Date(rawExpires) : null
    if (!expiresAt || Number.isNaN(expiresAt.getTime()) || new Date() > expiresAt) {
      return NextResponse.json(
        { error: "Verification link has expired. Please request a new one." },
        { status: 400 },
      )
    }

    // The token's userId is authoritative when present; otherwise look up by email.
    let userRef: FirebaseFirestore.DocumentReference | null = null
    let userData: FirebaseFirestore.DocumentData | null = null
    if (tokenData.userId) {
      const s = await db.collection("users").doc(String(tokenData.userId)).get()
      if (s.exists) {
        userRef = s.ref
        userData = s.data() || {}
      }
    }
    if (!userRef) {
      const q = await db.collection("users").where("email", "==", normalizedEmail).limit(1).get()
      if (q.empty) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 })
      }
      userRef = q.docs[0].ref
      userData = q.docs[0].data() || {}
    }

    // Single-use: mark the token used before flipping any flags.
    await tokenDoc.ref.update({ used: true, usedAt: new Date() })

    const updates: Record<string, unknown> = {
      emailVerified: true,
      emailVerifiedAt: new Date(),
    }
    if (legacyType === "email_change") {
      // The token's email IS the new address (mirrors the old client flow).
      updates.email = normalizedEmail
      updates.emailChangedAt = new Date()
    } else if (userData?.isActive !== true || userData?.accountStatus !== "active") {
      // First verification also activates the account (mirrors /activate-account).
      updates.isActive = true
      updates.accountStatus = "active"
      updates.activatedAt = new Date()
      updates.registrationStep = "completed"
    }
    await userRef.update(updates)

    // Best-effort: keep Firebase Auth's own emailVerified flag in sync.
    // Never fails the verification if Admin SDK cannot do it.
    try {
      const authUid = String(userData?.authUid || userRef.id)
      await auth.updateUser(authUid, { emailVerified: true })
    } catch (e: any) {
      console.log("⚠️ verify-email: could not sync Firebase Auth flag:", e?.message)
    }

    await db
      .collection("security_logs")
      .add({ userId: userRef.id, email: normalizedEmail, action: "email_verified", timestamp: new Date() })
      .catch(() => {})

    return NextResponse.json({ success: true, message: "Email verified successfully!" })
  } catch (error: any) {
    console.error("❌ verify-email error:", error?.message)
    return NextResponse.json({ error: "Failed to verify email. Please try again." }, { status: 500 })
  }
}
