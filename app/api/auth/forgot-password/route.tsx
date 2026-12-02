import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { Resend } from "resend"
import { passwordResetEmail } from "@/lib/email-templates"
import { langOf } from "@/lib/email"

export async function POST(request: NextRequest) {
  try {
    console.log("🔍 Password reset API called")

    const { email } = await request.json()

    if (!email) {
      console.log("❌ Missing email")
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    const normalizedEmail = email.trim().toLowerCase()
    console.log("📧 Processing password reset for:", normalizedEmail)

    const resendApiKey = process.env.RESEND_API_KEY
    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY is not configured")
    }

    const resend = new Resend(resendApiKey)

    // Initialize Firebase Admin
    const { db } = ensureAdminInitialized()
    console.log("✅ Firebase Admin initialized")

    // Check if user exists
    const usersRef = db.collection("users")
    const userQuery = await usersRef.where("email", "==", normalizedEmail).limit(1).get()

    if (userQuery.empty) {
      console.log("⚠️ User not found, but returning success for security")
      // Always return success to prevent email enumeration
      return NextResponse.json({
        success: true,
        message: "If an account exists with this email, you will receive a password reset link.",
      })
    }

    const userDoc = userQuery.docs[0]
    const userId = userDoc.id
    const userData = userDoc.data()
    console.log("✅ User found:", userId)

    // Generate secure reset token
    const resetToken = generateSecureToken()
    const expiresAt = new Date(Date.now() + 3600000) // 1 hour from now

    console.log("🔑 Generated reset token")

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

    console.log("✅ Token stored in Firestore with ID:", tokenRef.id)

    // Build reset link
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://zamzaminvest.com"
    const resetLink = `${baseUrl}/auth/reset-password?token=${resetToken}&email=${encodeURIComponent(normalizedEmail)}`

    console.log("🔗 Reset link created")

    // Send email with both HTML and plain text versions
    const userName = userData.name || userData.fullName || normalizedEmail.split("@")[0]
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    const resetEmail = passwordResetEmail({
      name: userName,
      resetUrl: resetLink,
      expiryMinutes: Math.max(1, Math.round((new Date(expiresAt).getTime() - Date.now()) / 60000)),
      lang: langOf(userData),
    })
    const htmlBody = resetEmail.html
    const textBody = resetEmail.text

    console.log("📧 Sending email from:", fromEmail)

    try {
      const emailResult = await resend.emails.send({
        from: `Zamzam Invest <${fromEmail}>`,
        to: normalizedEmail,
        replyTo: "support@zamzaminvest.com",
        subject: resetEmail.subject,
        html: htmlBody,
        text: textBody,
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
        console.error("❌ Resend error:", emailResult.error)
        throw new Error(emailResult.error.message)
      }

      console.log("✅ Email sent successfully via Resend!")
      console.log("📬 Resend Email ID:", emailResult.data?.id)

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

      console.log("✅ Email delivery logged")
    } catch (emailError: any) {
      console.error("❌ Failed to send email:", emailError)

      // Log failed email
      await db.collection("email_logs").add({
        to: normalizedEmail,
        from: fromEmail,
        subject: "Reset Your Zamzam Invest Password",
        type: "password_reset",
        status: "failed",
        error: emailError.message,
        attemptedAt: new Date(),
        userId: userId,
        tokenId: tokenRef.id,
      })

      throw emailError
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists with this email, you will receive a password reset link.",
    })
  } catch (error: any) {
    console.error("❌ Password reset error:", {
      message: error.message,
      stack: error.stack,
    })

    return NextResponse.json(
      {
        error: "Failed to process password reset request",
        details: error.message,
      },
      { status: 500 },
    )
  }
}

// Generate cryptographically secure token
function generateSecureToken(): string {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("")
}
