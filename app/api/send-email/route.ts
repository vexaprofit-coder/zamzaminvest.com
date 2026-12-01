import { type NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"

export async function POST(request: NextRequest) {
  try {
    const resendApiKey = process.env.RESEND_API_KEY
    if (!resendApiKey) {
      return NextResponse.json({ error: "Resend API key not configured" }, { status: 500 })
    }

    const resend = new Resend(resendApiKey)

    const { to, subject, html, text } = await request.json()

    if (!to || !subject || !html) {
      return NextResponse.json({ error: "Missing required fields: to, subject, html" }, { status: 400 })
    }

    const from = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    console.log(`📧 Sending email to: ${to}`)

    const { data, error } = await resend.emails.send({
      from: from,
      to: to,
      subject: subject,
      html: html,
      text: text || html.replace(/<[^>]*>/g, ""), // Strip HTML for text version
    })

    if (error) {
      console.error(`❌ Failed to send email to ${to}:`, error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    console.log(`✅ Email sent successfully to: ${to}. Resend ID: ${data?.id}`)
    return NextResponse.json({ success: true, id: data?.id, message: "Email sent successfully" })
  } catch (error: any) {
    console.error("❌ Error sending email:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
