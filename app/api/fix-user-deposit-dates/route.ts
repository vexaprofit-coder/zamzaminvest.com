import { type NextRequest, NextResponse } from "next/server"
import { collection, query, where, getDocs, doc, updateDoc, serverTimestamp } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"

export async function POST(req: NextRequest) {
  try {
    // Get Firestore instance
    const db = getFirebaseFirestore()
    if (!db) {
      return NextResponse.json({ error: "Database not available" }, { status: 500 })
    }

    const { userId } = await req.json()

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // Get all deposits for this user
    const depositsQuery = query(collection(db, "deposits"), where("userId", "==", userId))
    const depositsSnapshot = await getDocs(depositsQuery)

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
        const depositRef = doc(db, "deposits", depositDoc.id)
        const updates: Record<string, any> = {}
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
          updates.date = deposit.submittedAt || serverTimestamp()
          needsUpdate = true
        }

        // Fix submittedAt if needed
        if (!hasValidSubmittedAt) {
          updates.submittedAt = deposit.date || serverTimestamp()
          needsUpdate = true
        }

        // If both are missing, set both to current timestamp
        if (!hasValidDate && !hasValidSubmittedAt) {
          const now = serverTimestamp()
          updates.date = now
          updates.submittedAt = now
          needsUpdate = true
        }

        if (needsUpdate) {
          await updateDoc(depositRef, updates)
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
