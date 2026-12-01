import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { Resend } from "resend"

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

    const expiryTime = new Date(expiresAt).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })

    const htmlBody = createAntiSpamEmailTemplate(userName, resetLink, expiryTime)
    const textBody = createPlainTextVersion(userName, resetLink, expiryTime)

    console.log("📧 Sending email from:", fromEmail)

    try {
      const emailResult = await resend.emails.send({
        from: `Zamzam Invest <${fromEmail}>`,
        to: normalizedEmail,
        replyTo: "support@zamzaminvest.com",
        subject: "Reset Your Zamzam Invest Password",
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

// Plain text version for better deliverability
function createPlainTextVersion(userName: string, resetLink: string, expiryTime: string): string {
  return `
Hello ${userName},

We received a request to reset your Zamzam Invest account password.

To reset your password, click this link or copy it into your browser:
${resetLink}

This link expires at ${expiryTime} (1 hour from now).

IMPORTANT SECURITY INFORMATION:
- Only use this link if you requested a password reset
- Never share this link with anyone
- Zamzam Invest will never ask for your password via email

If you didn't request this password reset, please ignore this email or contact our support team at support@zamzaminvest.com

Best regards,
The Zamzam Invest Team

---
© ${new Date().getFullYear()} Zamzam Invest. All rights reserved.
Visit: https://zamzaminvest.com
Contact: support@zamzaminvest.com
  `.trim()
}

// Simplified anti-spam HTML template
function createAntiSpamEmailTemplate(userName: string, resetLink: string, expiryTime: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Password</title>
</head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background-color:#f4f4f4;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f4;padding:20px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff;border-radius:8px;overflow:hidden;max-width:100%;">
          
          <!-- Header -->
          <tr>
            <td style="background-color:#4f46e5;padding:30px;text-align:center;">
              <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:normal;">Zamzam Invest</h1>
              <p style="color:#e0e7ff;margin:10px 0 0;font-size:14px;">Password Reset Request</p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:40px 30px;">
              <p style="color:#333;font-size:16px;line-height:24px;margin:0 0 20px;">Hello ${userName},</p>
              
              <p style="color:#333;font-size:16px;line-height:24px;margin:0 0 20px;">
                We received a request to reset your Zamzam Invest account password. Click the button below to create a new password:
              </p>

              <!-- Button -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:30px 0;">
                <tr>
                  <td align="center">
                    <a href="${resetLink}" style="display:inline-block;background-color:#4f46e5;color:#ffffff;text-decoration:none;padding:14px 40px;border-radius:6px;font-size:16px;font-weight:bold;">Reset Password</a>
                  </td>
                </tr>
              </table>

              <p style="color:#666;font-size:14px;line-height:20px;margin:20px 0;">
                Or copy this link into your browser:
              </p>

              <div style="background-color:#f9fafb;padding:12px;border-radius:4px;border:1px solid #e5e7eb;margin:15px 0;word-break:break-all;">
                <a href="${resetLink}" style="color:#4f46e5;text-decoration:none;font-size:13px;">${resetLink}</a>
              </div>

              <!-- Security Info -->
              <div style="background-color:#fef3c7;border-left:4px solid #f59e0b;padding:15px;margin:25px 0;border-radius:4px;">
                <p style="color:#92400e;margin:0 0 8px;font-weight:bold;font-size:14px;">Security Notice</p>
                <p style="color:#92400e;margin:0;font-size:13px;line-height:20px;">
                  This link expires at ${expiryTime}. If you didn't request this reset, please ignore this email or contact support.
                </p>
              </div>

              <p style="color:#666;font-size:14px;line-height:20px;margin:20px 0 0;">
                Best regards,<br>
                The Zamzam Invest Team
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f9fafb;padding:20px 30px;text-align:center;border-top:1px solid #e5e7eb;">
              <p style="color:#9ca3af;font-size:12px;margin:0 0 8px;">
                © ${new Date().getFullYear()} Zamzam Invest. All rights reserved.
              </p>
              <p style="color:#9ca3af;font-size:12px;margin:0;">
                <a href="https://zamzaminvest.com" style="color:#4f46e5;text-decoration:none;">Website</a> • 
                <a href="mailto:support@zamzaminvest.com" style="color:#4f46e5;text-decoration:none;">Support</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim()
}
