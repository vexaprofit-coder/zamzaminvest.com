import { type NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"

export async function POST(request: NextRequest) {
  try {
    const { email, otp } = await request.json()

    if (!email || !otp) {
      return NextResponse.json({ error: "Email and OTP are required" }, { status: 400 })
    }

    const resendApiKey = process.env.RESEND_API_KEY
    if (!resendApiKey) {
      return NextResponse.json({ error: "Resend API key not configured" }, { status: 500 })
    }

    const resend = new Resend(resendApiKey)

    // From address: env SMTP_FROM_EMAIL, default noreply@zamzaminvest.com
    const from = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    console.log(`📧 Sending OTP email to: ${email} from: ${from}`)

    const { data, error } = await resend.emails.send({
      from: from,
      to: email,
      subject: "🔐 Your Zamzam Invest Login Code - Expires in 10 minutes",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1>🔐 Your Login Verification Code</h1>
          <p>Your verification code is: <strong>${otp}</strong></p>
          <p>This code will expire in 10 minutes.</p>
        </div>
      `,
    })

    if (error) {
      console.error(`❌ Failed to send OTP email:`, error)
      return NextResponse.json({ error: "Failed to send email", details: error }, { status: 500 })
    }

    console.log(`✅ OTP email sent successfully. Resend ID: ${data?.id}`)
    return NextResponse.json({
      success: true,
      message: "OTP email sent successfully",
      resendId: data?.id,
    })
  } catch (error: any) {
    console.error("❌ Error sending OTP email:", error)
    return NextResponse.json({ error: "Internal server error", details: error.message }, { status: 500 })
  }
}
