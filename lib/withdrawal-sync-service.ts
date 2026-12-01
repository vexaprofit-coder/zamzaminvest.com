import { collection, query, where, getDocs, updateDoc, writeBatch, addDoc, serverTimestamp } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { getUserStats } from "@/lib/firestore-service"

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

// Sync withdrawal statuses between withdrawals and transactions collections
export const syncWithdrawalStatuses = async (userId?: string) => {
  try {
    const db = getDb()

    // Get all withdrawals (or for specific user)
    let withdrawalsQuery = collection(db, "withdrawals")
    if (userId) {
      withdrawalsQuery = query(withdrawalsQuery, where("userId", "==", userId)) as any
    }

    const withdrawalsSnapshot = await getDocs(withdrawalsQuery)

    for (const withdrawalDoc of withdrawalsSnapshot.docs) {
      const withdrawal = withdrawalDoc.data()
      const withdrawalId = withdrawalDoc.id

      // Find corresponding transaction
      const transactionsQuery = query(
        collection(db, "transactions"),
        where("details.withdrawalId", "==", withdrawalId),
        where("type", "==", "withdrawal"),
      )
      const transactionsSnapshot = await getDocs(transactionsQuery)

      if (!transactionsSnapshot.empty) {
        const transactionDoc = transactionsSnapshot.docs[0]
        const transaction = transactionDoc.data()

        // If withdrawal status doesn't match transaction status, update transaction
        if (withdrawal.status !== transaction.status) {
          await updateDoc(transactionDoc.ref, {
            status: withdrawal.status,
            details: {
              ...transaction.details,
              transactionHash: withdrawal.transactionHash || "",
              completedAt: withdrawal.completedAt || null,
              processedAt: withdrawal.processedAt || null,
            },
          })
        }
      }
    }

    console.log("Withdrawal statuses synced successfully")
  } catch (error) {
    console.error("Error syncing withdrawal statuses:", error)
    throw error
  }
}

// Fix specific withdrawal status
export const fixWithdrawalStatus = async (withdrawalId: string) => {
  try {
    const db = getDb()

    // Get withdrawal data
    const withdrawalDoc = await getDocs(query(collection(db, "withdrawals"), where("__name__", "==", withdrawalId)))

    if (withdrawalDoc.empty) {
      throw new Error("Withdrawal not found")
    }

    const withdrawal = withdrawalDoc.docs[0].data()

    // Update corresponding transaction
    const transactionsQuery = query(
      collection(db, "transactions"),
      where("details.withdrawalId", "==", withdrawalId),
      where("type", "==", "withdrawal"),
    )
    const transactionsSnapshot = await getDocs(transactionsQuery)

    if (!transactionsSnapshot.empty) {
      const transactionDoc = transactionsSnapshot.docs[0]
      await updateDoc(transactionDoc.ref, {
        status: withdrawal.status,
        details: {
          ...transactionDoc.data().details,
          transactionHash: withdrawal.transactionHash || "",
          completedAt: withdrawal.completedAt || null,
          processedAt: withdrawal.processedAt || null,
        },
      })
    }

    return { success: true }
  } catch (error) {
    console.error("Error fixing withdrawal status:", error)
    throw error
  }
}

// Fix old withdrawals that are stuck in "processing" status
export const fixOldProcessingWithdrawals = async () => {
  try {
    const db = getDb()
    console.log("🔄 Starting to fix old processing withdrawals...")

    // Get all withdrawals with "processing" status
    const processingWithdrawalsQuery = query(collection(db, "withdrawals"), where("status", "==", "processing"))
    const processingSnapshot = await getDocs(processingWithdrawalsQuery)

    let fixedCount = 0
    const batch = writeBatch(db)

    for (const withdrawalDoc of processingSnapshot.docs) {
      const withdrawal = withdrawalDoc.data()
      const withdrawalId = withdrawalDoc.id

      // Check if withdrawal is older than 24 hours
      const createdAt = withdrawal.createdAt?.toDate ? withdrawal.createdAt.toDate() : new Date(withdrawal.createdAt)
      const now = new Date()
      const hoursDiff = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60)

      if (hoursDiff > 24) {
        // Mark as completed if it's been processing for more than 24 hours
        batch.update(withdrawalDoc.ref, {
          status: "completed",
          processedAt: serverTimestamp(),
          adminNotes: "Auto-completed: Processing timeout fixed by system",
          completedAt: serverTimestamp(),
        })

        // Update corresponding transaction
        const transactionsQuery = query(
          collection(db, "transactions"),
          where("details.withdrawalId", "==", withdrawalId),
          where("type", "==", "withdrawal"),
        )
        const transactionsSnapshot = await getDocs(transactionsQuery)

        if (!transactionsSnapshot.empty) {
          const transactionDoc = transactionsSnapshot.docs[0]
          batch.update(transactionDoc.ref, {
            status: "completed",
            details: {
              ...transactionDoc.data().details,
              completedAt: serverTimestamp(),
              autoFixed: true,
            },
          })
        }

        fixedCount++
      }
    }

    if (fixedCount > 0) {
      await batch.commit()
      console.log(`✅ Fixed ${fixedCount} old processing withdrawals`)
    } else {
      console.log("✅ No old processing withdrawals found to fix")
    }

    return { success: true, fixedCount }
  } catch (error) {
    console.error("❌ Error fixing old processing withdrawals:", error)
    throw error
  }
}

