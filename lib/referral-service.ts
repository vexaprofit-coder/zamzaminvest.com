import {
  collection,
  addDoc,
  getDocs,
  doc,
  getDoc,
  query,
  where,
  serverTimestamp,
  onSnapshot,
  writeBatch,
  increment,
} from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { getUserStats, updateUserStats, addDocument } from "@/lib/firestore-service"
import { sendNotificationToUser } from "@/lib/notification-service"
import { generateReferralLink } from "@/lib/url-utils"

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

export interface ReferralData {
  id: string
  referrerId: string
  referredUserId: string
  referredUserEmail: string
  referredUserName: string
  referralCode: string
  joinDate: any
  status: "pending" | "active" | "inactive"
  packageActivated?: string
  packageActivatedAt?: any
  bonusPaid?: boolean
  bonusAmount?: number
  level: number
  dailyIncome?: number
  packageType?: "free" | "paid"
  packageId?: string
  approvedDepositCount?: number
  approvedDepositTotal?: number
  firstDepositAmount?: number
  firstDepositAt?: any
  firstDepositId?: string
  latestDepositAmount?: number
  latestDepositAt?: any
  latestDepositId?: string
  depositQualified?: boolean
  qualifiedAmount?: number
  withdrawalQualified?: boolean
  firstWithdrawalAt?: any
  firstWithdrawalId?: string
  qualifiedBy?: "withdrawal" | "investment" | "deposit"
  createdAt?: any
  updatedAt?: any
}

export interface ReferralStats {
  totalReferrals: number
  activeReferrals: number // Only paid plan users
  pendingReferrals: number // Free plan users
  totalEarnings: number
  pendingBonuses: number
  level1Count: number
  level2Count: number
  level3Count: number
  dailyBonus: number
  monthlyBonus: number
  pendingSalary: number
  salaryEligible: boolean
  activePaidReferrals: number // Count of $50+ referrals for salary calculation
  activePaidReferralsThisMonth: number // Count of $50+ referrals added THIS MONTH
  remainingReferralsNeeded: number // How many more needed to qualify
}

const normalizeReferralStatus = (referral: ReferralData, investment?: Record<string, any>) => {
  const investmentAmount = Number(investment?.amount || 0)
  const approvedDepositTotal = Number(referral.approvedDepositTotal || 0)
  const docQualified =
    referral.depositQualified === true ||
    referral.withdrawalQualified === true ||
    referral.packageType === "paid" ||
    referral.status === "active" ||
    Number(referral.qualifiedAmount || 0) >= 50 ||
    approvedDepositTotal >= 50
  const investmentQualified = investmentAmount >= 50
  const depositQualified = approvedDepositTotal >= 50
  const isPaidReferral = docQualified || investmentQualified || depositQualified

  return {
    status: (isPaidReferral ? "active" : "pending") as ReferralData["status"],
    packageType: (isPaidReferral ? "paid" : "free") as NonNullable<ReferralData["packageType"]>,
    packageId: investment?.productId || referral.packageId || "none",
    packageActivated:
      investment?.productName ||
      investment?.productId ||
      referral.packageActivated ||
      (Number(referral.approvedDepositCount || 0) > 0 ? "Deposit Activity" : isPaidReferral ? "Paid Plan" : "No Deposit Yet"),
    packagePrice: investmentAmount || Number(referral.qualifiedAmount || approvedDepositTotal || 0),
    dailyIncome: Number(investment?.dailyProfit || referral.dailyIncome || 0),
    approvedDepositCount: Number(referral.approvedDepositCount || 0),
    approvedDepositTotal,
    firstDepositAmount: Number(referral.firstDepositAmount || 0),
    firstDepositAt: referral.firstDepositAt || null,
    firstDepositId: referral.firstDepositId || "",
    latestDepositAmount: Number(referral.latestDepositAmount || 0),
    latestDepositAt: referral.latestDepositAt || null,
    latestDepositId: referral.latestDepositId || "",
    depositQualified: referral.depositQualified || depositQualified,
    qualifiedAmount: Number(referral.qualifiedAmount || approvedDepositTotal || investmentAmount || 0),
    withdrawalQualified: referral.withdrawalQualified || false,
    qualifiedBy: referral.qualifiedBy || (depositQualified ? "deposit" : investmentQualified ? "investment" : undefined),
  }
}

