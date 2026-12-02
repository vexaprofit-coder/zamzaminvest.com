import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { sendZamzamEmail, displayNameOf, langOf } from "@/lib/email"
import { emailChangedNoticeEmail } from "@/lib/email-templates"

/**
 * POST /api/auth/verify-email
 *
 * Validates a Zamzam verification link server-side (Admin SDK, so
 * Firestore rules never gate it) and marks the user verified. This is
 * the ONLY place a user becomes verified from a link — no client code
 * may set emailVerified on its own.
 *
 * Primary store: `email_tokens`, types "email_verification" and
 * "email_change" (created by POST /api/auth/send-verification and POST
 * /api/auth/request-email-change, 24h expiry, single-use).
 * Legacy fallback: `activationTokens` (old custom mails + the old
 * email-change flow) — same validation, same single-use marking, so
 * links already sent keep working.
 *
 * On success it sets the Firestore flag (users/{uid}.emailVerified = true
 * + emailVerifiedAt) and, best-effort, Firebase Auth's own flag via Admin
 * SDK updateUser when admin credentials are configured. For an email
 * change it ALSO moves the address in Firestore and in Firebase Auth and
 * mails a security notice to the OLD address. If the Admin SDK update
 * fails, verification still succeeds — Firestore is the source of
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

    // 1) New Resend flow: email_tokens / email_verification + email_change.
    let tokenDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null
    let tokenData: FirebaseFirestore.DocumentData | null = null
    let tokenType: string | null = null
    let legacyType: string | null = null

    const tokenSnap = await db.collection("email_tokens").where("token", "==", token).limit(10).get()
    for (const d of tokenSnap.docs) {
      const data = d.data()
      if (
        data.email === normalizedEmail &&
        (data.type === "email_verification" || data.type === "email_change") &&
        data.used !== true
      ) {
        tokenDoc = d
        tokenData = data
        tokenType = String(data.type)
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

    const changeType = tokenType || legacyType
    const isEmailChange = changeType === "email_change"
    const oldEmail = String(userData?.email || "").trim().toLowerCase()

    const updates: Record<string, unknown> = {
      emailVerified: true,
      emailVerifiedAt: new Date(),
    }
    if (isEmailChange) {
      // The token's email IS the new address (mirrors the old client flow).
      updates.email = normalizedEmail
      updates.emailChangedAt = new Date()
      updates.pendingEmailChange = null
    } else if (userData?.isActive !== true || userData?.accountStatus !== "active") {
      // First verification also activates the account (mirrors /activate-account).
      updates.isActive = true
      updates.accountStatus = "active"
      updates.activatedAt = new Date()
      updates.registrationStep = "completed"
    }
    await userRef.update(updates)

    // Best-effort: keep Firebase Auth in sync. For an email change the
    // Auth address must move too — otherwise the user could never log in
    // with the new address. Never fails the verification if Admin SDK
    // cannot do it.
    try {
      const authUid = String(userData?.authUid || userRef.id)
      await auth.updateUser(
        authUid,
        isEmailChange ? { email: normalizedEmail, emailVerified: true } : { emailVerified: true },
      )
    } catch (e: any) {
      console.log("⚠️ verify-email: could not sync Firebase Auth:", e?.message)
    }

    // Security notice to the OLD address after an email change.
    // Best-effort — never fails the verification.
    if (isEmailChange && oldEmail && oldEmail !== normalizedEmail) {
      try {
        const notice = emailChangedNoticeEmail({
          name: displayNameOf(userData || {}),
          oldEmail,
          newEmail: normalizedEmail,
          lang: langOf(userData || {}),
        })
        await sendZamzamEmail({ to: oldEmail, email: notice, templateId: "email_changed" })
      } catch (e: any) {
        console.log("⚠️ verify-email: could not notify old address:", e?.message)
      }
    }

    await db
      .collection("security_logs")
      .add({
        userId: userRef.id,
        email: normalizedEmail,
        action: isEmailChange ? "email_changed" : "email_verified",
        timestamp: new Date(),
      })
      .catch(() => {})

    return NextResponse.json({
      success: true,
      message: isEmailChange ? "Email address updated and verified successfully!" : "Email verified successfully!",
    })
  } catch (error: any) {
    console.error("❌ verify-email error:", error?.message)
    return NextResponse.json({ error: "Failed to verify email. Please try again." }, { status: 500 })
  }
}