// Create missing transaction records for withdrawals
export const createMissingWithdrawalTransactions = async () => {
  try {
    const db = getDb()
    console.log("🔄 Creating missing withdrawal transaction records...")

    // Get all withdrawals
    const withdrawalsSnapshot = await getDocs(collection(db, "withdrawals"))
    let createdCount = 0

    for (const withdrawalDoc of withdrawalsSnapshot.docs) {
      const withdrawal = withdrawalDoc.data()
      const withdrawalId = withdrawalDoc.id

      // Check if transaction record exists
      const transactionsQuery = query(
        collection(db, "transactions"),
        where("details.withdrawalId", "==", withdrawalId),
        where("type", "==", "withdrawal"),
      )
      const transactionsSnapshot = await getDocs(transactionsQuery)

      if (transactionsSnapshot.empty) {
        // Create missing transaction record
        await addDoc(collection(db, "transactions"), {
          userId: withdrawal.userId,
          type: "withdrawal",
          amount: withdrawal.amount,
          status: withdrawal.status,
          method: withdrawal.method || "trc20",
          details: {
            withdrawalId: withdrawalId,
            networkFee: withdrawal.networkFee || 1.0,
            finalAmount: withdrawal.finalAmount || withdrawal.amount - 1.0,
            address: withdrawal.details?.address || "",
            transactionHash: withdrawal.transactionHash || "",
            type: "withdrawal_request",
            autoCreated: true,
          },
          date: withdrawal.createdAt || serverTimestamp(),
          createdAt: withdrawal.createdAt || serverTimestamp(),
        })

        createdCount++
      }
    }

    console.log(`✅ Created ${createdCount} missing withdrawal transaction records`)
    return { success: true, createdCount }
  } catch (error) {
    console.error("❌ Error creating missing withdrawal transactions:", error)
    throw error
  }
}

// Fix withdrawal amounts and fees
export const fixWithdrawalAmounts = async () => {
  try {
    const db = getDb()
    console.log("🔄 Fixing withdrawal amounts and fees...")

    const withdrawalsSnapshot = await getDocs(collection(db, "withdrawals"))
    let fixedCount = 0
    const batch = writeBatch(db)

    for (const withdrawalDoc of withdrawalsSnapshot.docs) {
      const withdrawal = withdrawalDoc.data()
      let needsUpdate = false
      const updates: any = {}

      // Fix missing networkFee
      if (!withdrawal.networkFee) {
        updates.networkFee = 1.0
        needsUpdate = true
      }

      // Fix missing finalAmount
      if (!withdrawal.finalAmount) {
        const networkFee = withdrawal.networkFee || 1.0
        updates.finalAmount = withdrawal.amount - networkFee
        needsUpdate = true
      }

      // Fix missing platformFee (should be 0)
      if (withdrawal.platformFee === undefined) {
        updates.platformFee = 0
        needsUpdate = true
      }

      // Fix method if missing
      if (!withdrawal.method) {
        updates.method = "trc20"
        needsUpdate = true
      }

      if (needsUpdate) {
        batch.update(withdrawalDoc.ref, updates)
        fixedCount++
      }
    }

    if (fixedCount > 0) {
      await batch.commit()
      console.log(`✅ Fixed ${fixedCount} withdrawal amounts and fees`)
    } else {
      console.log("✅ No withdrawal amounts needed fixing")
    }

    return { success: true, fixedCount }
  } catch (error) {
    console.error("❌ Error fixing withdrawal amounts:", error)
    throw error
  }
}

