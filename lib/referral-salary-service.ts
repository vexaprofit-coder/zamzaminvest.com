import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  serverTimestamp,
  increment,
  addDoc,
} from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { sendNotificationToUser } from "@/lib/notification-service"

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

export interface MonthlySalaryData {
  id?: string
  userId: string
  userEmail: string
  userName: string
  packageId: string
  packageName: string
  packagePrice: number
  activePaidReferrals: number
  countedReferralIds: string[]
  baseSalary: number
  bonusMultiplier: number // 1x for 5-9 referrals, 2x for 10+ referrals
  totalSalary: number
  status: "pending" | "paid" | "cancelled"
  eligibilityDate: Date // When they qualified (30 days before payment)
  paymentDueDate: Date // When salary should be paid
  paidAt?: Date
  createdAt: Date
  updatedAt: Date
}

// DISABLED (TODO — salary rates NOT confirmed by Gamca/Zamzam): monthly
// referral salaries pay nothing. The old Zamzam Invest tiers ($30/$80/$100/
// $150/$200 by package, 2x for 10+ referrals) were unconfirmed values from the previous platform
// and have been REMOVED, not kept. Re-enable only with confirmed Zamzam
// rates: replace this early return with the confirmed tier table.
// Calculate monthly salary based on package and active referrals
export const calculateMonthlySalary = (
  packagePrice: number,
  activePaidReferrals: number,
): {
  baseSalary: number
  bonusMultiplier: number
  totalSalary: number
  eligible: boolean
} => {
  // Rates not confirmed — nobody is eligible. (packagePrice and
  // activePaidReferrals are intentionally unused until rates are confirmed.)
  void packagePrice
  void activePaidReferrals
  return { baseSalary: 0, bonusMultiplier: 0, totalSalary: 0, eligible: false }
}

