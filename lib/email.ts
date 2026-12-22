/**
 * Zamzam Invest — central email sending helper.
 *
 * ONE path for all Zamzam mails: build the template in
 * lib/email-templates.ts, then call sendZamzamEmail. It sends through
 * lib/unified-email-service.ts sendEmailViaResend (Resend, RESEND_API_KEY,
 * sender noreply@zamzaminvest.com) — which queues to the `mail` collection
 * when the key is missing and logs every send to `email_logs`.
 *
 * NEVER THROWS: email must never crash the main action (deposit approval,
 * investment activation, withdrawal, cron). Failures are logged and
 * returned as { ok: false, error }.
 *
 * No API key lives in this file or in any template. Do NOT send real mail
 * from local dev — there is no live key here; sends queue to `mail`.
 */
import { sendEmailViaResend } from "@/lib/unified-email-service"
import type { BuiltEmail } from "@/lib/email-templates"

export type ZamzamEmailResult = {
  ok: boolean
  id?: string
  queued?: boolean
  error?: string
}

export const sendZamzamEmail = async (input: {
  to: string
  email: BuiltEmail
  /** Template id from ZAMZAM_EMAIL_TEMPLATES (for email_logs). */
  templateId: string
  /** Optional sender override (e.g. support@); default noreply@. */
  from?: string
}): Promise<ZamzamEmailResult> => {
  const to = String(input.to || "").trim()
  if (!to || !input.email?.subject || !input.email?.html) {
    return { ok: false, error: "Missing recipient, subject or html" }
  }
  try {
    await sendEmailViaResend({
      to,
      from: input.from,
      subject: input.email.subject,
      html: input.email.html,
      text: input.email.text,
      type: "transactional",
    })
    return { ok: true }
  } catch (error: any) {
    // sendEmailViaResend already queued to `mail` + logged to email_logs.
    console.error(`[email:${input.templateId}] send failed for ${to}:`, error?.message || error)
    return { ok: false, error: error?.message || "Email send failed" }
  }
}

/** User's display name from a Firestore user doc (best-effort). */
export const displayNameOf = (userData: Record<string, any>): string =>
  String(userData.displayName || userData.firstName || "").trim() ||
  String(userData.email || "").split("@")[0] ||
  "friend"

/** Language preference when stored, else English. */
export const langOf = (userData: Record<string, any>): "en" | "ar" | "ur" => {
  const lang = String(userData.language || userData.preferredLanguage || "en").toLowerCase()
  return lang === "ar" ? "ar" : lang === "ur" ? "ur" : "en"
}