// Fix the generateReferralCode function to ensure proper format
export const generateReferralCode = (userId: string, email: string): string => {
  // First try to use the first 8 characters of userId for consistency
  if (userId && userId.length >= 8) {
    return userId.substring(0, 8).toUpperCase()
  }

  // Fallback to email prefix + userId suffix if needed
  const emailPrefix = email.split("@")[0].substring(0, 4).toUpperCase()
  const userIdSuffix = userId.substring(0, 4).toUpperCase()
  return `${emailPrefix}${userIdSuffix}`
}

// FIXED: Create referral relationship - this should be called during registration
export const createReferral = async (
  referrerId: string,
  referredUserId: string,
  referredUserEmail: string,
  referredUserName: string,
  referralCode: string,
) => {
  try {
    const db = getDb()

    console.log("🔄 Creating referral relationship:", {
      referrerId,
      referredUserId,
      referredUserEmail,
      referralCode,
    })

    // Check if referral already exists
    const existingReferralQuery = query(collection(db, "referrals"), where("referredUserId", "==", referredUserId))
    const existingReferralSnapshot = await getDocs(existingReferralQuery)

    if (!existingReferralSnapshot.empty) {
      console.log("⚠️ Referral already exists for this user")
      return existingReferralSnapshot.docs[0].id
    }

    // Create referral record with proper initial status
    const referralData = {
      referrerId,
      referredUserId,
      referredUserEmail,
      referredUserName,
      referralCode,
      joinDate: serverTimestamp(),
      status: "pending", // Always start as pending for new users
      level: 1, // Direct referral is level 1
      bonusPaid: false,
      packageType: "free",
      packageId: "none",
      packageActivated: "No Investment",
      dailyIncome: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }

    const docRef = await addDoc(collection(db, "referrals"), referralData)

    console.log("✅ Referral created successfully:", docRef.id)

    // Update referrer's referral count in user stats
    try {
      const referrerStats = await getUserStats(referrerId)
      if (referrerStats) {
        await updateUserStats(referrerId, {
          referralCount: (referrerStats.referralCount || 0) + 1,
        })
      }
    } catch (statsError) {
      console.error("⚠️ Error updating referrer stats:", statsError)
      // Don't fail the referral creation if stats update fails
    }

    // Send notification to referrer
    try {
      await sendNotificationToUser(referrerId, {
        title: "New Referral Joined",
        message: `${referredUserName} joined using your referral link.`,
        type: "info",
        priority: "normal",
      })
    } catch (notificationError) {
      console.error("⚠️ Error sending notification:", notificationError)
      // Don't fail the referral creation if notification fails
    }

    return docRef.id
  } catch (error) {
    console.error("❌ Error creating referral:", error)
    throw error
  }
}

