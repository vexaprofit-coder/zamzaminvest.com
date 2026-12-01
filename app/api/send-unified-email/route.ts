import { type NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"

export async function POST(request: NextRequest) {
  try {
    const { to, subject, html, text, type } = await request.json()

    if (!to || !subject || !html) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    console.log(`📧 Sending ${type || "unified"} email to: ${to}`)

    const apiKey = process.env.RESEND_API_KEY!
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    if (!apiKey) {
      throw new Error("Resend API key not configured")
    }

    const resend = new Resend(apiKey)

    const { data, error } = await resend.emails.send({
      from: `Zamzam Invest <${fromEmail}>`,
      to,
      subject,
      html,
      text,
      headers: {
        "X-Priority": "1",
        "X-MSMail-Priority": "High",
        Importance: "high",
      },
    })

    if (error) {
      console.error("❌ Resend error:", error)
      throw new Error(`Email sending failed: ${error.message}`)
    }

    console.log(`✅ Email sent successfully: ${data?.id}`)

    return NextResponse.json({
      success: true,
      id: data?.id,
    })
  } catch (error: any) {
    console.error("❌ Error sending email:", error)
    return NextResponse.json(
      {
        error: "Failed to send email",
        details: error.message,
      },
      { status: 500 },
    )
  }
}
