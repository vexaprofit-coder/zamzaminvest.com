import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

// Import the middleware at the top of the file
import { ensureValidDepositDates } from "@/lib/deposit-date-middleware"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createUserNotification } from "@/lib/server-notifications"
import { depositRejectedEmail } from "@/lib/email-templates"
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"
import {
  approveDepositAndCredit,
  DepositAlreadyProcessedError,
  TxidAlreadyUsedError,
} from "@/lib/server-deposit-approval"
import { isValidTxid } from "@/lib/trc20-verify"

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

    if (status === "approved") {
      // Shared crediting path (2026-12-13): identical atomic credit +
      // ledger + notification + email + referral processing as TRC20
      // auto-approval. If the deposit carries a valid-format txid, it is
      // claimed in used_txids inside the credit transaction so it can
      // never credit a second deposit.
      const rawTxid = String(depositData?.txid || depositData?.transactionId || "").trim()
      try {
        await approveDepositAndCredit({
          db,
          depositId,
          creditAmount: amountValue,
          processedBy: adminId,
          approvalSource: "manual",
          notes: safeNotes,
          ...(isValidTxid(rawTxid) ? { txid: rawTxid } : {}),
          ...(typeof depositData?.receivedAmount === "number"
            ? { receivedAmount: depositData.receivedAmount }
            : {}),
        })
      } catch (txError: any) {
        if (txError instanceof DepositAlreadyProcessedError) {
          return NextResponse.json({ error: txError.message }, { status: 409 })
        }
        if (txError instanceof TxidAlreadyUsedError) {
          return NextResponse.json({ error: txError.message }, { status: 409 })
        }
        if (txError?.message === "Deposit not found" || txError?.message === "User not found") {
          return NextResponse.json({ error: txError.message }, { status: 404 })
        }
        throw txError
      }
    } else {
      // Rejection: status flip only, no credit. Same pending re-check
      // inside a transaction as approval, so approve/reject races and
      // double-processing cannot both win.
      try {
        await db.runTransaction(async (tx: any) => {
          const fresh = await tx.get(depositRef)
          if (!fresh.exists) throw new Error("Deposit not found")
          const freshStatus = String(fresh.data()?.status || "pending")
          if (freshStatus !== "pending") {
            throw new DepositAlreadyProcessedError(freshStatus)
          }
          tx.update(
            depositRef,
            ensureValidDepositDates(
              {
                status: "rejected",
                processedBy: adminId,
                processedAt: FieldValue.serverTimestamp(),
                notes: safeNotes,
                updatedAt: FieldValue.serverTimestamp(),
              },
              FieldValue.serverTimestamp(),
            ),
          )
        })
      } catch (txError: any) {
        if (txError instanceof DepositAlreadyProcessedError) {
          return NextResponse.json({ error: txError.message }, { status: 409 })
        }
        if (txError?.message === "Deposit not found") {
          return NextResponse.json({ error: "Deposit not found" }, { status: 404 })
        }
        throw txError
      }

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
      // Owner report 2026-12-14: in-app notice arrived, email did not.
      // The send existed but was invisible when it failed: the result was
      // ignored, the template was EN-only with no lang passed, the user
      // doc was needlessly re-fetched (a throw there 500'd the request
      // AFTER the rejection + notification), and there was no fallback
      // address. Now: reuse the user doc fetched above, fall back to the
      // deposit's stored userEmail, send in the user's language, log the
      // outcome (never secrets), and never fail the rejection over email.
      try {
        const userData = (userDoc.data() || {}) as Record<string, any>
        const userEmail = String(userData.email || depositData?.userEmail || "").trim()
        if (userEmail) {
          const emailResult = await sendZamzamEmail({
            to: userEmail,
            email: depositRejectedEmail({
              name: displayNameOf(userData),
              amount: amountValue,
              reason: safeNotes || undefined,
              lang: langOf(userData),
            }),
            templateId: "deposit_rejected",
          })
          if (!emailResult.ok) {
            console.error(
              `[process-deposit] rejection email failed for deposit ${depositId}:`,
              emailResult.error || "unknown error",
            )
          }
        } else {
          console.warn(`[process-deposit] no email on file for user ${userId}; rejection email skipped`)
        }
      } catch (emailError: any) {
        console.error(
          `[process-deposit] rejection email error for deposit ${depositId}:`,
          emailError?.message || emailError,
        )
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
