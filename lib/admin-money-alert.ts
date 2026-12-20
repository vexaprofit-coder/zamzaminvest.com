/**
 * Admin email alerts for money movement (owner request 2026-12-20:
 * deposit aur withdraw par admin ko email lazmi).
 *
 * One email per deposit / per withdrawal, to ADMIN_EMAIL (alerts inbox)
 * first; ADMIN_EMAILS (admin-login allowlist) only as fallback when
 * ADMIN_EMAIL is unset, so alerts never go to the admin login account.
 * Quota-aware (Resend free tier is 100/day). Idempotent: claim docs
 * admin_deposit_alerts/{depositId} and admin_withdrawal_alerts/{id}
 * are created with .create(), so retries/re-verifies can never re-send.
 * Never throws — an alert failure must not break deposit/withdrawal.
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore"

import { sendZamzamEmail } from "@/lib/email"

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

const alertRecipients = (): string[] => {
  const alertEnv = process.env.ADMIN_EMAIL?.trim() ? process.env.ADMIN_EMAIL : process.env.ADMIN_EMAILS || ""
  return alertEnv
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

const money = (amount: number) => `$${amount.toFixed(2)} USDT`

async function claimOnce(db: Firestore, collection: string, id: string, data: Record<string, unknown>) {
  try {
    await db.collection(collection).doc(id).create({ ...data, createdAt: FieldValue.serverTimestamp() })
    return true
  } catch {
    return false // already alerted
  }
}

export type DepositAlertStatus = "new_request" | "auto_approved" | "manual_review"

export async function sendAdminDepositAlert(input: {
  db: Firestore
  depositId: string
  userEmail: string
  amount: number
  status: DepositAlertStatus
  receivedAmount?: number
  reason?: string
}): Promise<void> {
  try {
    const admins = alertRecipients()
    if (admins.length === 0) {
      console.error("[ADMIN_DEPOSIT_ALERT] ADMIN_EMAIL/ADMIN_EMAILS env is empty, alert skipped for", input.depositId)
      return
    }
    const claimed = await claimOnce(input.db, "admin_deposit_alerts", input.depositId, {
      userEmail: input.userEmail,
      amount: input.amount,
      status: input.status,
    })
    if (!claimed) return

    const statusLabel =
      input.status === "auto_approved"
        ? "Auto-approved"
        : input.status === "manual_review"
          ? "Manual review needed"
          : "New deposit request (pending)"
    const receivedLine =
      input.receivedAmount !== undefined && input.receivedAmount !== input.amount
        ? `<p>Received on-chain: <b>${money(input.receivedAmount)}</b></p>`
        : ""
    const reasonLine = input.reason ? `<p>Reason: ${escapeHtml(input.reason)}</p>` : ""
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
      <h2 style="margin:0 0 12px">Deposit: ${escapeHtml(statusLabel)}</h2>
      <p>Amount: <b>${money(input.amount)}</b><br/>User: <b>${escapeHtml(input.userEmail || "unknown")}</b></p>
      ${receivedLine}${reasonLine}
      <p><a href="https://www.zamzaminvest.com/admin/deposits">Open admin deposits</a></p>
    </div>`
    const text = `Deposit ${statusLabel}\nAmount: ${money(input.amount)}\nUser: ${input.userEmail || "unknown"}${input.receivedAmount !== undefined ? `\nReceived: ${money(input.receivedAmount)}` : ""}${input.reason ? `\nReason: ${input.reason}` : ""}\nAdmin: https://www.zamzaminvest.com/admin/deposits`

    for (const to of admins) {
      await sendZamzamEmail({
        to,
        email: { subject: `Zamzam deposit ${money(input.amount)} — ${statusLabel} (${input.userEmail || "user"})`, html, text },
        templateId: "admin-deposit-alert",
      })
    }
  } catch (error: any) {
    console.error("[ADMIN_DEPOSIT_ALERT]", error?.message || error)
  }
}

export async function sendAdminWithdrawalAlert(input: {
  db: Firestore
  withdrawalId: string
  userEmail: string
  amount: number
  finalAmount?: number
  walletAddress: string
}): Promise<void> {
  try {
    const admins = alertRecipients()
    if (admins.length === 0) {
      console.error("[ADMIN_WITHDRAWAL_ALERT] ADMIN_EMAIL/ADMIN_EMAILS env is empty, alert skipped for", input.withdrawalId)
      return
    }
    const claimed = await claimOnce(input.db, "admin_withdrawal_alerts", input.withdrawalId, {
      userEmail: input.userEmail,
      amount: input.amount,
    })
    if (!claimed) return

    const wallet = input.walletAddress || ""
    const walletShort = wallet.length > 12 ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : wallet
    const finalLine =
      input.finalAmount !== undefined ? `<p>User receives (after fee): <b>${money(input.finalAmount)}</b></p>` : ""
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
      <h2 style="margin:0 0 12px">New withdrawal request</h2>
      <p>Amount: <b>${money(input.amount)}</b><br/>User: <b>${escapeHtml(input.userEmail || "unknown")}</b><br/>Wallet: <b>${escapeHtml(walletShort)}</b></p>
      ${finalLine}
      <p><a href="https://www.zamzaminvest.com/admin/withdrawals">Open admin withdrawals</a></p>
    </div>`
    const text = `New withdrawal request\nAmount: ${money(input.amount)}\nUser: ${input.userEmail || "unknown"}\nWallet: ${walletShort}${input.finalAmount !== undefined ? `\nUser receives: ${money(input.finalAmount)}` : ""}\nAdmin: https://www.zamzaminvest.com/admin/withdrawals`

    for (const to of admins) {
      await sendZamzamEmail({
        to,
        email: { subject: `Zamzam withdrawal ${money(input.amount)} — new request (${input.userEmail || "user"})`, html, text },
        templateId: "admin-withdrawal-alert",
      })
    }
  } catch (error: any) {
    console.error("[ADMIN_WITHDRAWAL_ALERT]", error?.message || error)
  }
}
