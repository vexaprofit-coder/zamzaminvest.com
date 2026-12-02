import { type NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"
import { loginCodeEmail } from "@/lib/email-templates"

export async function POST(request: NextRequest) {
  try {
    const { email, otp, userId } = await request.json()

    if (!email || !otp) {
      return NextResponse.json({ error: "Email and OTP are required" }, { status: 400 })
    }

    console.log(`📧 API: Sending login code to ${email}`)

    // Initialize Resend
    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      console.error("❌ RESEND_API_KEY not configured")
      return NextResponse.json({ error: "Email service not configured" }, { status: 500 })
    }

    const resend = new Resend(apiKey)
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    // Branded Zamzam template (green/gold, EN/AR/UR) — NOT the old inline
    // purple template. The code itself is never logged.
    const codeEmail = loginCodeEmail({
      name: String(email).split("@")[0],
      code: String(otp),
    })

    // Send email
    const { data, error } = await resend.emails.send({
      from: `Zamzam Invest Security <${fromEmail}>`,
      to: email,
      subject: codeEmail.subject,
      html: codeEmail.html,
      text: codeEmail.text,
      headers: {
        "X-Priority": "1",
        "X-MSMail-Priority": "High",
        Importance: "high",
      },
    })

    if (error) {
      console.error("❌ Resend error:", error)
      return NextResponse.json({ error: `Email sending failed: ${error.message}` }, { status: 500 })
    }

    console.log(`✅ OTP email sent successfully. Resend ID: ${data?.id}`)

    return NextResponse.json({
      success: true,
      message: "OTP sent successfully",
      resendId: data?.id,
    })
  } catch (error: any) {
    console.error("❌ Error in send-login-otp API:", error)
    return NextResponse.json({ error: error.message || "Failed to send OTP" }, { status: 500 })
  }
}
