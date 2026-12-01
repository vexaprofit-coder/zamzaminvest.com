import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { announcementEmail } from "@/lib/email-templates"

export type EmailTemplateKey = "reactivation" | "job_offer" | "withdrawal_winback" | "vip_return" | "announcement"

export interface EmailCampaignFilters {
  accountStatus: "all" | "active" | "pending_verification" | "pending_activation" | "suspended" | "banned"
  olderThanDays: number
  minApprovedDeposit: number
  hasActiveInvestment: boolean
  hasCompletedWithdrawal: boolean
  searchTerm: string
}

export interface CampaignAudienceUser {
  userId: string
  email: string
  firstName: string
  lastName: string
  displayName: string
  accountStatus: string
  accountAgeDays: number
  approvedDepositTotal: number
  approvedDepositCount: number
  hasActiveInvestment: boolean
  completedWithdrawalCount: number
  totalWithdrawn: number
}

export interface CampaignPreview {
  users: CampaignAudienceUser[]
  totalRecipients: number
  summary: {
    activeUsers: number
    paidUsers: number
    activeInvestors: number
    completedWithdrawers: number
    totalApprovedDeposits: number
  }
}

interface EmailTemplateContentInput {
  subject: string
  heading: string
  intro: string
  bodyLines: string[]
  updateHighlights?: string[]
  offerNote?: string
  ctaLabel: string
  ctaUrl: string
  secondaryCtaLabel?: string
  secondaryCtaUrl?: string
  previewText: string
  recipientName: string
}

interface BuildCampaignEmailInput {
  templateKey: EmailTemplateKey
  user: CampaignAudienceUser
  customSubject?: string
  customMessage?: string
}

const MS_PER_DAY = 1000 * 60 * 60 * 24
export const ACTIVE_PAID_THRESHOLD = 50

const sanitizeText = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")

const formatMoney = (value: number) => `$${Number(value || 0).toFixed(2)}`

const normalizeMessageParagraphs = (value?: string) =>
  String(value || "")
    .split(/\n\s*\n+/)
    .map((line) => line.replace(/\n+/g, " ").trim())
    .filter(Boolean)

const stripGreetingParagraph = (paragraphs: string[]) => {
  if (paragraphs.length === 0) return paragraphs
  const [first, ...rest] = paragraphs
  if (/^(hello|hi|dear)\b/i.test(first)) {
    return rest
  }
  return paragraphs
}

const buildCustomCopy = (value?: string) => {
  const paragraphs = stripGreetingParagraph(normalizeMessageParagraphs(value))
  if (paragraphs.length === 0) {
    return null
  }

  const [intro, ...bodyLines] = paragraphs
  return {
    intro,
    bodyLines,
  }
}

const deriveAccountStatus = (data: Record<string, any>) => {
  if (data.isBanned || data.accountStatus === "banned") {
    return "banned"
  }

  if (typeof data.accountStatus === "string" && data.accountStatus.trim()) {
    return data.accountStatus.trim()
  }

  if (data.emailVerified === false) {
    return "pending_verification"
  }

  if (data.isActive === false) {
    return "pending_activation"
  }

  return "active"
}

export const buildManualRecipients = (emails: string[]): CampaignAudienceUser[] => {
  const seen = new Set<string>()

  return emails
    .map((email) => String(email || "").trim().toLowerCase())
    .filter((email) => {
      if (!email || seen.has(email)) return false
      seen.add(email)
      return true
    })
    .map((email) => {
      const localPart = email.split("@")[0] || email
      return {
        userId: `manual:${email}`,
        email,
        firstName: "",
        lastName: "",
        displayName: localPart.replace(/[._-]+/g, " ").trim() || email,
        accountStatus: "manual",
        accountAgeDays: 0,
        approvedDepositTotal: 0,
        approvedDepositCount: 0,
        hasActiveInvestment: false,
        completedWithdrawalCount: 0,
        totalWithdrawn: 0,
      }
    })
}

export const EMAIL_TEMPLATE_OPTIONS: Array<{ key: EmailTemplateKey; label: string; description: string }> = [
  {
    key: "reactivation",
    label: "Reactivation Campaign",
    description: "Invite older active users back to their dashboard, wallet, and referral flow.",
  },
  {
    key: "job_offer",
    label: "Referral Return Offer",
    description: "Promote referral growth and team-building return offer. (Jobs page removed — no jobs feature in Zamzam Invest.)",
  },
  {
    key: "withdrawal_winback",
    label: "Withdrawal Winback",
    description: "Reach users who already withdrew and invite them to re-engage with the platform.",
  },
  {
    key: "vip_return",
    label: "VIP Return Offer",
    description: "Premium comeback message for paid users with stronger platform-value framing.",
  },
  {
    key: "announcement",
    label: "Zamzam Announcement",
    description: "Branded Zamzam announcement (green header + gold-Z logo) — your message sent as-is, with an unsubscribe note.",
  },
]

