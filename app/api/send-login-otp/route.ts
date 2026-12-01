import { type NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"

export async function POST(request: NextRequest) {
  try {
    const { email, otp, userId } = await request.json()

    if (!email || !otp) {
      return NextResponse.json({ error: "Email and OTP are required" }, { status: 400 })
    }

    console.log(`📧 API: Sending OTP ${otp} to ${email}`)

    // Initialize Resend
    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      console.error("❌ RESEND_API_KEY not configured")
      return NextResponse.json({ error: "Email service not configured" }, { status: 500 })
    }

    const resend = new Resend(apiKey)
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    // Send email
    const { data, error } = await resend.emails.send({
      from: `Zamzam Invest Security <${fromEmail}>`,
      to: email,
      subject: "🔒 Your Zamzam Invest Login Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: white;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="margin: 0; font-size: 28px;">🔒 Login Verification</h1>
          </div>
          <div style="padding: 40px; background: #f9f9f9; border-radius: 0 0 10px 10px;">
            <h2 style="color: #333; margin-bottom: 20px;">Your Login Code</h2>
            <p style="font-size: 16px; color: #666; margin-bottom: 30px;">
              Someone is trying to sign in to your Zamzam Invest account. If this was you, use the code below:
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <div style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #667eea; background: white; padding: 20px; border-radius: 10px; border: 2px dashed #667eea; display: inline-block;">
                ${otp}
              </div>
            </div>
            
            <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0;">
              <p style="margin: 0; font-size: 14px; color: #856404;">
                <strong>⚠️ Security Notice:</strong><br>
                • This code expires in 10 minutes<br>
                • Never share this code with anyone<br>
                • Zamzam Invest will never ask for this code via phone
              </p>
            </div>
            
            <p style="font-size: 14px; color: #666; margin-top: 30px;">
              If you didn't try to sign in, please ignore this email and consider changing your password.
            </p>
            
            <p style="font-size: 14px; color: #666; margin-top: 20px;">
              Best regards,<br>
              <strong>Zamzam Invest Security Team</strong>
            </p>
          </div>
          <div style="text-align: center; padding: 20px; color: #999; font-size: 12px;">
            © 2026 Zamzam Invest. All rights reserved.
          </div>
        </div>
      `,
      text: `
Zamzam Invest Login Verification

Someone is trying to sign in to your Zamzam Invest account. If this was you, use the verification code below:

Your Login Code: ${otp}

Security Notice:
- This code expires in 10 minutes
- Never share this code with anyone
- Zamzam Invest will never ask for this code via phone

If you didn't try to sign in, please ignore this email and consider changing your password.

Best regards,
Zamzam Invest Security Team

© 2026 Zamzam Invest. All rights reserved.
      `,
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
