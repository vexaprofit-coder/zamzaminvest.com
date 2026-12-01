/**
 * Zamzam Invest — seed the `investmentProducts` collection.
 * Seeds ONE pooled plan only ("zamzam-pooled"). Never seed per-project
 * products and never re-seed the old Zamzam Invest markets
 * (oil / gold / crypto / stock / forex).
 */
import { doc, serverTimestamp, writeBatch } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { ZAMZAM_POOLED_SEED } from "@/lib/zamzam-investment-data"

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

export const syncInvestmentProducts = async () => {
  const db = getDb()
  const batch = writeBatch(db)

  const productRef = doc(db, "investmentProducts", ZAMZAM_POOLED_SEED.id)
  batch.set(productRef, {
    ...ZAMZAM_POOLED_SEED,
    allocationBusinesses: [...ZAMZAM_POOLED_SEED.allocationBusinesses],
    updatedAt: serverTimestamp(),
    syncedAt: serverTimestamp(),
  })

  await batch.commit()
  return { success: true, seeded: [ZAMZAM_POOLED_SEED.id] }
}
