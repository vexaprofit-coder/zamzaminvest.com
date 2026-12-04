import { NextResponse } from "next/server"
import { Resend } from "resend"
import {
  buildCampaignAudience,
  buildCampaignEmail,
  buildManualRecipients,
  type EmailCampaignFilters,
  type EmailTemplateKey,
  getDefaultCampaignFilters,
  logEmailCampaign,
} from "@/lib/admin-email-campaigns"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

type CampaignAction = "preview" | "send"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const normalizeFilters = (value: any): EmailCampaignFilters => {
  const defaults = getDefaultCampaignFilters()

  return {
    accountStatus:
      value?.accountStatus === "all" ||
      value?.accountStatus === "active" ||
      value?.accountStatus === "pending_verification" ||
      value?.accountStatus === "pending_activation" ||
      value?.accountStatus === "suspended" ||
      value?.accountStatus === "banned"
        ? value.accountStatus
        : defaults.accountStatus,
    olderThanDays: Math.max(0, Number(value?.olderThanDays ?? defaults.olderThanDays) || defaults.olderThanDays),
    minApprovedDeposit: Math.max(
      0,
      Number(value?.minApprovedDeposit ?? defaults.minApprovedDeposit) || defaults.minApprovedDeposit,
    ),
    hasActiveInvestment: Boolean(value?.hasActiveInvestment),
    hasCompletedWithdrawal: Boolean(value?.hasCompletedWithdrawal),
    searchTerm: String(value?.searchTerm || defaults.searchTerm || "").trim(),
  }
}

const normalizeTemplateKey = (value: any): EmailTemplateKey => {
  if (value === "job_offer" || value === "withdrawal_winback" || value === "vip_return" || value === "announcement") {
    return value
  }

  return "reactivation"
}

const sendCampaignBatch = async ({
  resend,
  recipients,
  templateKey,
  subject,
  message,
  fromEmail,
}: {
  resend: Resend
  recipients: Awaited<ReturnType<typeof buildCampaignAudience>>["users"]
  templateKey: EmailTemplateKey
  subject: string
  message: string
  fromEmail: string
}) => {
  const resendIds: string[] = []
  const failures: Array<{ email: string; error: string }> = []

  for (let index = 0; index < recipients.length; index += 20) {
    const chunk = recipients.slice(index, index + 20)
    const results = await Promise.all(
      chunk.map(async (user) => {
        try {
          const emailContent = buildCampaignEmail({
            templateKey,
            user,
            customSubject: subject,
            customMessage: message,
          })

          const { data, error } = await resend.emails.send({
            from: `Zamzam Invest <${fromEmail}>`,
            to: user.email,
            subject: emailContent.subject,
            html: emailContent.html,
            text: emailContent.text,
          })

          if (error) {
            throw new Error(error.message)
          }

          if (data?.id) {
            resendIds.push(data.id)
          }
        } catch (error: any) {
          failures.push({
            email: user.email,
            error: error?.message || "Failed to send",
          })
        }
      }),
    )

    await Promise.all(results)
  }

  return { resendIds, failures }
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

    const body = await request.json()
    const action = body?.action === "send" ? "send" : ("preview" as CampaignAction)
    const templateKey = normalizeTemplateKey(body?.templateKey)
    const filters = normalizeFilters(body?.filters)
    const subject = String(body?.subject || "").trim()
    const message = String(body?.message || "").trim()
    const selectedUserIds = Array.isArray(body?.selectedUserIds)
      ? body.selectedUserIds.map((value: unknown) => String(value || "")).filter(Boolean)
      : []
    const manualEmails = Array.isArray(body?.manualEmails)
      ? body.manualEmails
          .map((value: unknown) => String(value || "").trim().toLowerCase())
          // SECURITY AUDIT 2026-12-04: only well-formed addresses reach
          // Resend — unvalidated strings were passed straight through.
          .filter((value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
          // Cap manual recipients so one campaign cannot spam thousands.
          .slice(0, 100)
      : []

    const preview = await buildCampaignAudience(db, filters)
    const previewUsers = preview.users.slice(0, 200)

    if (action === "preview") {
      return NextResponse.json({
        success: true,
        preview: {
          ...preview,
          users: previewUsers,
        },
      })
    }

    if (!subject) {
      return NextResponse.json({ error: "Subject is required" }, { status: 400 })
    }

    if (preview.totalRecipients === 0) {
      if (manualEmails.length === 0) {
        return NextResponse.json({ error: "No matching recipients found" }, { status: 400 })
      }
    }

    const resendApiKey = process.env.RESEND_API_KEY
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"
    if (!resendApiKey) {
      return NextResponse.json({ error: "RESEND_API_KEY is not configured" }, { status: 500 })
    }

    const selectedPreviewUsers = preview.users.filter((user) => selectedUserIds.includes(user.userId))
    const manualRecipients = buildManualRecipients(manualEmails)
    // SECURITY AUDIT 2026-12-04: cap one campaign at 500 recipients —
    // the audience builder is uncapped, so a misclick (or a compromised
    // admin session) could otherwise mail the whole user base at once.
    const recipients = [...selectedPreviewUsers, ...manualRecipients]
      .filter((recipient, index, list) => {
        return list.findIndex((item) => item.email === recipient.email) === index
      })
      .slice(0, 500)

    if (recipients.length === 0) {
      return NextResponse.json({ error: "No recipients selected" }, { status: 400 })
    }

    const resend = new Resend(resendApiKey)
    const { resendIds, failures } = await sendCampaignBatch({
      resend,
      recipients,
      templateKey,
      subject,
      message,
      fromEmail,
    })

    await logEmailCampaign({
      db,
      adminId: decoded.uid,
      templateKey,
      filters,
      subject,
      message,
      recipients,
      preview,
      resendIds,
    })

    return NextResponse.json({
      success: true,
      sentCount: resendIds.length,
      failedCount: failures.length,
      selectedCount: selectedPreviewUsers.length,
      manualCount: manualRecipients.length,
      failures: failures.slice(0, 20),
      preview: {
        ...preview,
        users: previewUsers,
      },
    })
  } catch (error: any) {
    console.error("[ADMIN_EMAIL_CAMPAIGN_POST]", error)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
