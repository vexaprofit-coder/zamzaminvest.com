import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { sendZamzamEmail, displayNameOf, langOf } from "@/lib/email"
import { emailChangeEmail } from "@/lib/email-templates"

/**
 * POST /api/auth/request-email-change
 *
 * Starts an email change the Resend way — the same token flow as
 * verification and password reset. The caller must have re-authenticated
 * with their current password moments ago (the client does that first);
 * the ID token's auth_time must be less than 10 minutes old, so a stale
 * session alone can never move an account to a new address.
 *
 * Token in `email_tokens`, type "email_change", 24h, single-use. Branded
 * emailChangeEmail template (EN/AR/UR) goes to the NEW address with a link
 * to /auth/verify-email; POST /api/auth/verify-email applies the change
 * server-side (Firestore + Firebase Auth) and notifies the old address.
 * Nothing here touches Firebase's built-in mail.
 */

const MAX_SENDS_PER_HOUR = 3
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000
const RECENT_AUTH_MS = 10 * 60 * 1000

function generateSecureToken(): string {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

export async function POST(request: NextRequest) {
  try {
    const { idToken, newEmail } = await request.json().catch(() => ({}))

    if (!idToken || typeof idToken !== "string" || !newEmail || typeof newEmail !== "string") {
      return NextResponse.json({ error: "Sign-in and a new email address are required." }, { status: 400 })
    }
    const normalizedNew = newEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedNew)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 })
    }

    let admin
    try {
      admin = ensureAdminInitialized()
    } catch {
      console.error("❌ request-email-change: Firebase Admin SDK not configured")
      return NextResponse.json(
        { error: "Email change is not configured yet. Please contact support." },
        { status: 503 },
      )
    }
    const { db, auth } = admin

    // Verify the caller's identity from their Firebase ID token.
    let decoded
    try {
      decoded = await auth.verifyIdToken(idToken)
    } catch {
      return NextResponse.json({ error: "Session expired. Please log in again." }, { status: 401 })
    }
    const userId = decoded.uid
    const authTimeMs = Number(decoded.auth_time || 0) * 1000
    if (!authTimeMs || Date.now() - authTimeMs > RECENT_AUTH_MS) {
      return NextResponse.json(
        { error: "Please enter your current password again to confirm this change." },
        { status: 401 },
      )
    }

    const userRef = db.collection("users").doc(userId)
    const userSnap = await userRef.get()
    if (!userSnap.exists) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 })
    }
    const userData = userSnap.data() || {}
    const currentEmail = String(userData.email || decoded.email || "").trim().toLowerCase()
    if (!currentEmail) {
      return NextResponse.json({ error: "No email address on this account." }, { status: 400 })
    }
    if (normalizedNew === currentEmail) {
      return NextResponse.json({ error: "This is already your email address." }, { status: 400 })
    }

    // The new address must not belong to another account.
    const clash = await db.collection("users").where("email", "==", normalizedNew).limit(1).get()
    if (!clash.empty && clash.docs[0].id !== userId) {
      return NextResponse.json({ error: "This email is already in use." }, { status: 409 })
    }

    // Rate limit: max 3 change mails per hour. Index-free on purpose
    // (single-field query, filtered in code) so no composite index is needed.
    const recentSnap = await db.collection("email_tokens").where("userId", "==", userId).limit(25).get()
    const oneHourAgo = Date.now() - 60 * 60 * 1000
    const sentLastHour = recentSnap.docs.filter((d) => {
      const data = d.data()
      if (data.type !== "email_change") return false
      const created = data.createdAt?.toDate ? data.createdAt.toDate().getTime() : 0
      return created > oneHourAgo
    }).length
    if (sentLastHour >= MAX_SENDS_PER_HOUR) {
      return NextResponse.json(
        { error: "Too many email change requests. Please wait an hour and try again." },
        { status: 429 },
      )
    }

    const token = generateSecureToken()
    const expiresAt = new Date(Date.now() + TOKEN_TTL_MS)
    await db.collection("email_tokens").add({
      userId,
      email: normalizedNew,
      token,
      type: "email_change",
      expiresAt,
      createdAt: new Date(),
      used: false,
    })

    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://zamzaminvest.com"
    const verifyUrl = `${baseUrl}/auth/verify-email?token=${token}&email=${encodeURIComponent(normalizedNew)}`
    const mail = emailChangeEmail({
      name: displayNameOf(userData),
      newEmail: normalizedNew,
      verifyUrl,
      lang: langOf(userData),
    })
    const result = await sendZamzamEmail({ to: normalizedNew, email: mail, templateId: "email_change" })

    await userRef.set(
      {
        pendingEmailChange: normalizedNew,
        emailChangeRequestedAt: new Date(),
      },
      { merge: true },
    )

    if (!result.ok) {
      // Token stays valid — the user can re-request the link.
      console.error("❌ request-email-change: email failed:", result.error)
      return NextResponse.json(
        {
          error:
            "Verification email could not be sent right now. Please try again shortly — your link can be re-requested.",
          details: result.error,
        },
        { status: 500 },
      )
    }

    return NextResponse.json({
      success: true,
      message: "Verification email sent to your new address. Click its link to complete the change.",
    })
  } catch (error: any) {
    console.error("❌ request-email-change error:", error?.message)
    return NextResponse.json({ error: "Failed to request email change" }, { status: 500 })
  }
}
