/**
 * Zamzam Invest — single deposit-crediting path (2026-12-13).
 *
 * Both admin manual approval (app/api/process-deposit) and TRC20
 * auto-approval (app/api/deposits/verify-trc20) credit through here, so
 * balance increment, ledger record, notification, email and referral
 * processing can never drift between the two routes.
 *
 * Replay protection: when a txid is supplied, `used_txids/{txid}` is
 * created inside the same Firestore transaction as the credit. A txid can
 * therefore credit exactly one deposit ever; a second claim (any user,
 * any deposit) fails the transaction. Manual admin approval of a deposit
 * that carries a valid-format txid claims it too.
 */
import { FieldValue } from "firebase-admin/firestore"

import { ensureValidDepositDates } from "@/lib/deposit-date-middleware"
import { createUserNotification } from "@/lib/server-notifications"
import { depositApprovedEmail } from "@/lib/email-templates"
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"
import { processReferralDepositOnApproval } from "@/lib/server-referrals"
import { getZamzamTrc20Wallet, isZamzamTrc20WalletConfigured, ZAMZAM_DEPOSIT } from "@/lib/zamzam-config"
import { isValidTxid, normalizeTxid } from "@/lib/trc20-verify"

export class DepositAlreadyProcessedError extends Error {
  constructor(status: string) {
    super(`Deposit already processed with status: ${status}`)
    this.name = "DepositAlreadyProcessedError"
  }
}

export class TxidAlreadyUsedError extends Error {
  constructor() {
    super("This transaction ID has already been used for another deposit")
    this.name = "TxidAlreadyUsedError"
  }
}

export interface ApproveDepositInput {
  db: any
  depositId: string
  /** Amount actually credited. Manual: deposit amount. Auto: received on-chain. */
  creditAmount: number
  /** Admin uid, or "auto_trc20" for automatic approval. */
  processedBy: string
  approvalSource: "manual" | "auto_trc20"
  notes?: string
  /** Validated 64-hex txid to claim, when known. */
  txid?: string
  /** On-chain received amount (auto path / flagged deposits). */
  receivedAmount?: number
  fromAddress?: string
}

/**
 * Approve + credit a pending deposit atomically, then run the same
 * post-approval side effects admin approval always ran (ledger,
 * notification, email, referral). Throws DepositAlreadyProcessedError /
 * TxidAlreadyUsedError for the caller to map to HTTP responses.
 * Caller must have already validated: deposit exists, user exists,
 * creditAmount is sane (>= 100, <= 1,000,000 for manual; auto path
 * guarantees received >= min deposit).
 */
