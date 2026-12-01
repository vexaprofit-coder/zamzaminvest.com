import { collection, getDocs, updateDoc, writeBatch, doc, serverTimestamp } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

// Force refresh withdrawal statuses with proper data validation
export const forceRefreshWithdrawalStatuses = async () => {
  try {
    const db = getDb()
    console.log("🔄 Force refreshing withdrawal statuses...")

    // Get all withdrawals
    const withdrawalsSnapshot = await getDocs(collection(db, "withdrawals"))
    const batch = writeBatch(db)
    let updatedCount = 0

    for (const withdrawalDoc of withdrawalsSnapshot.docs) {
      const withdrawal = withdrawalDoc.data()
      const withdrawalId = withdrawalDoc.id

      // Determine correct status based on data
      let correctStatus = withdrawal.status
      const now = new Date()
      const createdAt = withdrawal.createdAt?.toDate ? withdrawal.createdAt.toDate() : new Date(withdrawal.createdAt)

      // Fix logic for determining correct status
      if (withdrawal.status === "processing") {
        // If processing for more than 1 hour, mark as completed
        const hoursDiff = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60)
        if (hoursDiff > 1) {
          correctStatus = "completed"
        }
      }

      // Ensure proper data structure
      const updates: any = {
        status: correctStatus,
        method: withdrawal.method || "trc20",
        networkFee: withdrawal.networkFee || 1.0,
        platformFee: withdrawal.platformFee || 0,
        finalAmount: withdrawal.finalAmount || withdrawal.amount - 1.0,
        updatedAt: serverTimestamp(),
      }

      // Add completion timestamp if completed
      if (correctStatus === "completed" && !withdrawal.completedAt) {
        updates.completedAt = serverTimestamp()
        updates.processedAt = serverTimestamp()
      }

      batch.update(withdrawalDoc.ref, updates)
      updatedCount++
    }

    if (updatedCount > 0) {
      await batch.commit()
      console.log(`✅ Force refreshed ${updatedCount} withdrawal statuses`)
    }

    return { success: true, updatedCount }
  } catch (error) {
    console.error("❌ Error force refreshing withdrawal statuses:", error)
    throw error
  }
}

// Fix specific withdrawal display issues
export const fixWithdrawalDisplayIssues = async () => {
  try {
    const db = getDb()
    console.log("🎨 Fixing withdrawal display issues...")

    // Get all withdrawals and ensure proper status values
    const withdrawalsSnapshot = await getDocs(collection(db, "withdrawals"))
    const batch = writeBatch(db)
    let fixedCount = 0

    for (const withdrawalDoc of withdrawalsSnapshot.docs) {
      const withdrawal = withdrawalDoc.data()
      let needsUpdate = false
      const updates: any = {}

      // Normalize status values
      const normalizedStatus = withdrawal.status?.toLowerCase()?.trim()

      if (!["pending", "processing", "completed", "rejected"].includes(normalizedStatus)) {
        updates.status = "pending" // Default to pending if invalid status
        needsUpdate = true
      } else if (withdrawal.status !== normalizedStatus) {
        updates.status = normalizedStatus
        needsUpdate = true
      }

      // Ensure all required fields exist
      if (!withdrawal.method) {
        updates.method = "trc20"
        needsUpdate = true
      }

      if (!withdrawal.networkFee) {
        updates.networkFee = 1.0
        needsUpdate = true
      }

      if (!withdrawal.finalAmount) {
        updates.finalAmount = withdrawal.amount - (withdrawal.networkFee || 1.0)
        needsUpdate = true
      }

      if (needsUpdate) {
        updates.updatedAt = serverTimestamp()
        batch.update(withdrawalDoc.ref, updates)
        fixedCount++
      }
    }

    if (fixedCount > 0) {
      await batch.commit()
      console.log(`✅ Fixed ${fixedCount} withdrawal display issues`)
    }

    return { success: true, fixedCount }
  } catch (error) {
    console.error("❌ Error fixing withdrawal display issues:", error)
    throw error
  }
}

// Complete withdrawal system refresh
export const completeWithdrawalSystemRefresh = async () => {
  try {
    console.log("🚀 Starting complete withdrawal system refresh...")

    const results = {
      statusesRefreshed: 0,
      displayIssuesFixed: 0,
      dataValidated: true,
    }

    // 1. Force refresh all statuses
    const refreshResult = await forceRefreshWithdrawalStatuses()
    results.statusesRefreshed = refreshResult.updatedCount

    // 2. Fix display issues
    const displayResult = await fixWithdrawalDisplayIssues()
    results.displayIssuesFixed = displayResult.fixedCount

    // 3. Wait a moment for data to propagate
    await new Promise((resolve) => setTimeout(resolve, 2000))

    console.log("✅ Complete withdrawal system refresh finished:", results)
    return { success: true, results }
  } catch (error) {
    console.error("❌ Error in complete withdrawal system refresh:", error)
    throw error
  }
}

// Validate and fix specific withdrawal by ID
export const fixSpecificWithdrawal = async (withdrawalId: string, targetStatus: string) => {
  try {
    const db = getDb()
    console.log(`🔧 Fixing specific withdrawal: ${withdrawalId} -> ${targetStatus}`)

    const withdrawalRef = doc(db, "withdrawals", withdrawalId)

    const updates: any = {
      status: targetStatus.toLowerCase(),
      updatedAt: serverTimestamp(),
    }

    if (targetStatus.toLowerCase() === "completed") {
      updates.completedAt = serverTimestamp()
      updates.processedAt = serverTimestamp()
      updates.processedBy = "admin_fix"
    }

    await updateDoc(withdrawalRef, updates)

    console.log(`✅ Fixed withdrawal ${withdrawalId} status to ${targetStatus}`)
    return { success: true }
  } catch (error) {
    console.error(`❌ Error fixing withdrawal ${withdrawalId}:`, error)
    throw error
  }
}
