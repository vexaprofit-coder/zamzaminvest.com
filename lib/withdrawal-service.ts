import { collection, query, where, getDocs, doc, limit } from "firebase/firestore"
import { getFirebaseFirestore, getFirebaseAuth } from "@/lib/firebase"
import { getUserStats } from "@/lib/firestore-service"

// Get Firestore instance safely
const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

export interface WithdrawalEligibilityResult {
  eligible: boolean
  message: string
  errorType?: string
  hasPaidPlan?: boolean
  minimumAmount?: number
  networkFee?: number
}

export interface WithdrawalRequest {
  userId: string
  amount: number
  finalAmount: number
  networkFee: number
  method: string
  address: string
  status: "pending" | "approved" | "rejected"
  createdAt: Date
}

export interface WithdrawalHistory {
  id: string
  userId: string
  amount: number
  finalAmount: number
  networkFee: number
  method: string
  address?: string
  details: Record<string, unknown>
  status: "pending" | "processing" | "completed" | "rejected" | "approved"
  createdAt: Date
  updatedAt?: Date
  processedAt?: Date
  notes?: string
  transactionHash?: string
}

// Check if user has purchased at least one paid plan
export const hasUserPurchasedPaidPlan = async (userId: string): Promise<boolean> => {
  try {
    if (!userId) return false

    const db = getDb()

    // Check investments for paid plans
    const investmentsQuery = query(collection(db, "investments"), where("userId", "==", userId))
    const investmentsSnapshot = await getDocs(investmentsQuery)

    const hasPaidInvestment = investmentsSnapshot.docs.some((doc) => {
      const data = doc.data()
      const amount = data.amount ?? 0
      return amount >= 50
    })

    if (hasPaidInvestment) {
      console.log(`✅ User ${userId} has paid investments`)
      return true
    }

    console.log(`❌ User ${userId} has no paid investment history`)
    return false
  } catch (error) {
    console.error("❌ Error checking paid plan status:", error)
    return false // Default to not allowing withdrawal if there's an error
  }
}

// Validate withdrawal eligibility
export const validateWithdrawalEligibility = async (
  userId: string,
  amount: number,
): Promise<WithdrawalEligibilityResult> => {
  try {
    if (!userId) {
      return {
        eligible: false,
        message: "Invalid user ID",
        errorType: "INVALID_USER",
      }
    }

    // Add timeout for database operations
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Database timeout")), 8000),
    )

    if (amount <= 0) {
      return {
        eligible: false,
        message: "Amount must be greater than 0.",
        errorType: "INVALID_AMOUNT",
      }
    }

    // Check network fee
    const networkFee = 1 // $1 TRC20 network fee

    // Check user balance with timeout
    let userStats = null
    try {
      const userStatsPromise = getUserStats(userId)
      userStats = await Promise.race([userStatsPromise, timeoutPromise])
    } catch (error) {
      console.error("Error getting user stats:", error)
      return {
        eligible: false,
        message: "Unable to verify balance. Please try again later.",
        errorType: "BALANCE_CHECK_ERROR",
      }
    }

    const earningWallet = Number((userStats as any)?.earning_wallet ?? 0)
    const mainWallet = Number((userStats as any)?.balance ?? 0)
    const availableBalance = earningWallet + mainWallet
    if (!userStats || availableBalance < amount) {
      return {
        eligible: false,
        message: "Insufficient available balance.",
        errorType: "INSUFFICIENT_FUNDS",
      }
    }

    // All checks passed
    return {
      eligible: true,
      message: "Withdrawal eligible",
      networkFee,
    }
  } catch (error) {
    console.error("❌ Error validating withdrawal eligibility:", error)
    return {
      eligible: false,
      message: "Error validating withdrawal eligibility. Please try again later.",
      errorType: "VALIDATION_ERROR",
    }
  }
}

// Create withdrawal request — SECURITY AUDIT 2026-12-04: the balance
// check + wallet debit now run SERVER-SIDE (POST /api/withdrawals/create,
// one Firestore transaction). The old version did both in the browser
// with a client batch: two concurrent requests could double-spend, and
// the debit wrote `userStats` from the client although the rules only
// allow admins to update it. This function keeps its signature (the
// withdrawals page calls it) and only forwards the request with the
// caller's ID token — the server derives the user from the token.
export const createWithdrawalRequest = async (
  userId: string,
  amount: number,
  method: string,
  details: { address: string },
): Promise<{ success: boolean; message: string; withdrawalId?: string }> => {
  try {
    const normalizedAddress = details.address.trim()
    if (normalizedAddress.length < 16) {
      return {
        success: false,
        message: "Enter a valid withdrawal address.",
      }
    }

    const auth = getFirebaseAuth()
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
    if (!token) {
      return { success: false, message: "Please log in again and try." }
    }

    const response = await fetch("/api/withdrawals/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ userId, amount, method, details: { address: normalizedAddress } }),
    })

    const result = await response.json().catch(() => ({}))
    if (!response.ok || !result?.success) {
      return {
        success: false,
        message: result?.error || "Failed to create withdrawal request",
      }
    }

    return {
      success: true,
      message: result.message || `Withdrawal request for $${amount.toFixed(2)} created successfully.`,
      withdrawalId: result.withdrawalId,
    }
  } catch (error: any) {
    console.error("❌ Error creating withdrawal request:", error)
    return {
      success: false,
      message: error.message || "Failed to create withdrawal request",
    }
  }
}

// Get user's withdrawal history
export const getUserWithdrawals = async (userId: string): Promise<WithdrawalHistory[]> => {
  try {
    if (!userId) return []

    const db = getDb()
    const withdrawalsQuery = query(collection(db, "withdrawals"), where("userId", "==", userId), limit(200))
    const withdrawalsSnapshot = await getDocs(withdrawalsQuery)

    const withdrawals = withdrawalsSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Record<string, unknown>),
      userId: String(doc.data().userId || userId),
      amount: Number(doc.data().amount || 0),
      finalAmount: Number(doc.data().finalAmount || 0),
      networkFee: Number(doc.data().networkFee || 0),
      method: String(doc.data().method || ""),
      status: String(doc.data().status || "pending") as WithdrawalHistory["status"],
      details:
        doc.data().details && typeof doc.data().details === "object"
          ? (doc.data().details as Record<string, unknown>)
          : {},
      createdAt: doc.data().createdAt?.toDate() || new Date(),
      updatedAt: doc.data().updatedAt?.toDate?.(),
      processedAt: doc.data().processedAt?.toDate?.(),
      notes: typeof doc.data().notes === "string" ? doc.data().notes : undefined,
      transactionHash: typeof doc.data().transactionHash === "string" ? doc.data().transactionHash : undefined,
    }))

    // Sort by creation date (newest first)
    return withdrawals.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  } catch (error) {
    console.error("❌ Error getting user withdrawals:", error)
    return []
  }
}