const buildEmailTemplate = ({
  subject,
  heading,
  intro,
  bodyLines,
  updateHighlights = [],
  offerNote,
  ctaLabel,
  ctaUrl,
  secondaryCtaLabel,
  secondaryCtaUrl,
  previewText,
  recipientName,
}: EmailTemplateContentInput) => {
  const safeHeading = sanitizeText(heading)
  const safeIntro = sanitizeText(intro)
  const safeRecipientName = sanitizeText(recipientName)
  const htmlBodyLines = bodyLines.map((line) => `<p style="margin:0 0 14px;color:#475569;line-height:1.7;font-size:15px;">${sanitizeText(line)}</p>`).join("")
  const textBody = bodyLines.join("\n\n")
  const htmlHighlights = updateHighlights.length
    ? `
      <div style="margin-top:24px;padding:20px;border-radius:24px;background:linear-gradient(135deg,#ecfeff,#eef2ff);border:1px solid #bfdbfe;">
        <p style="margin:0 0 12px;color:#0f172a;font-weight:700;font-size:14px;letter-spacing:0.08em;text-transform:uppercase;">Platform updates</p>
        ${updateHighlights
          .map(
            (item) =>
              `<div style="display:flex;align-items:flex-start;gap:10px;margin:0 0 10px;">
                <div style="margin-top:4px;height:8px;width:8px;border-radius:999px;background:#14b8a6;"></div>
                <p style="margin:0;color:#334155;line-height:1.7;font-size:14px;">${sanitizeText(item)}</p>
              </div>`,
          )
          .join("")}
      </div>
    `
    : ""
  const htmlOfferNote = offerNote
    ? `
      <div style="margin-top:24px;padding:22px 22px;border-radius:24px;background:linear-gradient(135deg,#052e2b,#0f766e 65%,#14b8a6);border:1px solid rgba(45,212,191,0.32);">
        <p style="margin:0;color:#99f6e4;font-size:12px;letter-spacing:0.22em;text-transform:uppercase;">Current return offer</p>
        <p style="margin:10px 0 0;color:#ffffff;font-size:16px;line-height:1.8;font-weight:600;">${sanitizeText(offerNote)}</p>
      </div>
    `
    : ""

  return {
    subject,
    html: `
      <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${sanitizeText(previewText)}</div>
      <div style="margin:0;padding:32px 16px;background:radial-gradient(circle at top,#dbeafe 0%,#f8fafc 42%,#ecfeff 100%);font-family:Inter,Arial,sans-serif;color:#0f172a;">
        <div style="max-width:680px;margin:0 auto;border-radius:32px;overflow:hidden;background:#ffffff;border:1px solid #bfdbfe;box-shadow:0 30px 80px -46px rgba(15,23,42,0.42);">
          <div style="padding:30px 34px;background:linear-gradient(135deg,#07111f,#0b3b2e 52%,#14b8a6 100%);color:#ffffff;">
            <div style="display:inline-block;padding:8px 12px;border-radius:999px;background:rgba(255,255,255,0.12);font-size:11px;letter-spacing:0.22em;text-transform:uppercase;">zamzaminvest.com Account Update</div>
            <h1 style="margin:18px 0 8px;font-size:30px;line-height:1.15;">${safeHeading}</h1>
            <p style="margin:0;color:rgba(255,255,255,0.85);font-size:15px;line-height:1.7;">Latest account notice for registered users</p>
          </div>
          <div style="padding:34px;">
            <p style="margin:0 0 18px;color:#0f172a;font-size:16px;line-height:1.7;">Hello ${safeRecipientName},</p>
            <p style="margin:0 0 18px;color:#475569;font-size:15px;line-height:1.7;">${safeIntro}</p>
            ${htmlBodyLines}
            ${htmlHighlights}
            ${htmlOfferNote}
            <div style="margin-top:28px;display:flex;flex-wrap:wrap;gap:12px;">
              <a href="${ctaUrl}" style="display:inline-block;border-radius:16px;background:#0f766e;color:#ffffff;text-decoration:none;padding:14px 20px;font-weight:700;font-size:14px;">${sanitizeText(ctaLabel)}</a>
              ${
                secondaryCtaLabel && secondaryCtaUrl
                  ? `<a href="${secondaryCtaUrl}" style="display:inline-block;border-radius:16px;background:#eef2ff;color:#0f172a;text-decoration:none;padding:14px 20px;font-weight:700;font-size:14px;border:1px solid #cbd5e1;">${sanitizeText(secondaryCtaLabel)}</a>`
                  : ""
              }
            </div>
          </div>
          <div style="padding:20px 32px;border-top:1px solid #e2e8f0;background:#f8fafc;color:#64748b;font-size:12px;line-height:1.7;">
            You are receiving this email because your account is registered on zamzaminvest.com.
            <br />
            zamzaminvest.com, platform updates and re-engagement team.
          </div>
        </div>
      </div>
    `,
    text: `Hello ${recipientName},\n\n${intro}\n\n${textBody}${updateHighlights.length ? `\n\nPlatform updates:\n- ${updateHighlights.join("\n- ")}` : ""}${offerNote ? `\n\nCurrent return offer:\n${offerNote}` : ""}\n\n${ctaLabel}: ${ctaUrl}${secondaryCtaLabel && secondaryCtaUrl ? `\n${secondaryCtaLabel}: ${secondaryCtaUrl}` : ""}\n\nzamzaminvest.com Outreach Team`,
  }
}

