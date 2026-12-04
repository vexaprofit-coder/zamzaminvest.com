/**
 * Zamzam Invest — client-side investment reads (pooled model).
 * Single investable product: ZAMZAM_POOLED_PLAN ("zamzam-pooled").
 * Allocation businesses (property / mobile-electronics / trading / perfumes)
 * are display-only; citizenship is a service, not an investment.
 */
import { collection, getDocs, query, where, orderBy, doc, getDoc } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import {
  ZAMZAM_POOLED_PLAN,
  ZAMZAM_POOLED_SEED,
  ZAMZAM_INVESTMENT_PRODUCTS,
  normalizeZamzamProduct,
  type ZamzamInvestmentProduct,
} from "@/lib/zamzam-investment-data"

export type InvestmentProduct = ZamzamInvestmentProduct

const getDb = () => {
  const db = getFirebaseFirestore()
  if (!db) {
    throw new Error("Firestore not initialized")
  }
  return db
}

/** The pooled plan as a product-shaped object (for product pickers/lists). */
export const getPooledPlanProduct = (): ZamzamInvestmentProduct => ({
  id: ZAMZAM_POOLED_PLAN.id,
  name: ZAMZAM_POOLED_PLAN.name,
  nameAr: ZAMZAM_POOLED_PLAN.nameAr,
  nameUr: ZAMZAM_POOLED_PLAN.nameUr,
  description:
    "One pooled investment in Zamzam Invest overall. The company allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes. Expected / target return 60% to 120% over 60 days depending on your tier, credited daily; capital locked 60 days and returned on day 60. Returns are not guaranteed.",
  category: "pooled",
  investmentModel: "pool",
  minAmount: ZAMZAM_POOLED_PLAN.minAmount,
  maxAmount: ZAMZAM_POOLED_PLAN.maxAmount,
  durationDays: ZAMZAM_POOLED_PLAN.durationDays,
  dailyProfitRate: ZAMZAM_POOLED_PLAN.dailyProfitRate,
  totalProfitRate: ZAMZAM_POOLED_PLAN.totalProfitRate,
  principalReturnDays: ZAMZAM_POOLED_PLAN.principalReturnDays,
  isActive: true,
  referenceUrl: "https://zamzaminvest.com",
  highlights: [],
})

export const getInvestmentProducts = async (): Promise<ZamzamInvestmentProduct[]> => {
  try {
    const db = getDb()
    const snapshot = await getDocs(query(collection(db, "investmentProducts"), orderBy("order", "asc")))
    if (snapshot.empty) {
      // Not seeded yet (see lib/investment-sync.ts) — return the pooled plan
      // plus the allocation display entries from the local source of truth.
      return [getPooledPlanProduct(), ...ZAMZAM_INVESTMENT_PRODUCTS]
    }
    const products = snapshot.docs
      .map((docSnap) => normalizeZamzamProduct({ id: docSnap.id, ...docSnap.data() }))
      .filter((p) => p.isActive)
    // The pooled plan must always be present, even if Firestore only holds
    // legacy docs.
    if (!products.some((p) => p.id === ZAMZAM_POOLED_PLAN.id)) {
      return [getPooledPlanProduct(), ...products]
    }
    return products
  } catch (error) {
    console.error("Error loading investment products:", error)
    return [getPooledPlanProduct(), ...ZAMZAM_INVESTMENT_PRODUCTS]
  }
}

export const getInvestmentProduct = async (productId: string): Promise<ZamzamInvestmentProduct | null> => {
  if (!productId) return null
  // Any id (including legacy oil/gold/crypto/stock/forex) resolves to the
  // pooled plan — there is only one investable product.
  if (productId === ZAMZAM_POOLED_PLAN.id) {
    try {
      const db = getDb()
      const productSnap = await getDoc(doc(db, "investmentProducts", productId))
      if (productSnap.exists()) {
        return normalizeZamzamProduct({ id: productSnap.id, ...productSnap.data() })
      }
    } catch (error) {
      console.error("Error loading investment product:", error)
    }
    return getPooledPlanProduct()
  }
  const known = ZAMZAM_INVESTMENT_PRODUCTS.find((p) => p.id === productId)
  if (known) return known
  return getPooledPlanProduct()
}

/** Firestore seed doc for `investmentProducts/zamzam-pooled` (single plan). */
export const getPooledPlanSeed = () => ({ ...ZAMZAM_POOLED_SEED })

export const getUserInvestments = async (userId: string) => {
  if (!userId) return []
  try {
    const db = getDb()
    const investmentsQuery = query(collection(db, "investments"), where("userId", "==", userId))
    const snapshot = await getDocs(investmentsQuery)
    const investments = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
    return investments.sort((a: any, b: any) => {
      const aTime = a.createdAt?.seconds || 0
      const bTime = b.createdAt?.seconds || 0
      return bTime - aTime
    })
  } catch (error) {
    console.error("Error loading investments:", error)
    return []
  }
}

export const getActiveInvestments = async (userId: string) => {
  if (!userId) return []
  try {
    const db = getDb()
    const investmentsQuery = query(
      collection(db, "investments"),
      where("userId", "==", userId),
      where("status", "==", "active"),
    )
    const snapshot = await getDocs(investmentsQuery)
    return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
  } catch (error) {
    console.error("Error loading active investments:", error)
    return []
  }
}
