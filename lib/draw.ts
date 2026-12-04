/**
 * Zamzam Invest — iPhone lucky draw entry computation (2026-12-04, item I).
 * Server-side only (Admin SDK). Used by GET /api/draw/status and
 * GET /api/user/performance.
 *
 * Entry rule: the FIRST 10 Level 3 customers are entered. Level 3 =
 * total invested (active + completed investments) >= $10,000. A user's
 * "reached Level 3" date is the createdAt of the investment that first
 * pushed their cumulative total to $10,000+ (investments sorted by
 * createdAt). Users are ordered by that date; the first 10 are entered.
 * Count = number of Level 3 users (may exceed 10; the display caps at
 * "N/10").
 */
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export interface DrawEntry {
  userId: string
  email: string
  reachedLevel3At: number
}

export interface DrawStatus {
  level3Count: number
  maxEntries: number
  entered: DrawEntry[]
}

const toMillis = (value: any): number => {
  if (!value) return 0
  if (typeof value?.toMillis === "function") return value.toMillis()
  if (value?.seconds) return value.seconds * 1000
  const parsed = new Date(value).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

export const getDrawStatus = async (): Promise<DrawStatus> => {
  const { db } = ensureAdminInitialized()
  const snap = await db
    .collection("investments")
    .where("status", "in", ["active", "completed"])
    .get()

  const byUser = new Map<string, { amount: number; createdAt: number }[]>()
  snap.docs.forEach((docSnap) => {
    const data = docSnap.data() || {}
    const userId = String(data.userId || "")
    if (!userId) return
    const amount = Number(data.amount || 0)
    if (!Number.isFinite(amount) || amount <= 0) return
    const list = byUser.get(userId) ?? []
    list.push({ amount, createdAt: toMillis(data.createdAt) })
    byUser.set(userId, list)
  })

  const usersSnap = await db.collection("users").select("email").get()
  const emailById = new Map<string, string>()
  usersSnap.docs.forEach((docSnap) => {
    emailById.set(docSnap.id, String((docSnap.data() || {}).email || ""))
  })

  const reached: DrawEntry[] = []
  byUser.forEach((investments, userId) => {
    investments.sort((a, b) => a.createdAt - b.createdAt)
    let cumulative = 0
    for (const inv of investments) {
      cumulative += inv.amount
      if (cumulative >= 10000) {
        reached.push({ userId, email: emailById.get(userId) || "", reachedLevel3At: inv.createdAt })
        break
      }
    }
  })

  reached.sort((a, b) => a.reachedLevel3At - b.reachedLevel3At)
  return { level3Count: reached.length, maxEntries: 10, entered: reached.slice(0, 10) }
}
