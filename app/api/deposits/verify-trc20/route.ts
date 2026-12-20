import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { getZamzamTrc20Wallet, isZamzamTrc20WalletConfigured } from "@/lib/zamzam-config"
import { decideTrc20Deposit, isValidTxid, normalizeTxid } from "@/lib/trc20-verify"
import { fetchSolidifiedTxInfo, fetchTxEvents, TronGridUnavailableError } from "@/lib/server-tron"
import {
  approveDepositAndCredit,
  claimTxidForReview,
  DepositAlreadyProcessedError,
  TxidAlreadyUsedError,
} from "@/lib/server-deposit-approval"
import { sendAdminDepositAlert } from "@/lib/admin-money-alert"

export const runtime = "nodejs"

/**
 * POST /api/deposits/verify-trc20 { depositId, txid }
 *
 * TRC20 USDT auto-approval (owner approved 2026-12-13, admin manual
 * override kept). The caller must own the pending deposit. On-chain
 * verification via TronGrid; the decision logic is the pure function in
 * lib/trc20-verify.ts. Outcomes:
 *   approved       — credited via the shared admin crediting path
 *   manual_review  — txid + received amount saved, flagged for admin
 *   not_found_yet  — tx unknown / not confirmed yet; retry in a minute
 *   tx_failed      — on-chain transaction failed
 *   already_used   — txid already credited/claimed by another deposit
 *   retry          — TronGrid unavailable; nothing changed
 * No outcome except "approved" credits anything.
 */