// Check and create pending salary for eligible users
export const checkAndCreatePendingSalary = async (
  userId: string,
): Promise<{
  success: boolean
  message: string
  salaryData?: MonthlySalaryData
}> => {
  // DISABLED — salary rates not configured (see calculateMonthlySalary).
  return { success: false, message: "Referral salaries are not configured yet." }
  try {
    const db = getDb()

    console.log(`[v0] Checking salary eligibility for user: ${userId}`)

    // Get user's current active investment
    const activeInvestmentQuery = query(
      collection(db, "investments"),
      where("userId", "==", userId),
      where("status", "==", "active"),
    )
    const investmentSnapshot = await getDocs(activeInvestmentQuery)

    if (investmentSnapshot.empty) {
      return { success: false, message: "No active investment found" }
    }

    const userInvestment = investmentSnapshot.docs[0].data()
    const packagePrice = userInvestment.amount
    const packageId = userInvestment.productId || userInvestment.packageId || "unknown-package"
    const packageName = userInvestment.productName || userInvestment.packageName || "Active Investment"

    const paidSalariesQuery = query(
      collection(db, "monthlySalaries"),
      where("userId", "==", userId),
      where("status", "==", "paid"),
    )
    const paidSalariesSnapshot = await getDocs(paidSalariesQuery)

    const alreadyCountedReferralIds = new Set<string>()
    paidSalariesSnapshot.docs.forEach((doc) => {
      const data = doc.data()
      if (data.countedReferralIds) {
        data.countedReferralIds.forEach((id: string) => alreadyCountedReferralIds.add(id))
      }
    })

    console.log(`[v0] Already counted ${alreadyCountedReferralIds.size} referrals for previous salaries`)

    // Count active paid referrals ($50+ investments only)
    const referralsQuery = query(
      collection(db, "referrals"),
      where("referrerId", "==", userId),
      where("status", "==", "active"),
      where("packageType", "==", "paid"),
    )
    const referralsSnapshot = await getDocs(referralsQuery)

    const newPaidReferrals = referralsSnapshot.docs.filter((doc) => {
      const data = doc.data()
      const isNewReferral = !alreadyCountedReferralIds.has(doc.id)
      return data.packageType === "paid" && isNewReferral
    })

    const newPaidReferralIds = newPaidReferrals.map((doc) => doc.id)
    const activePaidReferrals = newPaidReferrals.length

    console.log(`[v0] User has ${activePaidReferrals} NEW active paid referrals (not counted before)`)

    // Calculate salary
    const salaryCalc = calculateMonthlySalary(packagePrice, activePaidReferrals)

    if (!salaryCalc.eligible) {
      return {
        success: false,
        message: `Need at least 5 NEW paid referrals ($50+) this month. Current new referrals: ${activePaidReferrals}`,
      }
    }

    const existingSalaryQuery = query(
      collection(db, "monthlySalaries"),
      where("userId", "==", userId),
      where("status", "==", "pending"),
    )
    const existingSalarySnapshot = await getDocs(existingSalaryQuery)

    if (!existingSalarySnapshot.empty) {
      return { success: false, message: "Pending salary already exists for this month" }
    }

    // Get user data
    const userDoc = await getDoc(doc(db, "users", userId))
    const userData = userDoc.data()

    // Create pending salary record
    const now = new Date()
    const paymentDueDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) // 30 days from now

    const salaryData: MonthlySalaryData = {
      userId,
      userEmail: userData?.email || "",
      userName: `${userData?.firstName || ""} ${userData?.lastName || ""}`.trim() || "Unknown",
      packageId,
      packageName,
      packagePrice,
      activePaidReferrals,
      countedReferralIds: newPaidReferralIds,
      baseSalary: salaryCalc.baseSalary,
      bonusMultiplier: salaryCalc.bonusMultiplier,
      totalSalary: salaryCalc.totalSalary,
      status: "pending",
      eligibilityDate: now,
      paymentDueDate,
      createdAt: now,
      updatedAt: now,
    }

    const salaryRef = await addDoc(collection(db, "monthlySalaries"), salaryData)
    salaryData.id = salaryRef.id

    console.log(`[v0] Created pending salary: $${salaryCalc.totalSalary} for ${activePaidReferrals} NEW referrals`)

    // Send notification
    await sendNotificationToUser(userId, {
      title: "Monthly Salary Qualified",
      message: `You've qualified for $${salaryCalc.totalSalary} monthly salary with ${activePaidReferrals} new referrals. Payment in 30 days.`,
      type: "success",
      priority: "high",
    })

    return { success: true, message: "Pending salary created", salaryData }
  } catch (error) {
    console.error("[v0] Error checking salary eligibility:", error)
    return { success: false, message: error instanceof Error ? error.message : "Unknown error" }
  }
}

