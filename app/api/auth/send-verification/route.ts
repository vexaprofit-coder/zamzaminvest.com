import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { sendZamzamEmail, displayNameOf, langOf } from "@/lib/email"
import { welcomeEmail } from "@/lib/email-templates"
import { sendAdminSignupAlert } from "@/lib/admin-signup-alert"

/**
 * POST /api/auth/send-verification
 *
 * Sends the Zamzam Invest email-verification mail via Resend (branded
 * welcomeEmail template, EN/AR/UR) — NOT via Firebase's built-in mail.
 * Firebase's console refuses template updates for project vexa-a7d64
 * ("Email template updates are currently unavailable for this project"),
 * so its verification mail still comes from noreply@vexa-a7d64.firebaseapp.com.
 *
 * Mirrors the password-reset flow (app/api/auth/forgot-password):
 * token in `email_tokens`, 24h expiry, single-use, link to
 * /auth/verify-email. The caller's Firebase ID token is verified
 * server-side — a client-supplied userId/email is never trusted.
 */

const MAX_SENDS_PER_HOUR = 5
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000

function generateSecureToken(): string {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

export async function POST(request: NextRequest) {
  try {
    const { idToken, lang } = await request.json().catch(() => ({}))

    if (!idToken || typeof idToken !== "string") {
      return NextResponse.json({ error: "Sign-in required. Please log in and try again." }, { status: 401 })
    }

    let admin
    try {
      admin = ensureAdminInitialized()
    } catch {
      console.error("❌ send-verification: Firebase Admin SDK not configured")
      return NextResponse.json(
        { error: "Email verification is not configured yet. Please contact support." },
        { status: 503 },
      )
    }
    const { db, auth } = admin

    // Verify the caller's identity from their Firebase ID token.
    let decoded
    try {
      decoded = await auth.verifyIdToken(idToken)
    } catch {
      return NextResponse.json({ error: "Session expired. Please log in and try again." }, { status: 401 })
    }
    const userId = decoded.uid
    const tokenEmail = String(decoded.email || "").trim().toLowerCase()
    if (!tokenEmail) {
      return NextResponse.json({ error: "No email address on this account." }, { status: 400 })
    }

    const userRef = db.collection("users").doc(userId)
    const userSnap = await userRef.get()
    if (!userSnap.exists) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 })
    }
    const userData = userSnap.data() || {}

    if (userData.emailVerified === true) {
      return NextResponse.json({ success: true, alreadyVerified: true, message: "Email is already verified." })
    }

    // Admin alert on new email signup: this route runs right after
    // signup; the 24h freshness guard + idempotent claim inside the
    // helper mean verification resends for old users never alert.
    const createdMs = userData.createdAt?.toDate ? userData.createdAt.toDate().getTime() : 0
    if (createdMs && Date.now() - createdMs < 24 * 60 * 60 * 1000) {
      await sendAdminSignupAlert({
        db,
        uid: userId,
        email: String(userData.email || tokenEmail).trim().toLowerCase(),
        name: displayNameOf(userData),
        source: "email",
        referralCode: userData.referredBy || null,
      })
    }

    // Always mail the email on the account, never a client-supplied address.
    const accountEmail = String(userData.email || tokenEmail).trim().toLowerCase()

    // Rate limit: max 5 verification mails per hour. Index-free on purpose
    // (single-field query, filtered in code) so no composite index is needed.
    const recentSnap = await db.collection("email_tokens").where("userId", "==", userId).limit(25).get()
    const oneHourAgo = Date.now() - 60 * 60 * 1000
    const sentLastHour = recentSnap.docs.filter((d) => {
      const data = d.data()
      if (data.type !== "email_verification") return false
      const created = data.createdAt?.toDate ? data.createdAt.toDate().getTime() : 0
      return created > oneHourAgo
    }).length
    if (sentLastHour >= MAX_SENDS_PER_HOUR) {
      return NextResponse.json(
        { error: "Too many verification emails sent. Please wait an hour and try again." },
        { status: 429 },
      )
    }

    const token = generateSecureToken()
    const expiresAt = new Date(Date.now() + TOKEN_TTL_MS)
    await db.collection("email_tokens").add({
      userId,
      email: accountEmail,
      token,
      type: "email_verification",
      expiresAt,
      createdAt: new Date(),
      used: false,
    })

    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://zamzaminvest.com"
    const verifyUrl = `${baseUrl}/auth/verify-email?token=${token}&email=${encodeURIComponent(accountEmail)}`
    const emailLang = lang === "ar" || lang === "ur" || lang === "en" ? lang : langOf(userData)
    const mail = welcomeEmail({ name: displayNameOf(userData), verifyUrl, lang: emailLang })

    // sendZamzamEmail never throws; without RESEND_API_KEY it queues to the
    // `mail` collection for the Firestore Send Email extension instead.
    const resendConfigured = !!process.env.RESEND_API_KEY?.startsWith("re_")
    const result = await sendZamzamEmail({ to: accountEmail, email: mail, templateId: "welcome" })

    await userRef.set(
      {
        lastVerificationEmailSent: new Date(),
        verificationEmailCount: Number(userData.verificationEmailCount || 0) + 1,
      },
      { merge: true },
    )

    if (!result.ok) {
      // Token stays valid — the user can re-request the link.
      console.error("❌ send-verification: email failed:", result.error)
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
      queued: !resendConfigured,
      message: resendConfigured
        ? "Verification email sent. Please check your inbox."
        : "Verification email queued — it will be sent once email delivery is configured.",
    })
  } catch (error: any) {
    console.error("❌ send-verification error:", error?.message)
    return NextResponse.json({ error: "Failed to send verification email" }, { status: 500 })
  }
}
