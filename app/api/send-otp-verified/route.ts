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

    // Use the verified domain - note the subdomain format
    const from = "noreply@zamzaminvest.com"

    console.log(`📧 Sending OTP email to: ${email} from verified domain: ${from}`)

    const { data, error } = await resend.emails.send({
      from: from,
      to: email,
      subject: "🔐 Your Zamzam Invest Login Code - Expires in 10 minutes",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Your Zamzam Invest Login Code</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; text-align: center; }
            .otp-code { font-size: 36px; font-weight: bold; color: #667eea; background: white; padding: 20px; border-radius: 10px; margin: 20px 0; letter-spacing: 8px; border: 2px dashed #667eea; }
            .warning { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🔐 Your Zamzam Invest Login Code</h1>
            </div>
            <div class="content">
              <h2>Secure Login Verification</h2>
              <p>Someone is trying to sign in to your Zamzam Invest account. If this was you, please use the verification code below:</p>
              
              <div class="otp-code">${otp}</div>
              
              <p>Enter this 6-digit code on the login page to complete your sign-in.</p>
              
              <div class="warning">
                <strong>⚠️ Security Notice:</strong>
                <ul style="text-align: left; margin: 10px 0;">
                  <li>This code expires in 10 minutes</li>
                  <li>Never share this code with anyone</li>
                  <li>Zamzam Invest will never ask for this code via phone or email</li>
                </ul>
              </div>
              
              <p>If you didn't try to sign in, please ignore this email and consider changing your password.</p>
            </div>
            <div class="footer">
              <p>This is an automated security message from Zamzam Invest.</p>
              <p>© 2026 Zamzam Invest. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Your Zamzam Invest Login Verification Code
        
        Someone is trying to sign in to your Zamzam Invest account. If this was you, please use the verification code below:
        
        Verification Code: ${otp}
        
        Enter this 6-digit code on the login page to complete your sign-in.
        
        Security Notice:
        - This code expires in 10 minutes
        - Never share this code with anyone
        - Zamzam Invest will never ask for this code via phone or email
        
        If you didn't try to sign in, please ignore this email and consider changing your password.
        
        This is an automated security message from Zamzam Invest.
        © 2026 Zamzam Invest. All rights reserved.
      `,
    })

    if (error) {
      console.error(`❌ Failed to send OTP email:`, error)
      return NextResponse.json({ error: "Failed to send email", details: error }, { status: 500 })
    }

    console.log(`✅ OTP email sent successfully from verified domain. Resend ID: ${data?.id}`)
    return NextResponse.json({
      success: true,
      message: "OTP email sent successfully from Zamzam Invest verified domain",
      resendId: data?.id,
      from: from,
    })
  } catch (error: any) {
    console.error("❌ Error sending OTP email:", error)
    return NextResponse.json({ error: "Internal server error", details: error.message }, { status: 500 })
  }
}
