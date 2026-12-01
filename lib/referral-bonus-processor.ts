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
} from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { createUserNotification } from "@/lib/server-notifications"

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

export interface ReferralBonusResult {
  success: boolean
  bonusAmount: number
  referrerId?: string
  error?: string
}

// DISABLED (2026-12-01 build-check): referral bonus rates are NOT confirmed
// by Gamca/Zamzam, so this function pays NOTHING and must stay disabled.
// The old tier table ($5/$10/$25/$50/$100 by package price) has been REMOVED,
// not kept — do not re-enable it. Re-enable only with confirmed Zamzam rates
// in writing, via lib/server-referrals.ts REFERRAL_PAYOUTS_CONFIGURED.
// No caller exists today; the stub stays so any future import fails closed.
export const processReferralBonusOnActivation = async (
  _userId: string,
  _packagePrice: number,
  _packageId: string,
  _packageName: string,
): Promise<ReferralBonusResult> => {
  console.warn("[referral] processReferralBonusOnActivation DISABLED — referral bonus rates not confirmed by Gamca/Zamzam.")
  return { success: false, bonusAmount: 0, error: "Referral bonuses are not configured yet." }
}

// Get referral bonus history for admin
export const getReferralBonusHistory = async () => {
  try {
    const db = getDb()
    const bonusesSnapshot = await getDocs(collection(db, "referralBonuses"))

    const bonuses = bonusesSnapshot.docs.map((doc): Record<string, any> => ({
      id: doc.id,
      ...doc.data(),
    }))

    // Sort by creation date (newest first)
    bonuses.sort((a, b) => {
      const aTime = a.createdAt?.seconds || 0
      const bTime = b.createdAt?.seconds || 0
      return bTime - aTime
    })

    return bonuses
  } catch (error) {
    console.error("Error getting referral bonus history:", error)
    return []
  }
}

// Manual bonus payment for admin ONLY (explicit admin action in the admin panel).
// Do not call it from any automatic flow while rates are unconfirmed.
export const payManualReferralBonus = async (
  referrerId: string,
  referredUserId: string,
  bonusAmount: number,
  reason = "Manual admin bonus",
) => {
  try {
    const db = getDb()
    const batch = writeBatch(db)

    // Update referrer's stats
    const referrerStatsRef = doc(db, "userStats", referrerId)
    batch.update(referrerStatsRef, {
      balance: increment(bonusAmount),
      totalEarned: increment(bonusAmount),
      earning_wallet: increment(bonusAmount),
      referralEarnings: increment(bonusAmount),
      updatedAt: serverTimestamp(),
    })

    // Create bonus record
    const bonusRef = doc(collection(db, "referralBonuses"))
    batch.set(bonusRef, {
      referrerId,
      referredUserId,
      bonusAmount,
      reason,
      status: "completed",
      type: "manual_admin",
      createdAt: serverTimestamp(),
      processedAt: serverTimestamp(),
    })

    // Create transaction
    const transactionRef = doc(collection(db, "transactions"))
    batch.set(transactionRef, {
      userId: referrerId,
      type: "referral_bonus",
      amount: bonusAmount,
      status: "completed",
      details: {
        referredUserId,
        reason,
        bonusType: "manual_admin",
      },
      method: "admin",
      date: serverTimestamp(),
      createdAt: serverTimestamp(),
    })

    await batch.commit()

    console.log(`✅ Manual referral bonus of $${bonusAmount} paid to ${referrerId}`)
    return true
  } catch (error) {
    console.error("Error paying manual referral bonus:", error)
    throw error
  }
}
