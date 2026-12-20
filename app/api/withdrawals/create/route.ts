/**
 * POST /api/withdrawals/create — user requests a withdrawal (SECURITY AUDIT 2026-12-04).
 *
 * This REPLACES the old client-side flow (lib/withdrawal-service.ts
 * createWithdrawalRequest), which did the balance check AND the wallet
 * debit in the browser with a Firestore batch:
 * - The balance check was read-then-write with no transaction, so two
 *   concurrent requests could both pass and double-spend.
 * - The debit wrote `userStats` from the client, but the Firestore rules
 *   only allow admins to update `userStats` — so the debit either failed
 *   live or only worked because the published rules were looser than the
 *   repo file. Either way, money movement must not depend on client code.
 *
 * Here the check + debit + withdrawal doc + transaction record happen in
 * ONE server transaction, keyed to the caller's verified ID token — a
 * user can never withdraw from anyone else's wallet or with a forged
 * amount. Rate limited to 5 requests/hour per user.
 */
import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { sendAdminWithdrawalAlert } from "@/lib/admin-money-alert"

export const runtime = "nodejs"

const NETWORK_FEE = 1 // $1 TRC20 network fee
const MAX_WITHDRAWALS_PER_HOUR = 5
const TRON_ADDRESS_RE = /^T[1-9A-HJ-NP-Za-km-z]{33}$/

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    const userId = decoded.uid
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const amount = Number(body?.amount || 0)
    const method = String(body?.method || "").trim()
    const address = String(body?.details?.address || body?.address || "").trim()

    if (body?.userId && String(body.userId) !== userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      return NextResponse.json({ error: "Enter a valid withdrawal amount." }, { status: 400 })
    }
    if (method !== "TRC20") {
      return NextResponse.json({ error: "Unsupported withdrawal method." }, { status: 400 })
    }
    if (!TRON_ADDRESS_RE.test(address)) {
      return NextResponse.json({ error: "Enter a valid TRC20 wallet address." }, { status: 400 })
    }

    const limited = await checkRateLimit({
      key: `withdrawal-create:${userId}`,
      max: MAX_WITHDRAWALS_PER_HOUR,
      windowMs: 60 * 60 * 1000,
    })
    if (!limited.allowed) {
      return NextResponse.json(
        { error: "Too many withdrawal requests. Please wait an hour and try again." },
        { status: 429 },
      )
    }

    const networkFee = NETWORK_FEE
    const finalAmount = Math.max(0, amount - networkFee)

    const userStatsRef = db.collection("userStats").doc(userId)
    const withdrawalRef = db.collection("withdrawals").doc()
    const transactionRef = db.collection("transactions").doc()
    const notificationRef = db.collection("userNotifications").doc()

    await db.runTransaction(async (tx) => {
      const statsSnap = await tx.get(userStatsRef)
      if (!statsSnap.exists) {
        throw new Error("INSUFFICIENT_FUNDS")
      }
      const stats = statsSnap.data() || {}
      const earningWallet = Number(stats.earning_wallet || 0)
      const mainWallet = Number(stats.balance || 0)
      const availableBalance = earningWallet + mainWallet
      if (availableBalance < amount) {
        throw new Error("INSUFFICIENT_FUNDS")
      }

      const remainingFromMain = Math.max(0, amount - earningWallet)
      const nextEarningWallet = Math.max(0, earningWallet - amount)
      const nextMainWallet = Math.max(0, mainWallet - remainingFromMain)

      tx.set(withdrawalRef, {
        userId,
        amount,
        finalAmount,
        networkFee,
        method,
        details: { address },
        status: "pending",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })

      tx.update(userStatsRef, {
        earning_wallet: nextEarningWallet,
        balance: nextMainWallet,
        updatedAt: FieldValue.serverTimestamp(),
      })

      tx.set(transactionRef, {
        userId,
        type: "withdrawal",
        amount,
        status: "pending",
        method,
        details: {
          address,
          withdrawalId: withdrawalRef.id,
          networkFee,
          finalAmount,
        },
        date: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      })

      tx.set(notificationRef, {
        notificationId: "",
        userId,
        title: "Withdrawal Requested",
        message: `Your withdrawal request of $${amount.toFixed(2)} has been submitted for review.`,
        type: "info",
        priority: "normal",
        createdAt: FieldValue.serverTimestamp(),
        read: false,
        clicked: false,
        metadata: {
          withdrawalId: withdrawalRef.id,
          amount,
          method,
        },
      })
    })

    // Admin alert (owner 2026-12-20) — never blocks the withdrawal.
    let userEmail = String(decoded.email || "")
    if (!userEmail) {
      try {
        const userSnap = await db.collection("users").doc(userId).get()
        userEmail = String(userSnap.data()?.email || "")
      } catch {}
    }
    await sendAdminWithdrawalAlert({
      db,
      withdrawalId: withdrawalRef.id,
      userEmail,
      amount,
      finalAmount,
      walletAddress: address,
    })

    return NextResponse.json({
      success: true,
      message: `Withdrawal request for $${amount.toFixed(2)} created successfully.`,
      withdrawalId: withdrawalRef.id,
    })
  } catch (error: any) {
    console.error("[WITHDRAWAL_CREATE]", error?.message || error)
    if (error?.message === "INSUFFICIENT_FUNDS") {
      return NextResponse.json({ error: "Insufficient available balance." }, { status: 400 })
    }
    return NextResponse.json({ error: "Failed to create withdrawal request" }, { status: 500 })
  }
}
