import { Resend } from "resend"

export interface EmailTemplate {
  to: string
  /** Optional sender override (e.g. support@); default noreply@. */
  from?: string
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
 * Server-side email sending (for API routes only).
 *
 * SECURITY AUDIT 2026-12-04: the `mail` queue + `email_logs` writes used
 * to go through the CLIENT Firestore SDK with no auth — they only worked
 * because `mail` rules were `allow read, write: if true` (anyone on the
 * internet could read queued mail / forge queue entries) and `email_logs`
 * had no rule at all (default-deny, so the log write threw AFTER the
 * mail was sent and the caller was wrongly told the send failed). Both
 * writes now go through the Admin SDK, and the rules lock both
 * collections to admin-only.
 *
 * NOTE: the old client helper `sendEmailViaAPI` (POST /api/send-unified-email
 * with an arbitrary to/subject/html) was deleted with that route — it was
 * an open mail relay. All mail now goes through lib/email.ts sendZamzamEmail.
 */
export const sendEmailViaResend = async (emailData: EmailTemplate): Promise<void> => {
  // This function should only be used in API routes
  if (typeof window !== "undefined") {
    throw new Error("sendEmailViaResend can only be used server-side.")
  }

  // Admin SDK for the mail queue + logs. Lazily initialized inside the
  // helpers so a missing Admin config never blocks the Resend send itself
  // — logging/queueing just degrades to a warning.
  let adminDb: FirebaseFirestore.Firestore | null = null
  const getAdminDb = async () => {
    if (adminDb) return adminDb
    try {
      const { ensureAdminInitialized } = await import("./firebase-admin")
      adminDb = ensureAdminInitialized().db
      return adminDb
    } catch (e) {
      console.warn("[email] Admin SDK unavailable, skipping mail queue/log:", (e as Error)?.message)
      return null
    }
  }

  const queueMail = async (status: string, error?: string) => {
    const adb = await getAdminDb()
    if (!adb) return
    await adb.collection("mail").add({
      to: emailData.to,
      subject: emailData.subject,
      html: emailData.html,
      text: emailData.text,
      status,
      type: emailData.type,
      ...(error ? { error } : {}),
      createdAt: new Date(),
      retryCount: 0,
    })
  }

  const logEmail = async (status: string, resendId?: string, error?: string) => {
    const adb = await getAdminDb()
    if (!adb) return
    await adb.collection("email_logs").add({
      to: emailData.to,
      type: emailData.type,
      subject: emailData.subject,
      ...(resendId ? { resendId } : {}),
      status,
      ...(error ? { error } : {}),
      ...(status === "sent" ? { sentAt: new Date() } : { attemptedAt: new Date() }),
    })
  }

  try {
    console.log(`📧 Attempting to send ${emailData.type} email to:`, emailData.to)

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey || !apiKey.startsWith("re_")) {
      console.warn("⚠️ Resend API key not properly configured, queuing email")

      // Queue email in Firestore for later processing
      await queueMail("pending")

      console.log(`📬 Email queued for later processing: ${emailData.to}`)
      return
    }

    const resend = new Resend(apiKey)
    const from = emailData.from || process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"

    console.log(`📤 Sending email from: ${from}`)

    const { data, error } = await resend.emails.send({
      from: from,
      // Replies go to the support inbox, not the noreply sender.
      replyTo: "support@zamzaminvest.com",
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
    await logEmail("sent", data?.id)
  } catch (error: any) {
    console.error(`❌ Error sending ${emailData.type} email:`, error)

    // Queue failed email for retry
    try {
      await queueMail("pending", error.message)
      await logEmail("failed", undefined, error.message)
    } catch (logError) {
      console.error("Failed to log email error:", logError)
    }

    throw error
  }
}