// Process due salary payments (called by cron job)
export const processDueSalaryPayments = async (): Promise<{
  success: boolean
  processedCount: number
  totalPaid: number
}> => {
  // DISABLED — salary rates not configured (see calculateMonthlySalary).
  // The cron route /api/cron/process-salaries also returns 503. No salary
  // is ever paid while this early return stands.
  console.warn("[referral-salary] processDueSalaryPayments disabled — salaries not configured.")
  return { success: false, processedCount: 0, totalPaid: 0 }
  try {
    const db = getDb()
    const now = new Date()

    console.log("[v0] Processing due salary payments...")

    // Find all pending salaries that are due
    const dueSalariesQuery = query(
      collection(db, "monthlySalaries"),
      where("status", "==", "pending"),
      where("paymentDueDate", "<=", now),
    )
    const dueSalariesSnapshot = await getDocs(dueSalariesQuery)

    if (dueSalariesSnapshot.empty) {
      console.log("[v0] No due salaries to process")
      return { success: true, processedCount: 0, totalPaid: 0 }
    }

    let processedCount = 0
    let totalPaid = 0

    for (const salaryDoc of dueSalariesSnapshot.docs) {
      const salaryData = salaryDoc.data() as MonthlySalaryData

      try {
        const batch = writeBatch(db)

        // Update salary status
        batch.update(salaryDoc.ref, {
          status: "paid",
          paidAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })

        // Add salary to user's main wallet and earning wallet
        const userStatsRef = doc(db, "userStats", salaryData.userId)
        batch.update(userStatsRef, {
          balance: increment(salaryData.totalSalary),
          earning_wallet: increment(salaryData.totalSalary),
          totalEarned: increment(salaryData.totalSalary),
          monthlySalaryEarnings: increment(salaryData.totalSalary),
          updatedAt: serverTimestamp(),
        })

        // Create transaction record
        const transactionRef = doc(collection(db, "transactions"))
        batch.set(transactionRef, {
          userId: salaryData.userId,
          type: "monthly_salary",
          amount: salaryData.totalSalary,
          status: "completed",
          details: {
            packageName: salaryData.packageName,
            activePaidReferrals: salaryData.activePaidReferrals,
            baseSalary: salaryData.baseSalary,
            bonusMultiplier: salaryData.bonusMultiplier,
            eligibilityDate: salaryData.eligibilityDate,
            countedReferralIds: salaryData.countedReferralIds || [],
          },
          method: "salary",
          date: serverTimestamp(),
          createdAt: serverTimestamp(),
        })

        await batch.commit()

        processedCount++
        totalPaid += salaryData.totalSalary

        console.log(`[v0] Paid salary: $${salaryData.totalSalary} to user ${salaryData.userId}`)

        // Get all referral IDs that have been counted (including the one just paid)
        const allPaidSalariesQuery = query(
          collection(db, "monthlySalaries"),
          where("userId", "==", salaryData.userId),
          where("status", "==", "paid"),
        )
        const allPaidSalariesSnapshot = await getDocs(allPaidSalariesQuery)

        const allCountedReferralIds = new Set<string>()
        allPaidSalariesSnapshot.docs.forEach((doc) => {
          const data = doc.data()
          if (data.countedReferralIds) {
            data.countedReferralIds.forEach((id: string) => allCountedReferralIds.add(id))
          }
        })

        // Check if user still has active investment
        const activeInvestmentQuery = query(
          collection(db, "investments"),
          where("userId", "==", salaryData.userId),
          where("status", "==", "active"),
        )
        const investmentSnapshot = await getDocs(activeInvestmentQuery)

        if (!investmentSnapshot.empty) {
          const userInvestment = investmentSnapshot.docs[0].data()
          const packagePrice = userInvestment.amount
          const packageId = userInvestment.productId || userInvestment.packageId || "unknown-package"
          const packageName = userInvestment.productName || userInvestment.packageName || "Active Investment"

          // Count NEW active paid referrals (not already counted)
          const referralsQuery = query(
            collection(db, "referrals"),
            where("referrerId", "==", salaryData.userId),
            where("status", "==", "active"),
            where("packageType", "==", "paid"),
          )
          const referralsSnapshot = await getDocs(referralsQuery)

          const newReferrals = referralsSnapshot.docs.filter((doc) => {
            const data = doc.data()
            const isNewReferral = !allCountedReferralIds.has(doc.id)
            return data.packageType === "paid" && isNewReferral
          })

          const newReferralIds = newReferrals.map((doc) => doc.id)
          const newActivePaidReferrals = newReferrals.length

          console.log(
            `[v0] User ${salaryData.userId} has ${newActivePaidReferrals} NEW referrals for next month (${allCountedReferralIds.size} already counted)`,
          )

          // If has 5+ NEW referrals, create next month's pending salary
          const salaryCalc = calculateMonthlySalary(packagePrice, newActivePaidReferrals)

          if (salaryCalc.eligible) {
            const nextPaymentDueDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

            const nextSalaryData: MonthlySalaryData = {
              userId: salaryData.userId,
              userEmail: salaryData.userEmail,
              userName: salaryData.userName,
              packageId,
              packageName,
              packagePrice,
              activePaidReferrals: newActivePaidReferrals,
              countedReferralIds: newReferralIds,
              baseSalary: salaryCalc.baseSalary,
              bonusMultiplier: salaryCalc.bonusMultiplier,
              totalSalary: salaryCalc.totalSalary,
              status: "pending",
              eligibilityDate: now,
              paymentDueDate: nextPaymentDueDate,
              createdAt: now,
              updatedAt: now,
            }

            await addDoc(collection(db, "monthlySalaries"), nextSalaryData)

            console.log(
              `[v0] Created next month's salary: $${salaryCalc.totalSalary} for ${newActivePaidReferrals} NEW referrals`,
            )

            await sendNotificationToUser(salaryData.userId, {
              title: "Next Month Salary Scheduled",
              message: `Your next monthly salary of $${salaryCalc.totalSalary} is scheduled with ${newActivePaidReferrals} new referrals.`,
              type: "info",
              priority: "normal",
            })
          } else {
            console.log(
              `[v0] User ${salaryData.userId} needs ${5 - newActivePaidReferrals} more NEW referrals for next month's salary`,
            )

            await sendNotificationToUser(salaryData.userId, {
              title: "More Referrals Needed",
              message: `You need ${5 - newActivePaidReferrals} more new paid referrals to qualify for next month's salary.`,
              type: "warning",
              priority: "normal",
            })
          }
        }

        await sendNotificationToUser(salaryData.userId, {
          title: "Monthly Salary Paid",
          message: `Your monthly salary of $${salaryData.totalSalary} has been added to your wallet.`,
          type: "success",
          priority: "high",
        })
      } catch (error) {
        console.error(`[v0] Error processing salary for user ${salaryData.userId}:`, error)
      }
    }

    console.log(`[v0] Processed ${processedCount} salary payments, total: $${totalPaid}`)

    return { success: true, processedCount, totalPaid }
  } catch (error) {
    console.error("[v0] Error processing salary payments:", error)
    return { success: false, processedCount: 0, totalPaid: 0 }
  }
}

