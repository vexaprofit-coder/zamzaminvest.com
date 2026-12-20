/**
 * Ban / unban notice email to the user (owner request 2026-12-20).
 * A banned user cannot log in, so support chat is unreachable for them;
 * the email carries the reason (when given) and the support address to
 * appeal to. Call only on an actual state change. Never throws.
 */
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"
import { accountBannedEmail, accountUnbannedEmail } from "@/lib/email-templates"

export async function sendAccountBanEmail(input: {
  userData: Record<string, any>
  banned: boolean
  reason?: string
}): Promise<void> {
  const to = String(input.userData.email || "").trim()
  if (!to) return
  const name = displayNameOf(input.userData)
  const lang = langOf(input.userData)
  await sendZamzamEmail({
    to,
    email: input.banned
      ? accountBannedEmail({ name, reason: input.reason, lang })
      : accountUnbannedEmail({ name, lang }),
    templateId: input.banned ? "account_banned" : "account_unbanned",
  })
}
