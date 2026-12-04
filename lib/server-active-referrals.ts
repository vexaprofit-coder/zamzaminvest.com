/**
 * Server-side "active referral" helper (2026-12-04, item I). Admin SDK only.
 *
 * "Active referral" (per the gift-ladder spec) = a referred user with an
 * activated investment (an investment with status active/completed).
 * Computed from live data — NOT from the referral doc's status field.
 *
 * NOTE: lib/server-referrals.ts already exists with its own, broader
 * "active" definition (approved deposits >= $50 also qualify there). This
 * helper is intentionally separate and named differently so the gift
 * ladder follows the spec exactly: investment, not deposit.
 */
export interface ActiveReferral {
  referredUserId: string
  referredUserEmail: string
}

const chunk = <T,>(items: T[], size: number): T[][] => {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

export const getActiveReferrals = async (
  db: FirebaseFirestore.Firestore,
  referrerId: string,
): Promise<{ total: number; active: number; activeReferrals: ActiveReferral[] }> => {
  const refsSnap = await db.collection("referrals").where("referrerId", "==", referrerId).get()
  const referred = refsSnap.docs
    .map((docSnap) => {
      const data = docSnap.data() || {}
      return {
        referredUserId: String(data.referredUserId || ""),
        referredUserEmail: String(data.referredUserEmail || ""),
      }
    })
    .filter((r) => r.referredUserId)

  const activeIds = new Set<string>()
  for (const group of chunk(referred.map((r) => r.referredUserId), 30)) {
    const invSnap = await db
      .collection("investments")
      .where("userId", "in", group)
      .where("status", "in", ["active", "completed"])
      .select("userId")
      .get()
    invSnap.docs.forEach((docSnap) => activeIds.add(String((docSnap.data() || {}).userId || "")))
  }

  const activeReferrals = referred.filter((r) => activeIds.has(r.referredUserId))
  return { total: referred.length, active: activeReferrals.length, activeReferrals }
}