// Get user's pending salary
export const getUserPendingSalary = async (userId: string): Promise<MonthlySalaryData | null> => {
  try {
    const db = getDb()

    const pendingSalaryQuery = query(
      collection(db, "monthlySalaries"),
      where("userId", "==", userId),
      where("status", "==", "pending"),
    )
    const pendingSalarySnapshot = await getDocs(pendingSalaryQuery)

    if (pendingSalarySnapshot.empty) {
      return null
    }

    const doc = pendingSalarySnapshot.docs[0]
    const data = doc.data()

    return {
      id: doc.id,
      ...data,
      eligibilityDate: data.eligibilityDate?.toDate() || new Date(),
      paymentDueDate: data.paymentDueDate?.toDate() || new Date(),
      paidAt: data.paidAt?.toDate(),
      createdAt: data.createdAt?.toDate() || new Date(),
      updatedAt: data.updatedAt?.toDate() || new Date(),
    } as MonthlySalaryData
  } catch (error) {
    console.error("[v0] Error getting pending salary:", error)
    return null
  }
}

// Get user's salary history
export const getUserSalaryHistory = async (userId: string): Promise<MonthlySalaryData[]> => {
  try {
    const db = getDb()

    const salaryHistoryQuery = query(collection(db, "monthlySalaries"), where("userId", "==", userId))
    const salaryHistorySnapshot = await getDocs(salaryHistoryQuery)

    const salaries: MonthlySalaryData[] = []

    for (const doc of salaryHistorySnapshot.docs) {
      const data = doc.data()
      salaries.push({
        id: doc.id,
        ...data,
        eligibilityDate: data.eligibilityDate?.toDate() || new Date(),
        paymentDueDate: data.paymentDueDate?.toDate() || new Date(),
        paidAt: data.paidAt?.toDate(),
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
      } as MonthlySalaryData)
    }

    return salaries.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  } catch (error) {
    console.error("[v0] Error getting salary history:", error)
    return []
  }
}
