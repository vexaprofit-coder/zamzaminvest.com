/**
 * Admin alert when a user asks for a live person in support chat
 * (owner request 2026-12-20: admin offline ho to email alert jaye).
 *
 * One email per handover session, to ADMIN_EMAIL (alerts inbox) first;
 * ADMIN_EMAILS (admin-login allowlist) only as fallback when ADMIN_EMAIL
 * is unset, so alerts never go to the admin login account (2026-12-20).
 * Quota-aware (Resend free tier is 100/day; this is NOT a per-message
 * email — the 2026-12-14 no-email-per-chat-message rule stands, admin
 * replies still only play a sound). Idempotent: the claim doc
 * admin_handover_alerts/{sessionKey} is created with .create(), and the
 * request-human route only calls this on the needsHuman false -> true
 * transition, so double-clicks/retries can never re-send. A new handover
 * after the admin resolves/closes gets a new sessionKey and alerts again.
 * Never throws — an alert failure must not break the handover.
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { sendZamzamEmail } from "@/lib/email"

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export async function sendAdminHandoverAlert(input: {
  db: Firestore
  /** Unique per handover session, e.g. `${uid}_${handoverCount}`. */
  sessionKey: string
  uid: string
  name?: string
  email: string
  message: string
}): Promise<void> {
  try {
    // Alerts inbox first (ADMIN_EMAIL); allowlist only as fallback.
    const alertEnv = process.env.ADMIN_EMAIL?.trim()
      ? process.env.ADMIN_EMAIL
      : process.env.ADMIN_EMAILS || ""
    const admins = alertEnv
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
    if (admins.length === 0) {
      console.error("[ADMIN_HANDOVER_ALERT] ADMIN_EMAIL/ADMIN_EMAILS env is empty, alert skipped for", input.email)
      return
    }

    // Idempotency claim: first caller wins, everyone else stops here.
    try {
      await input.db.collection("admin_handover_alerts").doc(input.sessionKey).create({
        uid: input.uid,
        email: input.email,
        createdAt: FieldValue.serverTimestamp(),
      })
    } catch {
      return // already alerted for this handover session
    }

    const name = (input.name || "").trim() || input.email.split("@")[0]
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
      <h2 style="margin:0 0 12px">User wants to talk to admin — Zamzam Invest</h2>
      <p><b>${escapeHtml(name)}</b> asked for a live person in support chat.</p>
      <p>Email: <b>${escapeHtml(input.email)}</b></p>
      <p>Message: ${escapeHtml(input.message)}</p>
      <p><a href="https://www.zamzaminvest.com/admin/chats">Open admin chats</a></p>
    </div>`
    const text = `User wants to talk to admin — Zamzam Invest\n${name} (${input.email}) asked for a live person in support chat.\nMessage: ${input.message}\nAdmin chats: https://www.zamzaminvest.com/admin/chats`

    for (const to of admins) {
      await sendZamzamEmail({
        to,
        email: { subject: `Live chat request: ${input.email}`, html, text },
        templateId: "admin-handover-alert",
      })
    }
  } catch (error: any) {
    console.error("[ADMIN_HANDOVER_ALERT]", error?.message || error)
  }
}