export async function POST(req: Request) {
  try {
    const authorization = req.headers.get("authorization")
    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized - No token provided" }, { status: 401 })
    }
    const token = authorization.split("Bearer ")[1]
    const { auth: adminAuth, db } = ensureAdminInitialized()

    let decodedToken
    try {
      decodedToken = await adminAuth.verifyIdToken(token)
    } catch {
      return NextResponse.json({ error: "Unauthorized - Invalid token" }, { status: 401 })
    }
    const uid = decodedToken.uid

    const limit = await checkRateLimit({ key: `trc20-verify:${uid}`, max: 20, windowMs: 60 * 60 * 1000 })
    if (!limit.allowed) {
      return NextResponse.json(
        { status: "retry", error: "Too many verification attempts. Please try again later." },
        { status: 429 },
      )
    }

    const body = await req.json().catch(() => ({}))
    const depositId = typeof body?.depositId === "string" ? body.depositId.trim() : ""
    const rawTxid = typeof body?.txid === "string" ? body.txid.trim() : ""
    if (!depositId) {
      return NextResponse.json({ error: "Deposit ID is required" }, { status: 400 })
    }
    if (!isValidTxid(rawTxid)) {
      return NextResponse.json(
        { status: "invalid_txid", error: "Transaction ID must be 64 hexadecimal characters." },
        { status: 400 },
      )
    }
    const txid = normalizeTxid(rawTxid)

    if (!isZamzamTrc20WalletConfigured()) {
      return NextResponse.json(
        { status: "retry", error: "Deposit wallet is not configured. Please contact support." },
        { status: 503 },
      )
    }

    const depositRef = db.collection("deposits").doc(depositId)
    const depositSnap = await depositRef.get()
    if (!depositSnap.exists) {
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 })
    }
    const deposit = depositSnap.data() || {}
    if (String(deposit.userId || "") !== uid) {
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 })
    }
    if (String(deposit.status || "pending") !== "pending") {
      return NextResponse.json(
        { status: "already_processed", error: `Deposit already processed with status: ${deposit.status}` },
        { status: 409 },
      )
    }
    const requestedAmount = Number(deposit.amount || 0)
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || requestedAmount > 1_000_000) {
      return NextResponse.json({ status: "manual_review", error: "Deposit amount needs admin review." }, { status: 400 })
    }

    const alertEmail = String(deposit.userEmail || decodedToken.email || "")

    // Fast replay check (the atomic claim in the credit transaction is
    // the real guard; this just avoids a TronGrid call for known reuse).
    const existingClaim = await db.collection("used_txids").doc(txid).get()
    if (existingClaim.exists && String(existingClaim.data()?.depositId || "") !== depositId) {
      await depositRef.update({
        autoVerifyLastAttemptAt: FieldValue.serverTimestamp(),
        autoVerifyLastResult: "already_used",
        updatedAt: FieldValue.serverTimestamp(),
      })
      return NextResponse.json({
        status: "already_used",
        error: "This transaction ID has already been used for another deposit.",
      })
    }

    // Live minimum deposit (Admin Settings → settings/deposit), floor 100.
    let minDepositUsdt = 100
    try {
      const settingsSnap = await db.collection("settings").doc("deposit").get()
      const value = Number(settingsSnap.data()?.minDepositUsdt)
      if (Number.isFinite(value) && value >= 100 && value <= 1_000_000) {
        minDepositUsdt = Math.floor(value)
      }
    } catch {
      // Settings unreadable — keep the 100 floor.
    }

    let txInfo
    let events
    try {
      txInfo = await fetchSolidifiedTxInfo(txid)
      events = txInfo ? await fetchTxEvents(txid) : null
    } catch (error) {
      if (error instanceof TronGridUnavailableError) {
        await depositRef.update({
          autoVerifyLastAttemptAt: FieldValue.serverTimestamp(),
          autoVerifyLastResult: "trongrid_unavailable",
          updatedAt: FieldValue.serverTimestamp(),
        })
        return NextResponse.json({
          status: "retry",
          error: "Verification service is busy. Please try again in a minute.",
        })
      }
      throw error
    }

    const decision = decideTrc20Deposit({
      txInfo,
      events,
      ourWallet: getZamzamTrc20Wallet(),
      requestedAmount,
      minDepositUsdt,
      nowMs: Date.now(),
    })

    if (decision.kind === "not_found_yet") {
      await depositRef.update({
        transactionId: txid,
        txid,
        autoVerifyLastAttemptAt: FieldValue.serverTimestamp(),
        autoVerifyLastResult: "not_found_yet",
        updatedAt: FieldValue.serverTimestamp(),
      })
      await sendAdminDepositAlert({ db, depositId, userEmail: alertEmail, amount: requestedAmount, status: "new_request", reason: "Transaction not confirmed yet" })
      return NextResponse.json({
        status: "not_found_yet",
        error: "Transaction not found or not confirmed yet. Please try again in a minute.",
      })
    }

    if (decision.kind === "tx_failed") {
      await depositRef.update({
        transactionId: txid,
        txid,
        autoVerifyLastAttemptAt: FieldValue.serverTimestamp(),
        autoVerifyLastResult: decision.reason,
        updatedAt: FieldValue.serverTimestamp(),
      })
      await sendAdminDepositAlert({ db, depositId, userEmail: alertEmail, amount: requestedAmount, status: "new_request", reason: decision.reason })
      return NextResponse.json({
        status: "tx_failed",
        error: "This transaction failed on the TRON network. No USDT was received.",
      })
    }

    if (decision.kind === "manual_review") {
      // Claim first so the txid cannot be presented elsewhere while the
      // admin reviews; only claim when USDT actually reached our wallet
      // (receivedAmount present) — wrong-recipient/contract txids are not
      // ours to burn.
      if (decision.receivedAmount !== undefined) {
        const claimed = await claimTxidForReview({ db, txid, depositId, userId: uid })
        if (!claimed) {
          return NextResponse.json({
            status: "already_used",
            error: "This transaction ID has already been used for another deposit.",
          })
        }
      }
      await depositRef.update({
        transactionId: txid,
        txid,
        ...(decision.receivedAmount !== undefined ? { receivedAmount: decision.receivedAmount } : {}),
        ...(decision.fromAddress ? { fromAddress: decision.fromAddress } : {}),
        autoVerifyFlag: "manual_review",
        autoVerifyReason: decision.reason,
        autoVerifyLastAttemptAt: FieldValue.serverTimestamp(),
        autoVerifyLastResult: decision.reason,
        updatedAt: FieldValue.serverTimestamp(),
      })
      await sendAdminDepositAlert({ db, depositId, userEmail: alertEmail, amount: requestedAmount, status: "manual_review", receivedAmount: decision.receivedAmount, reason: decision.reason })
      return NextResponse.json({
        status: "manual_review",
        reason: decision.reason,
        receivedAmount: decision.receivedAmount,
        error: "We could not auto-approve this deposit. It has been sent to admin for manual review.",
      })
    }

    // decision.kind === "approve" — credit actual received amount through
    // the exact path admin approval uses, claiming the txid atomically.
    try {
      await approveDepositAndCredit({
        db,
        depositId,
        creditAmount: decision.receivedAmount,
        processedBy: "auto_trc20",
        approvalSource: "auto_trc20",
        notes: "Auto-approved: TRC20 USDT verified on-chain via TronGrid",
        txid,
        receivedAmount: decision.receivedAmount,
        fromAddress: decision.fromAddress,
      })
    } catch (error) {
      if (error instanceof TxidAlreadyUsedError) {
        return NextResponse.json({ status: "already_used", error: error.message })
      }
      if (error instanceof DepositAlreadyProcessedError) {
        return NextResponse.json({ status: "already_processed", error: error.message }, { status: 409 })
      }
      throw error
    }

    await sendAdminDepositAlert({ db, depositId, userEmail: alertEmail, amount: requestedAmount, status: "auto_approved", receivedAmount: decision.receivedAmount })
    return NextResponse.json({
      status: "approved",
      creditedAmount: decision.receivedAmount,
      requestedAmount,
      message: `Deposit approved. $${decision.receivedAmount} USDT added to your wallet.`,
    })
  } catch (error: any) {
    console.error("[VERIFY_TRC20_POST]", error?.message || error)
    return NextResponse.json(
      { status: "retry", error: "Verification failed. Please try again, or wait for admin review." },
      { status: 500 },
    )
  }
}
