import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

// Import the middleware at the top of the file
import { ensureValidDepositDates } from "@/lib/deposit-date-middleware"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { getZamzamTrc20Wallet, isZamzamTrc20WalletConfigured, ZAMZAM_DEPOSIT } from "@/lib/zamzam-config"
import { createUserNotification } from "@/lib/server-notifications"
import { depositApprovedEmail, depositRejectedEmail } from "@/lib/email-templates"
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"
import { processReferralDepositOnApproval } from "@/lib/server-referrals"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const authorization = req.headers.get("authorization")

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized - No token provided" }, { status: 401 })
    }

    const token = authorization.split("Bearer ")[1]

    const { auth: adminAuth, db } = ensureAdminInitialized()
    const getDocSnapshot = async (collectionName: string, docId: string) => {
      if (!db || typeof (db as any).collection !== "function") {
        throw new Error("Admin Firestore is not available")
      }

      const docRef = db.collection(collectionName).doc(docId)
      if (typeof (db as any).getAll === "function") {
        const [snap] = await (db as any).getAll(docRef)
        return snap
      }

      if (typeof (docRef as any).get === "function") {
        return await docRef.get()
      }

      throw new Error("Firestore document get() not supported in this runtime")
    }

    // Verify the Firebase token
    let decodedToken
    try {
      decodedToken = await adminAuth.verifyIdToken(token)
    } catch (error) {
      console.error("Token verification failed:", error)
      return NextResponse.json({ error: "Unauthorized - Invalid token" }, { status: 401 })
    }

    const adminId = decodedToken.uid

    // ADMIN CHECK (added 2026-12-01 build-check): verifying a Firebase ID
    // token alone is NOT enough — any signed-in user could otherwise approve
    // or reject any deposit. Mirror app/api/admin/process-withdrawal: the
    // caller must have role "admin" on their users/{uid} doc, and if the
    // ADMIN_EMAILS allowlist is set their email must be on it.
    const adminSnap = await getDocSnapshot("users", adminId)
    if (!adminSnap.exists) {
      return NextResponse.json({ error: "Unauthorized - Admin user not found" }, { status: 403 })
    }
    const adminData = adminSnap.data() || {}
    if (adminData.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized - Admin role required" }, { status: 403 })
    }
    const allowlist = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
    const callerEmail = String(decodedToken.email || "").toLowerCase()
    if (allowlist.length > 0 && !allowlist.includes(callerEmail)) {
      return NextResponse.json({ error: "Unauthorized - Email not on admin allowlist" }, { status: 403 })
    }

    const body = await req.json()
    const { depositId, status, notes } = body

    if (!depositId) {
      return NextResponse.json({ error: "Deposit ID is required" }, { status: 400 })
    }

    if (!status || !["approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Valid status (approved/rejected) is required" }, { status: 400 })
    }

    // Get the deposit
    const depositRef = db.collection("deposits").doc(depositId)
    const depositDoc = await getDocSnapshot("deposits", depositId)

    if (!depositDoc.exists) {
      return NextResponse.json({ error: "Deposit not found" }, { status: 404 })
    }

    const depositData = depositDoc.data()
    const userId = depositData?.userId
    const amount = depositData?.amount
    const currentStatus = depositData?.status

    if (!userId) {
      return NextResponse.json({ error: "Deposit is missing userId" }, { status: 400 })
    }

    if (amount === undefined || amount === null || Number.isNaN(Number(amount))) {
      return NextResponse.json({ error: "Deposit amount is invalid" }, { status: 400 })
    }
    const amountValue = Number(amount)
    // SECURITY AUDIT 2026-12-04: a deposit doc is client-created, so its
    // amount is untrusted — never credit zero/negative/huge values, and
    // never let a forged amount slip through (min $100 is the deposit rule).
    if (!Number.isFinite(amountValue) || amountValue < 100 || amountValue > 1000000) {
      return NextResponse.json({ error: "Deposit amount is invalid" }, { status: 400 })
    }
    const safeNotes = typeof notes === "string" ? notes.slice(0, 1000) : ""

    // The user must exist BEFORE anything is marked approved.
    const userDoc = await getDocSnapshot("users", userId)
    if (!userDoc.exists) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    if (currentStatus && currentStatus !== "pending") {
      return NextResponse.json({ error: `Deposit already processed with status: ${currentStatus}` }, { status: 409 })
    }

    console.log(`🏦 Processing deposit ${depositId} for user ${userId}`)
    console.log(`💰 Amount: $${amountValue}, Status: ${status}`)
    // TRC20 single source of truth: lib/zamzam-config.ts ZAMZAM_DEPOSIT +
    // env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET (via getZamzamTrc20Wallet()).
    // Deposits are USDT (TRC20) only. REUSE DECISION (Gamca, 2026-12-01
    // 14:35): the live receiving wallet is Gamca's own reused wallet
    // TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS. The receiving wallet is recorded
    // on the transaction for audit.
    const receivingWallet = getZamzamTrc20Wallet()
    const receivingWalletConfigured = isZamzamTrc20WalletConfigured()
    if (!receivingWalletConfigured) {
      console.warn(
        "[PROCESS_DEPOSIT] Zamzam TRC20 wallet not configured (not a valid TRON address). Deposit approval still proceeds — admin must confirm the payment arrived at the real Zamzam wallet before approving.",
      )
    }

    // SECURITY AUDIT 2026-12-04: the status check + balance credit MUST be
    // one transaction. The old code checked `status === "pending"`, then
    // updated the doc, then read-modify-wrote the balance in separate
    // calls — two admins approving the same deposit at once could both
    // pass the check and credit the wallet twice (and a concurrent
    // investment could lose the update). FieldValue.increment inside the
    // transaction makes the credit atomic.
    const userStatsRef = db.collection("userStats").doc(userId)
    try {
      await db.runTransaction(async (tx) => {
        const fresh = await tx.get(depositRef)
        if (!fresh.exists) throw new Error("Deposit not found")
        const freshStatus = String(fresh.data()?.status || "pending")
        if (freshStatus !== "pending") {
          throw new Error(`Deposit already processed with status: ${freshStatus}`)
        }
        const statsSnap = await tx.get(userStatsRef)
        const updates = ensureValidDepositDates(
          {
            status,
            processedBy: adminId,
            processedAt: FieldValue.serverTimestamp(),
            notes: safeNotes,
            updatedAt: FieldValue.serverTimestamp(),
            ...(status === "approved" ? { walletCredited: true } : {}),
          },
          FieldValue.serverTimestamp(),
        )
        tx.update(depositRef, updates)
        if (status === "approved") {
          if (statsSnap.exists) {
            tx.update(userStatsRef, {
              balance: FieldValue.increment(amountValue),
              updatedAt: FieldValue.serverTimestamp(),
            })
          } else {
            tx.set(userStatsRef, {
              userId,
              balance: amountValue,
              earning_wallet: 0,
              locked_wallet: 0,
              totalEarned: 0,
              createdAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp(),
            })
          }
        }
      })
    } catch (txError: any) {
      if (String(txError?.message || "").startsWith("Deposit already processed")) {
        return NextResponse.json({ error: txError.message }, { status: 409 })
      }
      if (txError?.message === "Deposit not found") {
        return NextResponse.json({ error: "Deposit not found" }, { status: 404 })
      }
      throw txError
    }

    // If approved, update user balance only (wallet top-up)
    if (status === "approved") {
      // Create transaction record
      await db.collection("transactions").add({
        userId,
        type: "deposit",
        amount: amountValue,
        status: "completed",
        method: depositData.method || ZAMZAM_DEPOSIT.method,
        details: {
          depositId,
          notes: safeNotes || "Deposit approved by admin",
          network: ZAMZAM_DEPOSIT.network,
          currency: ZAMZAM_DEPOSIT.currency,
          // Recorded for audit. Live reused wallet (Gamca 2026-12-01 14:35):
          // TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS — this IS the payment destination.
          receivingWallet,
          receivingWalletConfigured,
        },
        date: new Date(),
        createdAt: FieldValue.serverTimestamp(),
      })

      await createUserNotification({
        db,
        userId,
        title: "Deposit Approved",
        message: `Your deposit of $${amountValue} has been approved. The amount was added to your wallet.`,
        type: "success",
        priority: "normal",
        metadata: {
          event: "deposit_approved",
          depositId,
          amount: amountValue,
          status: "approved",
        },
        dedupeKey: `deposit-approved:${depositId}`,
      })

      // (d) Deposit-approved email (best-effort, never fails the approval).
      {
        const userData = userDoc.data() || {}
        const userEmail = String(userData.email || "")
        if (userEmail) {
          await sendZamzamEmail({
            to: userEmail,
            email: depositApprovedEmail({ name: displayNameOf(userData), amount: amountValue, lang: langOf(userData) }),
            templateId: "deposit_approved",
          })
        }
      }

      await processReferralDepositOnApproval({
        db,
        referredUserId: userId,
        depositId,
        depositAmount: amountValue,
      })
    } else {
      await createUserNotification({
        db,
        userId,
        title: "Deposit Rejected",
        message: `Your deposit of $${amountValue} has been rejected. Reason: ${safeNotes || "Not specified"}`,
        type: "error",
        priority: "high",
        metadata: {
          event: "deposit_rejected",
          depositId,
          amount: amountValue,
          status: "rejected",
          reason: safeNotes || "Not specified",
        },
        dedupeKey: `deposit-rejected:${depositId}`,
      })

      // (e) Deposit-rejected email with the reason (best-effort).
      {
        const rejectedUserDoc = await getDocSnapshot("users", userId)
        const userData = rejectedUserDoc.exists ? rejectedUserDoc.data() : {}
        const userEmail = String((userData as any)?.email || "")
        if (userEmail) {
          await sendZamzamEmail({
            to: userEmail,
            email: depositRejectedEmail({ name: displayNameOf(userData as any), amount: amountValue, reason: safeNotes || undefined }),
            templateId: "deposit_rejected",
          })
        }
      }
    }

    return NextResponse.json({
      message: `Deposit ${status} successfully`,
      depositId,
    })
  } catch (error: any) {
    console.error("[PROCESS_DEPOSIT_POST]", error?.message || error)
    return NextResponse.json({ error: "Failed to process deposit" }, { status: 500 })
  }
}
