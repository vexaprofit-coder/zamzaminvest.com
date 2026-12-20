/**
 * Admin alert on every NEW user creation (owner request 2026-12-20:
 * new users signed up but no admin email arrived — there was none).
 *
 * One email per signup, to ADMIN_EMAIL (alerts inbox) first; ADMIN_EMAILS
 * (the admin-login allowlist) is only a fallback when ADMIN_EMAIL is unset,
 * so alerts never go to the admin login account (owner 2026-12-20).
 * Quota-aware (Resend free tier is 100/day). Idempotent: the claim doc
 * admin_signup_alerts/{uid} is created with .create(), so retries,
 * verification resends and returning Google logins can never re-send.
 * Never throws — an alert failure must not break signup/login.
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { sendZamzamEmail } from "@/lib/email"

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export async function sendAdminSignupAlert(input: {
  db: Firestore
  uid: string
  email: string
  name?: string
  source: "email" | "google"
  referralCode?: string | null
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
      console.error("[ADMIN_SIGNUP_ALERT] ADMIN_EMAIL/ADMIN_EMAILS env is empty, alert skipped for", input.email)
      return
    }

    // Idempotency claim: first caller wins, everyone else stops here.
    try {
      await input.db.collection("admin_signup_alerts").doc(input.uid).create({
        email: input.email,
        source: input.source,
        createdAt: FieldValue.serverTimestamp(),
      })
    } catch {
      return // already alerted for this user
    }

    const name = (input.name || "").trim() || input.email.split("@")[0]
    const sourceLabel = input.source === "google" ? "Google" : "Email signup"
    const referralLine = input.referralCode ? `<p>Referral code used: <b>${escapeHtml(input.referralCode)}</b></p>` : ""
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
      <h2 style="margin:0 0 12px">New user on Zamzam Invest</h2>
      <p><b>${escapeHtml(name)}</b> just created an account.</p>
      <p>Email: <b>${escapeHtml(input.email)}</b><br/>Signup method: ${sourceLabel}</p>
      ${referralLine}
      <p><a href="https://www.zamzaminvest.com/admin/users">Open admin users</a></p>
    </div>`
    const text = `New user on Zamzam Invest\n${name} (${input.email}) signed up via ${sourceLabel}.${input.referralCode ? `\nReferral code used: ${input.referralCode}` : ""}\nAdmin: https://www.zamzaminvest.com/admin/users`

    // One send per admin address (usually one) — no user-facing mail here.
    for (const to of admins) {
      await sendZamzamEmail({
        to,
        email: { subject: `New Zamzam Invest user: ${input.email}`, html, text },
        templateId: "admin-signup-alert",
      })
    }
  } catch (error: any) {
    console.error("[ADMIN_SIGNUP_ALERT]", error?.message || error)
  }
}
