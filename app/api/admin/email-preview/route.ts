/**
 * POST /api/admin/email-preview — live HTML preview of a campaign template.
 *
 * Admin only (Bearer Firebase ID token, users doc role === "admin").
 * Body: { templateKey, subject, message }.
 * Returns { subject, html } built with a sample recipient, so the admin
 * emails page can show the exact branded email before sending.
 * No mail is sent here.
 */
import { NextResponse } from "next/server"

import { buildCampaignEmail, type EmailTemplateKey } from "@/lib/admin-email-campaigns"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const SAMPLE_USER = {
  userId: "preview",
  email: "preview@zamzaminvest.com",
  firstName: "Friend",
  lastName: "",
  displayName: "Friend",
  accountStatus: "active",
  accountAgeDays: 30,
  approvedDepositTotal: 1000,
  approvedDepositCount: 1,
  hasActiveInvestment: true,
  completedWithdrawalCount: 0,
  totalWithdrawn: 0,
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    if (!decoded.uid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const adminSnap = await db.collection("users").doc(decoded.uid).get()
    if (!adminSnap.exists || adminSnap.data()?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // ADMIN_EMAILS allowlist — same pattern as /api/admin/process-withdrawal
    // and /api/admin/authorize. No-op when the env var is unset.
    const allowlist = parseAllowlist(process.env.ADMIN_EMAILS)
    const email = (decoded.email || "").toLowerCase()
    if (allowlist.length > 0 && !allowlist.includes(email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    const templateKey = String(body?.templateKey || "reactivation") as EmailTemplateKey
    const subject = String(body?.subject || "")
    const message = String(body?.message || "")

    const built = buildCampaignEmail({ templateKey, user: SAMPLE_USER, customSubject: subject || undefined, customMessage: message || undefined })
    return NextResponse.json({ success: true, subject: built.subject, html: built.html })
  } catch (error: any) {
    console.error("[ADMIN_EMAIL_PREVIEW]", error)
    return NextResponse.json({ error: "Failed to build preview" }, { status: 500 })
  }
}