// Comprehensive withdrawal system fix
export const fixAllWithdrawalIssues = async () => {
  try {
    console.log("🚀 Starting comprehensive withdrawal system fix...")

    const results = {
      oldProcessingFixed: 0,
      missingTransactionsCreated: 0,
      amountsFixed: 0,
      statusesSynced: true,
    }

    // 1. Fix old processing withdrawals
    const processingResult = await fixOldProcessingWithdrawals()
    results.oldProcessingFixed = processingResult.fixedCount

    // 2. Create missing transaction records
    const transactionResult = await createMissingWithdrawalTransactions()
    results.missingTransactionsCreated = transactionResult.createdCount

    // 3. Fix withdrawal amounts and fees
    const amountResult = await fixWithdrawalAmounts()
    results.amountsFixed = amountResult.fixedCount

    // 4. Sync all withdrawal statuses
    await syncWithdrawalStatuses()

    console.log("✅ Comprehensive withdrawal fix completed:", results)
    return { success: true, results }
  } catch (error) {
    console.error("❌ Error in comprehensive withdrawal fix:", error)
    throw error
  }
}

// Fix user withdrawal history and stats
export const fixUserWithdrawalStats = async (userId: string) => {
  try {
    const db = getDb()
    console.log(`🔄 Fixing withdrawal stats for user: ${userId}`)

    // Get all user withdrawals
    const userWithdrawalsQuery = query(collection(db, "withdrawals"), where("userId", "==", userId))
    const withdrawalsSnapshot = await getDocs(userWithdrawalsQuery)

    let totalWithdrawn = 0
    let pendingAmount = 0

    withdrawalsSnapshot.docs.forEach((doc) => {
      const withdrawal = doc.data()
      if (withdrawal.status === "completed") {
        totalWithdrawn += withdrawal.amount
      } else if (withdrawal.status === "pending" || withdrawal.status === "processing") {
        pendingAmount += withdrawal.finalAmount || withdrawal.amount - 1.0
      }
    })

    // Update user stats if needed
    const userStats = await getUserStats(userId)
    if (userStats) {
      // You can add logic here to update user stats if needed
      console.log(`User ${userId} withdrawal stats:`, {
        totalWithdrawn,
        pendingAmount,
        currentBalance: userStats.balance,
      })
    }

    return {
      success: true,
      totalWithdrawn,
      pendingAmount,
      withdrawalCount: withdrawalsSnapshot.size,
    }
  } catch (error) {
    console.error("❌ Error fixing user withdrawal stats:", error)
    throw error
  }
}

// Validate withdrawal data integrity
export const validateWithdrawalIntegrity = async () => {
  try {
    const db = getDb()
    console.log("🔍 Validating withdrawal data integrity...")

    const issues = {
      missingTransactions: [] as string[],
      statusMismatches: [] as Array<{
        withdrawalId: string
        withdrawalStatus: unknown
        transactionStatus: unknown
      }>,
      amountIssues: [] as string[],
      missingData: [] as string[],
    }

    // Get all withdrawals
    const withdrawalsSnapshot = await getDocs(collection(db, "withdrawals"))

    for (const withdrawalDoc of withdrawalsSnapshot.docs) {
      const withdrawal = withdrawalDoc.data()
      const withdrawalId = withdrawalDoc.id

      // Check for missing transaction record
      const transactionsQuery = query(
        collection(db, "transactions"),
        where("details.withdrawalId", "==", withdrawalId),
        where("type", "==", "withdrawal"),
      )
      const transactionsSnapshot = await getDocs(transactionsQuery)

      if (transactionsSnapshot.empty) {
        issues.missingTransactions.push(withdrawalId)
      } else {
        // Check for status mismatches
        const transaction = transactionsSnapshot.docs[0].data()
        if (withdrawal.status !== transaction.status) {
          issues.statusMismatches.push({
            withdrawalId,
            withdrawalStatus: withdrawal.status,
            transactionStatus: transaction.status,
          })
        }
      }

      // Check for amount issues
      if (!withdrawal.finalAmount || !withdrawal.networkFee) {
        issues.amountIssues.push(withdrawalId)
      }

      // Check for missing essential data
      if (!withdrawal.method || !withdrawal.details?.address) {
        issues.missingData.push(withdrawalId)
      }
    }

    console.log("🔍 Withdrawal integrity check results:", issues)
    return { success: true, issues }
  } catch (error) {
    console.error("❌ Error validating withdrawal integrity:", error)
    throw error
  }
}
