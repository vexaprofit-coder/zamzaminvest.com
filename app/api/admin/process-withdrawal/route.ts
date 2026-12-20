import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createUserNotification } from "@/lib/server-notifications"
import { withdrawalApprovedEmail, withdrawalRejectedEmail } from "@/lib/email-templates"
import { displayNameOf, langOf, sendZamzamEmail } from "@/lib/email"

export const runtime = "nodejs"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

export async function POST(request: NextRequest) {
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
    if (!adminSnap.exists) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const adminData = adminSnap.data() || {}
    if (adminData.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const allowlist = parseAllowlist(process.env.ADMIN_EMAILS)
    const email = (decoded.email || "").toLowerCase()
    if (allowlist.length > 0 && !allowlist.includes(email)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    const withdrawalId = typeof body?.withdrawalId === "string" ? body.withdrawalId.trim() : ""
    const action = body?.action as "completed" | "rejected"
    // SECURITY AUDIT 2026-12-04: cap free-text fields — unbounded admin
    // notes/hash were stored verbatim and echoed into notifications/emails.
    const adminNotes = String(body?.adminNotes || "").trim().slice(0, 1000)
    const transactionHash = String(body?.transactionHash || "").trim().slice(0, 200)

    if (!withdrawalId) {
      return NextResponse.json({ error: "withdrawalId is required" }, { status: 400 })
    }

    if (action !== "completed" && action !== "rejected") {
      return NextResponse.json({ error: "action must be completed or rejected" }, { status: 400 })
    }

    if (action === "rejected" && !adminNotes) {
      return NextResponse.json({ error: "Rejection reason is required" }, { status: 400 })
    }

    const withdrawalRef = db.collection("withdrawals").doc(withdrawalId)
    const withdrawalSnap = await withdrawalRef.get()
    if (!withdrawalSnap.exists) {
      return NextResponse.json({ error: "Withdrawal not found" }, { status: 404 })
    }

    const withdrawalData = withdrawalSnap.data() || {}
    const currentStatus = String(withdrawalData.status || "pending")
    if (currentStatus !== "pending" && currentStatus !== "processing") {
      return NextResponse.json({ error: `Withdrawal already processed with status: ${currentStatus}` }, { status: 409 })
    }

    const userId = String(withdrawalData.userId || "")
    const amount = Number(withdrawalData.amount || 0)
    // SECURITY AUDIT 2026-12-04: withdrawal docs are client-created, so
    // the amount is untrusted — never complete/refund a zero, negative or
    // absurd amount.
    if (!userId || !Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      return NextResponse.json({ error: "Withdrawal data is invalid" }, { status: 400 })
    }

    const withdrawalUserSnap = await db.collection("users").doc(userId).get()
    const withdrawalUserData = withdrawalUserSnap.data() || {}
    const withdrawalUserEmail = String(withdrawalUserData.email || "")

    const updates: Record<string, unknown> = {
      status: action,
      processedAt: FieldValue.serverTimestamp(),
      processedBy: decoded.uid,
      updatedAt: FieldValue.serverTimestamp(),
      adminNotes: adminNotes || (action === "completed" ? "Withdrawal approved and completed" : "Withdrawal rejected"),
    }

    if (transactionHash) {
      updates.transactionHash = transactionHash
    }

    // SECURITY AUDIT 2026-12-04: status check + status update + (on
    // reject) refund MUST be one transaction. The old code checked the
    // status, then updated in separate calls — two admins processing the
    // same withdrawal at once could both pass the check, and a rejected
    // withdrawal could be refunded twice.
    const userStatsRef = db.collection("userStats").doc(userId)
    try {
      await db.runTransaction(async (tx) => {
        // Firestore transactions require ALL reads before ANY write.
        // The old code did tx.update(withdrawal) then tx.get(userStats)
        // on the reject path, which throws and surfaced as a 500
        // "Failed to process withdrawal" — reject never worked, while
        // approve (no second read) was unaffected.
        const fresh = await tx.get(withdrawalRef)
        const statsSnap = action === "rejected" ? await tx.get(userStatsRef) : null
        if (!fresh.exists) throw new Error("Withdrawal not found")
        const freshStatus = String(fresh.data()?.status || "pending")
        if (freshStatus !== "pending" && freshStatus !== "processing") {
          throw new Error(`Withdrawal already processed with status: ${freshStatus}`)
        }
        tx.update(withdrawalRef, updates)
        if (action === "rejected" && statsSnap) {
          if (statsSnap.exists) {
            tx.update(userStatsRef, {
              earning_wallet: FieldValue.increment(amount),
              updatedAt: FieldValue.serverTimestamp(),
            })
          } else {
            tx.set(userStatsRef, {
              userId,
              balance: 0,
              earning_wallet: amount,
              locked_wallet: 0,
              totalEarned: 0,
              createdAt: FieldValue.serverTimestamp(),
              updatedAt: FieldValue.serverTimestamp(),
            })
          }
        }
      })
    } catch (txError: any) {
      if (String(txError?.message || "").startsWith("Withdrawal already processed")) {
        return NextResponse.json({ error: txError.message }, { status: 409 })
      }
      if (txError?.message === "Withdrawal not found") {
        return NextResponse.json({ error: "Withdrawal not found" }, { status: 404 })
      }
      throw txError
    }

    // Everything below is best-effort: the withdrawal is already
    // processed and (on reject) refunded in the transaction above.
    // A failure here must not return 500, or the admin retries and
    // hits "already processed" thinking nothing happened.
    try {
    const relatedTransactions = await db
      .collection("transactions")
      .where("type", "==", "withdrawal")
      .where("details.withdrawalId", "==", withdrawalId)
      .get()

    if (!relatedTransactions.empty) {
      const batch = db.batch()
      relatedTransactions.docs.forEach((txDoc) => {
        batch.update(txDoc.ref, {
          status: action,
          updatedAt: FieldValue.serverTimestamp(),
          ...(transactionHash ? { "details.transactionHash": transactionHash } : {}),
          ...(adminNotes ? { "details.adminNotes": adminNotes } : {}),
        })
      })
      await batch.commit()
    }

    if (action === "completed") {
      await createUserNotification({
        db,
        userId,
        title: "Withdrawal Completed",
        message: `Your withdrawal of $${amount.toFixed(2)} has been approved and completed.`,
        type: "success",
        priority: "normal",
        metadata: {
          event: "withdrawal_completed",
          withdrawalId,
          amount,
          transactionHash,
        },
        dedupeKey: `withdrawal-completed:${withdrawalId}`,
      })

      // (i) Withdrawal-approved email (best-effort).
      if (withdrawalUserEmail) {
        await sendZamzamEmail({
          to: withdrawalUserEmail,
          email: withdrawalApprovedEmail({ name: displayNameOf(withdrawalUserData), amount, lang: langOf(withdrawalUserData) }),
          templateId: "withdrawal_approved",
        })
      }

    }

    if (action === "rejected") {
      // Refund already credited inside the transaction above — do not
      // credit again here (the old code did both the update AND this
      // second credit path).
      await db.collection("transactions").add({
        userId,
        type: "refund",
        amount,
        status: "completed",
        method: "system",
        details: {
          reason: adminNotes || "Withdrawal rejected - amount refunded",
          originalWithdrawalId: withdrawalId,
          refundedBy: decoded.uid,
        },
        date: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      })

      await createUserNotification({
        db,
        userId,
        title: "Withdrawal Rejected",
        message: `Your withdrawal of $${amount.toFixed(2)} was rejected. The amount has been refunded to your wallet.`,
        type: "error",
        priority: "high",
        metadata: {
          event: "withdrawal_rejected",
          withdrawalId,
          amount,
          reason: adminNotes || "Withdrawal rejected",
        },
        dedupeKey: `withdrawal-rejected:${withdrawalId}`,
      })

      // (j) Withdrawal-rejected email with the reason (best-effort).
      if (withdrawalUserEmail) {
        await sendZamzamEmail({
          to: withdrawalUserEmail,
          email: withdrawalRejectedEmail({ name: displayNameOf(withdrawalUserData), amount, reason: adminNotes || undefined }),
          templateId: "withdrawal_rejected",
        })
      }
    }

    } catch (postError: any) {
      console.error("[ADMIN_PROCESS_WITHDRAWAL] post-processing failed (withdrawal already processed):", postError?.message || postError)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("[ADMIN_PROCESS_WITHDRAWAL]", error?.message || error)
    // Admin-only route: show the real reason on screen instead of a
    // generic message the admin cannot act on.
    return NextResponse.json(
      { error: `Failed to process withdrawal: ${String(error?.message || "unknown error").slice(0, 300)}` },
      { status: 500 }
    )
  }
}
