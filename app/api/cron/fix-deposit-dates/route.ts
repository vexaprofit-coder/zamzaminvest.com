import { NextResponse } from "next/server"
import { headers } from "next/headers"
import { collection, getDocs, doc, updateDoc } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { ensureValidDepositDates } from "@/lib/deposit-date-middleware"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    // Verify this is a legitimate cron job request
    const headersList = await headers()
    const cronSecret = headersList.get("x-cron-secret")

    if (cronSecret !== process.env.CRON_SECRET) {
      return new NextResponse("Unauthorized", { status: 401 })
    }

    const db = getFirebaseFirestore()
    if (!db) {
      return NextResponse.json({ error: "Firebase not initialized" }, { status: 500 })
    }

    // Get all deposits
    const depositsSnapshot = await getDocs(collection(db, "deposits"))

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
        const depositRef = doc(db, "deposits", depositDoc.id)

        // Check if dates need fixing
        const updatedData = ensureValidDepositDates(deposit)

        // If the data changed, update the document
        if (JSON.stringify(updatedData) !== JSON.stringify(deposit)) {
          await updateDoc(depositRef, updatedData)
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
  } catch (error) {
    console.error("Error fixing deposit dates:", error)
    return NextResponse.json({ error: "Failed to fix deposit dates" }, { status: 500 })
  }
}