// DISABLED (TODO — referral bonus rates NOT confirmed by Gamca/Zamzam):
// processReferralBonus returns "not configured" and pays nothing. The old
// Zamzam Invest tier table ($5/$10/$25/$50/$100 by package price) below is kept
// as dead code behind the early return for reference only — do not re-enable
// it without confirmed Zamzam rates. Set REFERRAL_PAYOUTS_CONFIGURED in
// lib/server-referrals.ts only once rates are confirmed in writing.
export const processReferralBonus = async (userId: string, packagePrice: number, packageId: string) => {
  console.warn("[referral] processReferralBonus disabled — referral bonus rates not configured.")
  return { success: false, message: "Referral bonuses are not configured yet." }
  try {
    const db = getDb()

    console.log("🎯 Processing referral bonus for user:", userId, "Investment:", packageId, "Amount:", packagePrice)

    if (packagePrice < 50) {
      console.log("ℹ️ Demo Plan does not qualify for referral bonus (minimum $50 required)")
      return { success: false, message: "Demo Plan does not qualify for referral bonus" }
    }

    // Find referral record for this user
    const referralQuery = query(collection(db, "referrals"), where("referredUserId", "==", userId))
    const referralSnapshot = await getDocs(referralQuery)

    if (referralSnapshot.empty) {
      console.log("ℹ️ No referral found for user:", userId)
      return { success: false, message: "No referral found" }
    }

    const referralDoc = referralSnapshot.docs[0]
    const referralData = referralDoc.data() as ReferralData

    if (referralData.bonusPaid) {
      console.log("⚠️ Bonus already paid for this referral")
      return { success: false, message: "Bonus already paid" }
    }

    // Calculate bonus based on package price (only for $50+ packages)
    let bonusAmount = 0
    if (packagePrice >= 50 && packagePrice < 100) bonusAmount = 5
    else if (packagePrice >= 100 && packagePrice < 250) bonusAmount = 10
    else if (packagePrice >= 250 && packagePrice < 500) bonusAmount = 25
    else if (packagePrice >= 500 && packagePrice < 1000) bonusAmount = 50
    else if (packagePrice >= 1000) bonusAmount = 100

    if (bonusAmount > 0) {
      const batch = writeBatch(db)

      // Update referral record - CHANGE STATUS TO ACTIVE
      batch.update(referralDoc.ref, {
        status: "active", // ✅ This is key - change from pending to active
        packageType: "paid", // ✅ Mark as paid plan
        packageActivated: packageId,
        packageActivatedAt: serverTimestamp(),
        bonusPaid: true,
        bonusAmount,
        updatedAt: serverTimestamp(),
      })

      // Add bonus to referrer's balance
      const referrerStats = await getUserStats(referralData.referrerId)
      if (referrerStats) {
        const newBalance = (referrerStats.balance || 0) + bonusAmount
        const newTotalEarned = (referrerStats.totalEarned || 0) + bonusAmount

        batch.update(doc(db, "userStats", referralData.referrerId), {
          balance: newBalance,
          totalEarned: newTotalEarned,
          rewardWallet: increment(bonusAmount),
          earning_wallet: increment(bonusAmount),
        })
      }

      // Create transaction record for bonus
      const transactionRef = doc(collection(db, "transactions"))
      batch.set(transactionRef, {
        userId: referralData.referrerId,
        type: "referral_bonus",
        amount: bonusAmount,
        status: "completed",
        details: {
          referredUserId: userId,
          referredUserEmail: referralData.referredUserEmail,
          packagePrice,
          packageId,
          bonusType: "direct_referral",
        },
        method: "referral",
        date: serverTimestamp(),
        createdAt: serverTimestamp(),
      })

      await batch.commit()

      console.log(`✅ Referral bonus of $${bonusAmount} paid to referrer:`, referralData.referrerId)

      // Send notification to referrer
      try {
        await sendNotificationToUser(referralData.referrerId, {
          title: "Referral Bonus Earned",
          message: `You earned $${bonusAmount} bonus. ${referralData.referredUserName} started a ${packageId} investment.`,
          type: "success",
          priority: "high",
        })
      } catch (notificationError) {
        console.error("Error sending notification:", notificationError)
      }

      return { success: true, bonusAmount, message: "Referral bonus processed successfully" }
    } else {
      console.log("ℹ️ No bonus applicable for package price:", packagePrice)
      return { success: false, message: "No bonus applicable for this investment amount" }
    }
  } catch (error) {
    console.error("❌ Error processing referral bonus:", error)
    throw error
  }
}

// Get referral link for user
export const getUserReferralLink = (referralCode: string): string => {
  return generateReferralLink(referralCode)
}

export const getUserReferrals = (userId: string, callback: (referrals: ReferralData[]) => void) => {
  try {
    const db = getDb()
    const referralsQuery = query(collection(db, "referrals"), where("referrerId", "==", userId))

    const unsubscribe = onSnapshot(referralsQuery, async (snapshot) => {
      const referrals = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as ReferralData[]

      const userIds = referrals.map((r) => r.referredUserId)
      const investmentsQuery = query(collection(db, "investments"), where("status", "==", "active"))

      const investmentSnapshot = await getDocs(investmentsQuery)
      const investmentsByUserId = new Map()

      investmentSnapshot.docs.forEach((doc) => {
        const data = doc.data()
        if (!userIds.includes(data.userId)) return
        const current = investmentsByUserId.get(data.userId)
        if (!current || Number(data.amount || 0) > Number(current.amount || 0)) {
          investmentsByUserId.set(data.userId, data)
        }
      })

      const updatedReferrals = referrals.map((referral) => {
        const investment = investmentsByUserId.get(referral.referredUserId)
        const normalized = normalizeReferralStatus(referral, investment)

        return {
          ...referral,
          ...normalized,
          level: referral.level || 1,
          bonusPaid: referral.bonusPaid || false,
        } as ReferralData
      })

      updatedReferrals.sort((a, b) => {
        const aTime = a.joinDate?.seconds || 0
        const bTime = b.joinDate?.seconds || 0
        return bTime - aTime
      })

      callback(updatedReferrals)
    })

    return unsubscribe
  } catch (error) {
    console.error("Error getting user referrals:", error)
    return () => {}
  }
}

