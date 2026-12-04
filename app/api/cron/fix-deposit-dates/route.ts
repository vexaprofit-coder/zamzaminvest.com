/**
 * GET /api/cron/fix-deposit-dates — backfill missing deposit dates (SECURITY AUDIT 2026-12-04).
 *
 * Was using the client Firestore SDK with no auth (reads/writes would be
 * denied by the tightened rules) and a non-standard `x-cron-secret`
 * header. Now: Admin SDK + the standard `Authorization: Bearer
 * <CRON_SECRET>` check used by the other cron routes.
 */
import { NextResponse, type NextRequest } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { ensureValidDepositDates } from "@/lib/deposit-date-middleware"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  try {
    if (!process.env.CRON_SECRET) {
      return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 500 })
    }
    const authHeader = request.headers.get("authorization")
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { db } = ensureAdminInitialized()

    // Get all deposits
    const depositsSnapshot = await db.collection("deposits").get()

    if (depositsSnapshot.empty) {
      return NextResponse.json({ message: "No deposits found", fixed: 0 })
    }

    let fixed = 0
    let alreadyOk = 0
    let failed = 0

    // Process each deposit
    for (const depositDoc of depositsSnapshot.docs) {
      try {
        const deposit = depositDoc.data()

        // Check if dates need fixing
        const updatedData = ensureValidDepositDates(deposit)

        // If the data changed, update the document
        if (JSON.stringify(updatedData) !== JSON.stringify(deposit)) {
          await depositDoc.ref.update(updatedData)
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
    console.error("[CRON_FIX_DEPOSIT_DATES]", error?.message || error)
    return NextResponse.json({ error: "Failed to fix deposit dates" }, { status: 500 })
  }
}
