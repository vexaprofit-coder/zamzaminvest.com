/**
 * POST /api/email/transactional — client-side events that need a mail.
 *
 * Only two templates are allowed here (both are the user's OWN events):
 *   deposit_received, withdrawal_requested.
 * Auth: Bearer Firebase ID token. The recipient is ALWAYS the caller's own
 * email from the verified token — a user can never send mail to anyone else
 * through this route. Best-effort: failures never fail the deposit or
 * withdrawal itself.
 */
import { NextResponse } from "next/server"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { depositReceivedEmail, withdrawalRequestedEmail } from "@/lib/email-templates"
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const authorization = req.headers.get("authorization")
    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized - No token provided" }, { status: 401 })
    }
    const token = authorization.split("Bearer ")[1]
    const { auth, db } = ensureAdminInitialized()
    let decoded
    try {
      decoded = await auth.verifyIdToken(token)
    } catch {
      return NextResponse.json({ error: "Unauthorized - Invalid token" }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const template = String(body?.template || "")
    const amount = Number(body?.amount || 0)
    // SECURITY AUDIT 2026-12-04: cap the amount — an unbounded value was
    // rendered straight into the mail ("your deposit of $999999999").
    if (!["deposit_received", "withdrawal_requested"].includes(template) || !(amount > 0) || amount > 1000000) {
      return NextResponse.json({ error: "Invalid template or amount" }, { status: 400 })
    }

    const userSnap = await db.collection("users").doc(decoded.uid).get()
    const userData = userSnap.data() || {}
    const email = String(userData.email || decoded.email || "")
    if (!email) {
      return NextResponse.json({ error: "No email on file" }, { status: 400 })
    }
    const name = displayNameOf(userData)
    const lang = langOf(userData)

    const built =
      template === "deposit_received"
        ? depositReceivedEmail({ name, amount, lang })
        : withdrawalRequestedEmail({ name, amount })

    const result = await sendZamzamEmail({ to: email, email: built, templateId: template })
    return NextResponse.json({ success: result.ok, queued: result.queued || false })
  } catch (error: any) {
    console.error("[email/transactional] failed:", error?.message || error)
    return NextResponse.json({ success: false, error: "Failed to send email" }, { status: 500 })
  }
}