export const getReferralStats = async (userId: string): Promise<ReferralStats> => {
  try {
    const db = getDb()
    const referralsQuery = query(collection(db, "referrals"), where("referrerId", "==", userId))
    const referralsSnapshot = await getDocs(referralsQuery)

    const referrals = referralsSnapshot.docs.map((doc) => doc.data()) as ReferralData[]

    const now = new Date()
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)

    const userIds = referrals.map((r) => r.referredUserId)
    const investmentsQuery = query(collection(db, "investments"), where("status", "==", "active"))

    const investmentSnapshot = await getDocs(investmentsQuery)
    const investmentsByUserId = new Map()

    investmentSnapshot.docs.forEach((doc) => {
      const data = doc.data()
      if (!userIds.includes(data.userId)) return
      const current = investmentsByUserId.get(data.userId)
      if (!current || Number(data.amount || 0) > Number(current.amount || 0)) {
        investmentsByUserId.set(data.userId, data)
      }
    })

    const updatedReferrals = referrals.map((referral) => {
      const investment = investmentsByUserId.get(referral.referredUserId)
      const normalized = normalizeReferralStatus(referral, investment)

      return {
        ...referral,
        ...normalized,
        level: referral.level || 1,
        bonusPaid: referral.bonusPaid || false,
        packagePrice: normalized.packagePrice || 0,
      } as ReferralData & { packagePrice?: number }
    })

    const activeReferrals = updatedReferrals.filter((r) => r.status === "active" && r.packageType === "paid")
    const pendingReferrals = updatedReferrals.filter((r) => r.status === "pending" || r.packageType === "free")

    const activePaidReferrals = activeReferrals.filter((r) => (r.packagePrice || 0) >= 50).length

    const activePaidReferralsThisMonth = activeReferrals.filter((r) => {
      if ((r.packagePrice || 0) < 50) return false
      const referralDate = r.createdAt?.toDate?.() || r.joinDate?.toDate?.() || new Date(0)
      return referralDate >= currentMonthStart
    }).length

    const remainingReferralsNeeded = Math.max(0, 5 - activePaidReferralsThisMonth)

    const stats: ReferralStats = {
      totalReferrals: updatedReferrals.length,
      activeReferrals: activeReferrals.length,
      pendingReferrals: pendingReferrals.length,
      totalEarnings: activeReferrals.reduce((sum, r) => sum + (r.bonusAmount || 0), 0),
      pendingBonuses: pendingReferrals.length,
      level1Count: activeReferrals.filter((r) => r.level === 1).length,
      level2Count: activeReferrals.filter((r) => r.level === 2).length,
      level3Count: activeReferrals.filter((r) => r.level === 3).length,
      dailyBonus: 0,
      monthlyBonus: 0,
      pendingSalary: 0,
      salaryEligible: activePaidReferralsThisMonth >= 5,
      activePaidReferrals,
      activePaidReferralsThisMonth,
      remainingReferralsNeeded,
    }

    stats.dailyBonus = activeReferrals.reduce((sum, r) => {
      const dailyIncome = r.dailyIncome || 0
      // Locked rates (2026-12-01): % of the referred user's PROFIT, daily.
      if (r.level === 1) return sum + dailyIncome * 0.05
      if (r.level === 2) return sum + dailyIncome * 0.02
      if (r.level === 3) return sum + dailyIncome * 0.01
      return sum
    }, 0)
    stats.monthlyBonus = stats.dailyBonus * 30

    try {
      const { getUserPendingSalary } = await import("@/lib/referral-salary-service")
      const pendingSalary = await getUserPendingSalary(userId)
      if (pendingSalary) {
        stats.pendingSalary = pendingSalary.totalSalary
      }
    } catch (error) {
      // Silent fail
    }

    return stats
  } catch (error) {
    console.error("Error getting referral stats:", error)
    return {
      totalReferrals: 0,
      activeReferrals: 0,
      pendingReferrals: 0,
      totalEarnings: 0,
      pendingBonuses: 0,
      level1Count: 0,
      level2Count: 0,
      level3Count: 0,
      dailyBonus: 0,
      monthlyBonus: 0,
      pendingSalary: 0,
      salaryEligible: false,
      activePaidReferrals: 0,
      activePaidReferralsThisMonth: 0,
      remainingReferralsNeeded: 5,
    }
  }
}

// Get all referrals for admin
export interface ReferralBonusTotals {
  level1: number
  level2: number
  level3: number
  total: number
}

