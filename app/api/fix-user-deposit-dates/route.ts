/**
 * POST /api/fix-user-deposit-dates — backfill missing deposit dates (SECURITY AUDIT 2026-12-04).
 *
 * Was unauthenticated AND used the client Firestore SDK with no auth, so
 * it could write any user's deposits and (under the tightened rules) fails
 * outright. Now: admin only (Bearer ID token + role "admin", same check as
 * the other admin routes) and Admin SDK throughout.
 *
 * NOTE (follow-up for the admin-pages owner):
 * components/admin/fix-deposit-dates-button.tsx calls this route without
 * an Authorization header, so it now 401s. Add the admin's ID token as
 * `Authorization: Bearer <token>` there to restore the button.
 */
import { type NextRequest, NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization")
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
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const { userId } = await req.json().catch(() => ({}))

    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // Get all deposits for this user
    const depositsSnapshot = await db.collection("deposits").where("userId", "==", userId).get()

    if (depositsSnapshot.empty) {
      return NextResponse.json({ message: "No deposits found for this user", fixed: 0 }, { status: 200 })
    }

    let fixed = 0
    let alreadyOk = 0
    let failed = 0

    // Process each deposit
    for (const depositDoc of depositsSnapshot.docs) {
      try {
        const deposit = depositDoc.data()
        const updates: Record<string, unknown> = {}
        let needsUpdate = false

        // Check if date is missing or invalid
        const hasValidDate =
          deposit.date &&
          (deposit.date.toDate || // Firestore timestamp
            deposit.date.seconds || // Firestore timestamp in seconds
            deposit.date instanceof Date || // JS Date object
            !isNaN(new Date(deposit.date).getTime())) // Valid date string/number

        // Check if submittedAt is missing
        const hasValidSubmittedAt =
          deposit.submittedAt &&
          (deposit.submittedAt.toDate ||
            deposit.submittedAt.seconds ||
            deposit.submittedAt instanceof Date ||
            !isNaN(new Date(deposit.submittedAt).getTime()))

        // Fix date if needed
        if (!hasValidDate) {
          updates.date = deposit.submittedAt || FieldValue.serverTimestamp()
          needsUpdate = true
        }

        // Fix submittedAt if needed
        if (!hasValidSubmittedAt) {
          updates.submittedAt = deposit.date || FieldValue.serverTimestamp()
          needsUpdate = true
        }

        // If both are missing, set both to current timestamp
        if (!hasValidDate && !hasValidSubmittedAt) {
          const now = FieldValue.serverTimestamp()
          updates.date = now
          updates.submittedAt = now
          needsUpdate = true
        }

        if (needsUpdate) {
          await depositDoc.ref.update(updates)
          fixed++
        } else {
          alreadyOk++
        }
      } catch (error) {
        console.error(`Error fixing deposit ${depositDoc.id}:`, error)
        failed++
      }
    }

    return NextResponse.json({
      message: "Deposit dates fixed",
      fixed,
      alreadyOk,
      failed,
      total: depositsSnapshot.size,
    })
  } catch (error: any) {
    console.error("[FIX_USER_DEPOSIT_DATES]", error?.message || error)
    return NextResponse.json({ error: "Failed to fix deposit dates" }, { status: 500 })
  }
}
