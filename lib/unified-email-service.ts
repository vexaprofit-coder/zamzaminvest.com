import { Resend } from "resend"
import { addDoc, collection, serverTimestamp } from "firebase/firestore"
import { db } from "./firebase"

export interface EmailTemplate {
  to: string
  subject: string
  html: string
  text: string
  type: "otp" | "password_reset" | "account_verification" | "email_change" | "welcome" | "notification" | "transactional" | "marketing"
}

export interface EmailToken {
  id: string
  userId: string
  email: string
  token: string
  type: "password_reset" | "email_verification" | "email_change" | "account_activation"
  expiresAt: Date
  createdAt: Date
  used: boolean
  ipAddress?: string
  userAgent?: string
}

/**
 * Send email via API route (for client-side usage)
 */
export const sendEmailViaAPI = async (emailData: EmailTemplate): Promise<void> => {
  try {
    console.log(`📧 Sending ${emailData.type} email via API to:`, emailData.to)

    const response = await fetch("/api/send-unified-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emailData),
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || "Failed to send email")
    }

    const result = await response.json()
    console.log(`✅ ${emailData.type} email sent successfully via API:`, result)
  } catch (error: any) {
    console.error(`❌ Error sending ${emailData.type} email via API:`, error)
    throw error
  }
}

/**
 * Server-side email sending (for API routes only)
 */
export const sendEmailViaResend = async (emailData: EmailTemplate): Promise<void> => {
  // This function should only be used in API routes
  if (typeof window !== "undefined") {
    throw new Error("sendEmailViaResend can only be used server-side. Use sendEmailViaAPI instead.")
  }

  try {
    console.log(`📧 Attempting to send ${emailData.type} email to:`, emailData.to)

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey || !apiKey.startsWith("re_")) {
      console.warn("⚠️ Resend API key not properly configured, queuing email")

      // Queue email in Firestore for later processing
      await addDoc(collection(db, "mail"), {
        to: emailData.to,
        subject: emailData.subject,
        html: emailData.html,
        text: emailData.text,
        status: "pending",
        type: emailData.type,
        createdAt: serverTimestamp(),
      })

      console.log(`📬 Email queued for later processing: ${emailData.to}`)
      return
    }

    const resend = new Resend(apiKey)
    const from = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    console.log(`📤 Sending email from: ${from}`)

    const { data, error } = await resend.emails.send({
      from: from,
      to: emailData.to,
      subject: emailData.subject,
      html: emailData.html,
      text: emailData.text,
    })

    if (error) {
      console.error(`❌ Resend API error for ${emailData.type} email:`, error)
      throw new Error(`Resend API error: ${error.message}`)
    }

    console.log(`✅ ${emailData.type} email sent successfully via Resend. ID: ${data?.id}`)

    // Log successful email in Firestore
    await addDoc(collection(db, "email_logs"), {
      to: emailData.to,
      type: emailData.type,
      subject: emailData.subject,
      resendId: data?.id,
      status: "sent",
      sentAt: serverTimestamp(),
    })
  } catch (error: any) {
    console.error(`❌ Error sending ${emailData.type} email:`, error)

    // Queue failed email for retry
    try {
      await addDoc(collection(db, "mail"), {
        to: emailData.to,
        subject: emailData.subject,
        html: emailData.html,
        text: emailData.text,
        status: "pending",
        type: emailData.type,
        error: error.message,
        createdAt: serverTimestamp(),
        retryCount: 0,
      })

      await addDoc(collection(db, "email_logs"), {
        to: emailData.to,
        type: emailData.type,
        subject: emailData.subject,
        status: "failed",
        error: error.message,
        attemptedAt: serverTimestamp(),
      })
    } catch (logError) {
      console.error("Failed to log email error:", logError)
    }

    throw error
  }
}