const buildBaseUrls = () => {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://zamzaminvest.com"
  return {
    dashboard: `${baseUrl}/dashboard`,
    referrals: `${baseUrl}/referrals`,
    wallet: `${baseUrl}/wallet`,
  }
}

export const buildCampaignEmail = ({ templateKey, user, customSubject, customMessage }: BuildCampaignEmailInput) => {
  const recipientName =
    user.firstName?.trim() ||
    user.displayName?.trim() ||
    `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
    user.email

  const urls = buildBaseUrls()
  const customCopy = buildCustomCopy(customMessage)

  // Announcement: the shared branded template (lib/email-templates.ts) —
  // green header + gold-Z logo + unsubscribe note. The admin's message is
  // sent as-is (paragraphs split on blank lines).
  if (templateKey === "announcement") {
    return announcementEmail({
      name: recipientName,
      title: customSubject || "News from Zamzam Invest",
      body: customMessage || "We have news for you from Zamzam Invest. Log in to your dashboard to see the latest update.",
    })
  }

  if (templateKey === "job_offer") {
    return buildEmailTemplate({
      subject: customSubject || "Referral updates are available on zamzaminvest.com",
      heading: "Your referrals section has new updates",
      intro:
        customCopy?.intro ||
        `Your zamzaminvest.com account is still active, and the referral tools and updated account flow are ready whenever you want to return.`,
      bodyLines:
        customCopy
          ? customCopy.bodyLines
          : [
              "The referrals page now gives a clearer explanation of how referral activity and team growth work inside the platform.",
              "We also updated the dashboard, notifications, referral flow, and investment guidance so returning users can understand the latest system more easily.",
              `Your current account history already shows ${formatMoney(user.approvedDepositTotal)} in approved deposits and ${user.completedWithdrawalCount} completed withdrawal records, which means you already know how the platform works.`,
            ],
      updateHighlights: [
        "Clearer dashboard and wallet pages for returning users.",
        "Improved referral tracking and notification flow.",
        "Updated investment guidance and easier plan understanding.",
      ],
      ctaLabel: "Open Referrals",
      ctaUrl: urls.referrals,
      secondaryCtaLabel: "Open Dashboard",
      secondaryCtaUrl: urls.dashboard,
      previewText: "Your Zamzam Invest referral opportunity is still available.",
      recipientName,
    })
  }

  if (templateKey === "withdrawal_winback") {
    return buildEmailTemplate({
      subject: customSubject || "A quick account update from zamzaminvest.com",
      heading: "Your account still has access to the latest updates",
      intro:
        customCopy?.intro ||
        `You have already used zamzaminvest.com successfully, including ${user.completedWithdrawalCount} completed withdrawal${user.completedWithdrawalCount === 1 ? "" : "s"}.`,
      bodyLines:
        customCopy
          ? customCopy.bodyLines
          : [
              "Many users return after an earlier withdrawal to reactivate their dashboard, review new updates, and continue their wallet and referral activity.",
              "Your account remains available, and you can log in now to review your wallet, referral area, updated market guides, and the latest platform changes.",
              `So far, your account has recorded ${formatMoney(user.approvedDepositTotal)} in approved deposits.`,
            ],
      updateHighlights: [
        "Updated dashboard and investment pages.",
        "Improved notification system for account activity.",
        "Better referral and wallet visibility.",
      ],
      ctaLabel: "Open Dashboard",
      ctaUrl: urls.dashboard,
      secondaryCtaLabel: "Open Wallet",
      secondaryCtaUrl: urls.wallet,
      previewText: "Return to Zamzam Invest and continue from your existing account history.",
      recipientName,
    })
  }

  if (templateKey === "vip_return") {
    return buildEmailTemplate({
      subject: customSubject || "Important account update from zamzaminvest.com",
      heading: "Important updates are available for your account",
      intro:
        customCopy?.intro ||
        `We are reaching out because your account already shows meaningful platform activity, and we would like to invite you back with priority attention.`,
      bodyLines:
        customCopy
          ? customCopy.bodyLines
          : [
              `Your account profile includes ${formatMoney(user.approvedDepositTotal)} in approved deposits and ${user.hasActiveInvestment ? "an active investment record" : "prior platform participation"} that makes you a good candidate for a return campaign.`,
              "If you want to continue, your dashboard, wallet, referral system, and updated market pages are available right now with the latest platform improvements.",
              "This is a strong time to reopen your account, review the new features, and decide how you want to use the platform next.",
            ],
      updateHighlights: [
        "Sharper market guides and easier plan understanding.",
        "Improved referral dashboard and user notifications.",
        "Updated wallet, settings, and onboarding experience.",
      ],
      ctaLabel: "Open Dashboard",
      ctaUrl: urls.dashboard,
      secondaryCtaLabel: "Open Referrals",
      secondaryCtaUrl: urls.referrals,
      previewText: "Zamzam Invest is inviting you back with a premium reactivation message.",
      recipientName,
    })
  }

  return buildEmailTemplate({
    subject: customSubject || "Account update from zamzaminvest.com",
    heading: "Your zamzaminvest.com account has new updates",
    intro:
      customCopy?.intro ||
      `Your account is still available, and we wanted to invite you back to review the latest activity, updated pages, and referral opportunities on the platform.`,
    bodyLines:
      customCopy
        ? customCopy.bodyLines
        : [
            `Your account currently shows ${formatMoney(user.approvedDepositTotal)} in approved deposits and ${user.hasActiveInvestment ? "an active investment profile" : "no active investment right now"}.`,
            "If you have been away for a while, now is a good time to log in, check your wallet, review your referrals, and see the latest platform improvements.",
            "You can return at your own pace, explore the new features, and continue with the parts of the platform that matter most to you.",
          ],
    updateHighlights: [
      "Improved dashboard, wallet, and settings pages.",
      "Better market guides and clearer investment flow.",
      "Stronger referral tracking and in-app notifications.",
    ],
    ctaLabel: "Open Dashboard",
    ctaUrl: urls.dashboard,
    secondaryCtaLabel: "Open Referrals",
    secondaryCtaUrl: urls.referrals,
    previewText: "Your Zamzam Invest account is waiting for you.",
    recipientName,
  })
}

export const getDefaultCampaignFilters = (): EmailCampaignFilters => ({
  accountStatus: "all",
  olderThanDays: 0,
  minApprovedDeposit: 0,
  hasActiveInvestment: false,
  hasCompletedWithdrawal: false,
  searchTerm: "",
})

export const buildCampaignAudience = async (db: Firestore, filters: EmailCampaignFilters): Promise<CampaignPreview> => {
  const [usersSnapshot, depositsSnapshot, investmentsSnapshot, withdrawalsSnapshot] = await Promise.all([
    db.collection("users").get(),
    db.collection("deposits").where("status", "==", "approved").get(),
    db.collection("investments").where("status", "==", "active").get(),
    db.collection("withdrawals").where("status", "==", "completed").get(),
  ])

  const approvedDepositsByUser = new Map<string, { total: number; count: number }>()
  depositsSnapshot.docs.forEach((doc) => {
    const data = doc.data() || {}
    const userId = String(data.userId || "")
    if (!userId) return
    const current = approvedDepositsByUser.get(userId) || { total: 0, count: 0 }
    current.total += Number(data.amount || 0)
    current.count += 1
    approvedDepositsByUser.set(userId, current)
  })

  const activeInvestmentUsers = new Set<string>()
  investmentsSnapshot.docs.forEach((doc) => {
    const userId = String(doc.data()?.userId || "")
    if (userId) activeInvestmentUsers.add(userId)
  })

  const withdrawalsByUser = new Map<string, { count: number; total: number }>()
  withdrawalsSnapshot.docs.forEach((doc) => {
    const data = doc.data() || {}
    const userId = String(data.userId || "")
    if (!userId) return
    const current = withdrawalsByUser.get(userId) || { count: 0, total: 0 }
    current.count += 1
    current.total += Number(data.amount || 0)
    withdrawalsByUser.set(userId, current)
  })

  const now = Date.now()
  const searchTerm = String(filters.searchTerm || "").trim().toLowerCase()
  const users = usersSnapshot.docs
    .map((doc) => {
      const data = doc.data() || {}
      const email = String(data.email || "").trim()
      const createdAt = data.createdAt?.toDate?.() || data.updatedAt?.toDate?.() || new Date(now)
      const accountAgeDays = Math.max(0, Math.floor((now - createdAt.getTime()) / MS_PER_DAY))
      const depositStats = approvedDepositsByUser.get(doc.id) || { total: 0, count: 0 }
      const withdrawalStats = withdrawalsByUser.get(doc.id) || { count: 0, total: 0 }
      const displayName = String(data.displayName || `${data.firstName || ""} ${data.lastName || ""}`).trim()
      const accountStatus = deriveAccountStatus(data)

      return {
        userId: doc.id,
        email,
        firstName: String(data.firstName || ""),
        lastName: String(data.lastName || ""),
        displayName,
        accountStatus,
        accountAgeDays,
        approvedDepositTotal: Number(depositStats.total || 0),
        approvedDepositCount: Number(depositStats.count || 0),
        hasActiveInvestment: activeInvestmentUsers.has(doc.id),
        completedWithdrawalCount: Number(withdrawalStats.count || 0),
        totalWithdrawn: Number(withdrawalStats.total || 0),
      } satisfies CampaignAudienceUser
    })
    .filter((user) => Boolean(user.email))
    .filter((user) => (filters.accountStatus === "all" ? true : user.accountStatus === filters.accountStatus))
    .filter((user) => user.accountAgeDays >= filters.olderThanDays)
    .filter((user) => user.approvedDepositTotal >= filters.minApprovedDeposit)
    .filter((user) => (filters.hasActiveInvestment ? user.hasActiveInvestment : true))
    .filter((user) => (filters.hasCompletedWithdrawal ? user.completedWithdrawalCount > 0 : true))
    .filter((user) => {
      if (!searchTerm) return true
      return (
        user.email.toLowerCase().includes(searchTerm) ||
        user.displayName.toLowerCase().includes(searchTerm) ||
        `${user.firstName} ${user.lastName}`.trim().toLowerCase().includes(searchTerm)
      )
    })
    .sort((a, b) => b.approvedDepositTotal - a.approvedDepositTotal || b.accountAgeDays - a.accountAgeDays)

  return {
    users,
    totalRecipients: users.length,
    summary: {
      activeUsers: users.filter((user) => user.accountStatus === "active").length,
      paidUsers: users.filter((user) => user.approvedDepositTotal >= ACTIVE_PAID_THRESHOLD).length,
      activeInvestors: users.filter((user) => user.hasActiveInvestment).length,
      completedWithdrawers: users.filter((user) => user.completedWithdrawalCount > 0).length,
      totalApprovedDeposits: users.reduce((sum, user) => sum + user.approvedDepositTotal, 0),
    },
  }
}

export const logEmailCampaign = async ({
  db,
  adminId,
  templateKey,
  filters,
  subject,
  message,
  recipients,
  preview,
  resendIds,
}: {
  db: Firestore
  adminId: string
  templateKey: EmailTemplateKey
  filters: EmailCampaignFilters
  subject: string
  message: string
  recipients: CampaignAudienceUser[]
  preview: CampaignPreview
  resendIds: string[]
}) => {
  await db.collection("adminEmailCampaigns").add({
    adminId,
    templateKey,
    filters,
    subject,
    message,
    recipientCount: recipients.length,
    recipients: recipients.slice(0, 500).map((user) => ({
      userId: user.userId,
      email: user.email,
      approvedDepositTotal: user.approvedDepositTotal,
      hasActiveInvestment: user.hasActiveInvestment,
      completedWithdrawalCount: user.completedWithdrawalCount,
    })),
    previewSummary: preview.summary,
    resendIds,
    createdAt: FieldValue.serverTimestamp(),
  })
}