export async function approveDepositAndCredit(input: ApproveDepositInput): Promise<void> {
  const { db, depositId, creditAmount, processedBy, approvalSource } = input
  const safeNotes = typeof input.notes === "string" ? input.notes.slice(0, 1000) : ""
  const txid = input.txid && isValidTxid(input.txid) ? normalizeTxid(input.txid) : undefined

  const depositRef = db.collection("deposits").doc(depositId)
  const depositSnap = await depositRef.get()
  if (!depositSnap.exists) throw new Error("Deposit not found")
  const depositData = depositSnap.data() || {}
  const userId = String(depositData.userId || "")
  if (!userId) throw new Error("Deposit is missing userId")
  const requestedAmount = Number(depositData.amount || 0)

  const userRef = db.collection("users").doc(userId)
  const userSnap = await userRef.get()
  if (!userSnap.exists) throw new Error("User not found")
  const userData = userSnap.data() || {}

  const userStatsRef = db.collection("userStats").doc(userId)
  const usedTxidRef = txid ? db.collection("used_txids").doc(txid) : null

  await db.runTransaction(async (tx: any) => {
    const fresh = await tx.get(depositRef)
    if (!fresh.exists) throw new Error("Deposit not found")
    const freshStatus = String(fresh.data()?.status || "pending")
    if (freshStatus !== "pending") throw new DepositAlreadyProcessedError(freshStatus)

    if (usedTxidRef && txid) {
      const claim = await tx.get(usedTxidRef)
      if (claim.exists) {
        const claimData = claim.data() || {}
        // Same deposit re-claiming (e.g. flagged for review, then admin
        // approves) is fine; any other deposit is replay.
        if (String(claimData.depositId || "") !== depositId) {
          throw new TxidAlreadyUsedError()
        }
      }
    }

    const statsSnap = await tx.get(userStatsRef)

    const updates = ensureValidDepositDates(
      {
        status: "approved",
        processedBy,
        processedAt: FieldValue.serverTimestamp(),
        notes: safeNotes,
        updatedAt: FieldValue.serverTimestamp(),
        walletCredited: true,
        approvalSource,
        creditedAmount: creditAmount,
        ...(approvalSource === "auto_trc20"
          ? {
              // Deposit amount becomes what was actually received/credited;
              // the originally requested amount is preserved alongside.
              amount: creditAmount,
              requestedAmount,
              autoVerifiedAt: FieldValue.serverTimestamp(),
            }
          : {}),
        ...(txid ? { txid, transactionId: txid } : {}),
        ...(input.receivedAmount !== undefined ? { receivedAmount: input.receivedAmount } : {}),
        ...(input.fromAddress ? { fromAddress: input.fromAddress } : {}),
      },
      FieldValue.serverTimestamp(),
    )
    tx.update(depositRef, updates)

    if (usedTxidRef && txid) {
      tx.set(usedTxidRef, {
        txid,
        depositId,
        userId,
        creditAmount,
        approvalSource,
        claimedAt: FieldValue.serverTimestamp(),
      })
    }

    if (statsSnap.exists) {
      tx.update(userStatsRef, {
        balance: FieldValue.increment(creditAmount),
        updatedAt: FieldValue.serverTimestamp(),
      })
    } else {
      tx.set(userStatsRef, {
        userId,
        balance: creditAmount,
        earning_wallet: 0,
        locked_wallet: 0,
        totalEarned: 0,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
    }
  })

  // Post-approval side effects — identical to the original admin path.
  const receivingWallet = getZamzamTrc20Wallet()
  await db.collection("transactions").add({
    userId,
    type: "deposit",
    amount: creditAmount,
    status: "completed",
    method: depositData.method || ZAMZAM_DEPOSIT.method,
    details: {
      depositId,
      notes:
        safeNotes ||
        (approvalSource === "auto_trc20"
          ? "Deposit auto-approved after TRC20 on-chain verification"
          : "Deposit approved by admin"),
      network: ZAMZAM_DEPOSIT.network,
      currency: ZAMZAM_DEPOSIT.currency,
      receivingWallet,
      receivingWalletConfigured: isZamzamTrc20WalletConfigured(),
      approvalSource,
      ...(txid ? { txid } : {}),
      ...(input.receivedAmount !== undefined ? { receivedAmount: input.receivedAmount } : {}),
      ...(approvalSource === "auto_trc20" && requestedAmount !== creditAmount
        ? { requestedAmount }
        : {}),
    },
    date: new Date(),
    createdAt: FieldValue.serverTimestamp(),
  })

  await createUserNotification({
    db,
    userId,
    title: "Deposit Approved",
    message: `Your deposit of $${creditAmount} has been approved. The amount was added to your wallet.`,
    type: "success",
    priority: "normal",
    metadata: {
      event: "deposit_approved",
      depositId,
      amount: creditAmount,
      status: "approved",
      approvalSource,
    },
    dedupeKey: `deposit-approved:${depositId}`,
  })

  const userEmail = String(userData.email || "")
  if (userEmail) {
    await sendZamzamEmail({
      to: userEmail,
      email: depositApprovedEmail({ name: displayNameOf(userData), amount: creditAmount, lang: langOf(userData) }),
      templateId: "deposit_approved",
    })
  }

  await processReferralDepositOnApproval({
    db,
    referredUserId: userId,
    depositId,
    depositAmount: creditAmount,
  })
}

/**
 * Claim a txid for a deposit flagged for manual review (amount mismatch
 * etc.) so it cannot be presented for a second deposit while admin
 * reviews. Returns false when another deposit already claimed it.
 */
export async function claimTxidForReview(input: {
  db: any
  txid: string
  depositId: string
  userId: string
}): Promise<boolean> {
  const txid = normalizeTxid(input.txid)
  const ref = input.db.collection("used_txids").doc(txid)
  try {
    await input.db.runTransaction(async (tx: any) => {
      const claim = await tx.get(ref)
      if (claim.exists) {
        if (String(claim.data()?.depositId || "") !== input.depositId) {
          throw new TxidAlreadyUsedError()
        }
        return
      }
      tx.create(ref, {
        txid,
        depositId: input.depositId,
        userId: input.userId,
        approvalSource: "manual_review_flag",
        claimedAt: FieldValue.serverTimestamp(),
      })
    })
    return true
  } catch (error) {
    if (error instanceof TxidAlreadyUsedError) return false
    throw error
  }
}