/** Real credited bonus totals per level, from referralBonuses (server-written by the daily cron). */
export const getReferralBonusTotals = async (userId: string): Promise<ReferralBonusTotals> => {
  try {
    const db = getDb()
    const snap = await getDocs(query(collection(db, "referralBonuses"), where("referrerId", "==", userId)))
    const totals: ReferralBonusTotals = { level1: 0, level2: 0, level3: 0, total: 0 }
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as any
      const amount = Number(data.bonusAmount || 0)
      if (data.level === 1) totals.level1 += amount
      else if (data.level === 2) totals.level2 += amount
      else if (data.level === 3) totals.level3 += amount
      totals.total += amount
    })
    return totals
  } catch (error) {
    console.error("Failed to load referral bonus totals:", error)
    return { level1: 0, level2: 0, level3: 0, total: 0 }
  }
}

export const getAllReferrals = (callback: (referrals: ReferralData[]) => void) => {
  try {
    const db = getDb()
    const referralsQuery = collection(db, "referrals")

    const unsubscribe = onSnapshot(referralsQuery, (snapshot) => {
      const referrals = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as ReferralData[]

      // ENHANCED: Handle old referrals with missing fields
      const processedReferrals = referrals.map((referral) => ({
        ...referral,
        status: referral.status || "pending",
        level: referral.level || 1,
        packageType: referral.packageType || "free",
        packageId: referral.packageId || "none",
        packageActivated: referral.packageActivated || "No Investment",
        dailyIncome: referral.dailyIncome || 0,
        bonusPaid: referral.bonusPaid || false,
      }))

      // Sort by join date (newest first)
      processedReferrals.sort((a, b) => {
        const aTime = a.joinDate?.seconds || 0
        const bTime = b.joinDate?.seconds || 0
        return bTime - aTime
      })

      callback(processedReferrals)
    })

    return unsubscribe
  } catch (error) {
    console.error("❌ Error getting all referrals:", error)
    return () => {}
  }
}

// Get referral by code
export const getReferralByCode = async (referralCode: string) => {
  try {
    const db = getDb()
    const normalizedCode = referralCode.trim().toUpperCase()
    const usersQuery = query(collection(db, "users"), where("referralCode", "==", normalizedCode))
    const usersSnapshot = await getDocs(usersQuery)

    if (usersSnapshot.empty) {
      return null
    }

    const referrerDoc = usersSnapshot.docs[0]
    return {
      id: referrerDoc.id,
      ...referrerDoc.data(),
    }
  } catch (error) {
    console.error("❌ Error getting referral by code:", error)
    return null
  }
}

// DISABLED (TODO — referral bonus rates NOT confirmed): manual bonus payout
// is blocked too. Admins must use the admin wallet-adjust flow (admin worker)
// for any manual credit until Zamzam referral rates are confirmed.
export const manuallyPayReferralBonus = async (referralId: string, bonusAmount: number) => {
  throw new Error("Referral bonuses are not configured yet — manual bonus payout is disabled.")
  try {
    const db = getDb()
    const referralDoc = await getDoc(doc(db, "referrals", referralId))

    if (!referralDoc.exists()) {
      throw new Error("Referral not found")
    }

    const referralData = referralDoc.data() as ReferralData

    if (referralData.bonusPaid) {
      throw new Error("Bonus already paid")
    }

    const batch = writeBatch(db)

    // Update referral record
    batch.update(referralDoc.ref, {
      bonusPaid: true,
      bonusAmount,
      status: "active",
      updatedAt: serverTimestamp(),
    })

    // Add bonus to referrer's balance
    const referrerStats = await getUserStats(referralData.referrerId)
    if (referrerStats) {
      batch.update(doc(db, "userStats", referralData.referrerId), {
        balance: increment(bonusAmount),
        totalEarned: increment(bonusAmount),
        rewardWallet: increment(bonusAmount),
        earning_wallet: increment(bonusAmount),
      })
    }

    // Create transaction record
    const transactionRef = doc(collection(db, "transactions"))
    batch.set(transactionRef, {
      userId: referralData.referrerId,
      type: "referral_bonus",
      amount: bonusAmount,
      status: "completed",
      details: {
        referredUserId: referralData.referredUserId,
        referredUserEmail: referralData.referredUserEmail,
        bonusType: "manual_admin_bonus",
        processedBy: "admin",
      },
      method: "admin",
      date: serverTimestamp(),
      createdAt: serverTimestamp(),
    })

    await batch.commit()

    console.log(`✅ Manual referral bonus of $${bonusAmount} paid`)
    return true
  } catch (error) {
    console.error("❌ Error paying manual referral bonus:", error)
    throw error
  }
}
