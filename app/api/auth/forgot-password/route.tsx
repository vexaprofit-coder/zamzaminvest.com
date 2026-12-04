/**
 * POST /api/auth/forgot-password — request a password-reset link (SECURITY AUDIT 2026-12-04).
 *
 * Hardened:
 * - Rate limited: max 3 reset mails per hour per email (was unlimited —
 *   anyone could mail-bomb any address and mint unlimited tokens).
 * - Old unused tokens for the same email are deleted when a new one is
 *   issued, so only the latest link ever works.
 * - No internals leak: 500s return a generic message, never error.details.
 * - Still returns success for unknown emails (no account enumeration).
 */
import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { Resend } from "resend"
import { passwordResetEmail } from "@/lib/email-templates"
import { langOf } from "@/lib/email"
import { checkRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"

const MAX_RESETS_PER_HOUR = 3

const genericSuccess = {
  success: true,
  message: "If an account exists with this email, you will receive a password reset link.",
}

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json().catch(() => ({}))

    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    const normalizedEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 })
    }

    const resendApiKey = process.env.RESEND_API_KEY
    if (!resendApiKey) {
      return NextResponse.json({ error: "Password reset is not configured" }, { status: 503 })
    }

    const resend = new Resend(resendApiKey)

    // Initialize Firebase Admin
    const { db } = ensureAdminInitialized()

    // Check if user exists
    const usersRef = db.collection("users")
    const userQuery = await usersRef.where("email", "==", normalizedEmail).limit(1).get()

    if (userQuery.empty) {
      // Always return success to prevent email enumeration
      return NextResponse.json(genericSuccess)
    }

    const userDoc = userQuery.docs[0]
    const userId = userDoc.id
    const userData = userDoc.data()

    // Rate limit: max 3 reset mails per hour per email.
    const limited = await checkRateLimit({
      key: `forgot:${normalizedEmail}`,
      max: MAX_RESETS_PER_HOUR,
      windowMs: 60 * 60 * 1000,
    })
    if (!limited.allowed) {
      return NextResponse.json(
        { error: "Too many reset requests. Please wait an hour and try again." },
        { status: 429 },
      )
    }

    // Generate secure reset token
    const resetToken = generateSecureToken()
    const expiresAt = new Date(Date.now() + 3600000) // 1 hour from now

    // Invalidate any older unused tokens for this email, so only the
    // latest link works.
    const oldTokens = await db
      .collection("password_reset_tokens")
      .where("email", "==", normalizedEmail)
      .where("used", "==", false)
      .limit(10)
      .get()
    const batch = db.batch()
    oldTokens.docs.forEach((d) => batch.delete(d.ref))
    await batch.commit().catch(() => {})

    // Store token in Firestore
    const tokenRef = db.collection("password_reset_tokens").doc()
    await tokenRef.set({
      userId: userId,
      email: normalizedEmail,
      token: resetToken,
      expiresAt: expiresAt,
      createdAt: new Date(),
      used: false,
      type: "password_reset",
    })

    // Build reset link
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://zamzaminvest.com"
    const resetLink = `${baseUrl}/auth/reset-password?token=${encodeURIComponent(resetToken)}&email=${encodeURIComponent(normalizedEmail)}`

    // Send email with both HTML and plain text versions
    const userName = userData.name || userData.fullName || normalizedEmail.split("@")[0]
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    const resetEmail = passwordResetEmail({
      name: userName,
      resetUrl: resetLink,
      expiryMinutes: Math.max(1, Math.round((new Date(expiresAt).getTime() - Date.now()) / 60000)),
      lang: langOf(userData),
    })

    try {
      const emailResult = await resend.emails.send({
        from: `Zamzam Invest <${fromEmail}>`,
        to: normalizedEmail,
        replyTo: "support@zamzaminvest.com",
        subject: resetEmail.subject,
        html: resetEmail.html,
        text: resetEmail.text,
        headers: {
          "X-Entity-Ref-ID": `reset-${tokenRef.id}`,
          "List-Unsubscribe": `<mailto:unsubscribe@zamzaminvest.com?subject=unsubscribe>`,
          Precedence: "bulk",
        },
        tags: [
          {
            name: "category",
            value: "password_reset",
          },
        ],
      })

      if (emailResult.error) {
        throw new Error(emailResult.error.message)
      }

      // Log successful email
      await db.collection("email_logs").add({
        to: normalizedEmail,
        from: fromEmail,
        subject: "Reset Your Zamzam Invest Password",
        type: "password_reset",
        status: "sent",
        resendId: emailResult.data?.id,
        sentAt: new Date(),
        userId: userId,
        tokenId: tokenRef.id,
      })
    } catch (emailError: any) {
      // Log failed email
      await db
        .collection("email_logs")
        .add({
          to: normalizedEmail,
          from: fromEmail,
          subject: "Reset Your Zamzam Invest Password",
          type: "password_reset",
          status: "failed",
          error: String(emailError?.message || "send failed").slice(0, 500),
          attemptedAt: new Date(),
          userId: userId,
          tokenId: tokenRef.id,
        })
        .catch(() => {})

      throw emailError
    }

    return NextResponse.json(genericSuccess)
  } catch (error: any) {
    console.error("[FORGOT_PASSWORD]", error?.message || error)
    return NextResponse.json({ error: "Failed to process password reset request" }, { status: 500 })
  }
}

// Generate cryptographically secure token
function generateSecureToken(): string {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("")
}
