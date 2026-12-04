import { NextResponse, type NextRequest } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

/**
 * GET / POST /api/user/settings — user notification preferences + profile
 * fields, stored in `userSettings/{uid}`.
 *
 * Why a server route: the Firestore rules had no `userSettings` entry, so
 * client-side reads/writes were denied by the default-deny rule and every
 * notification toggle failed with "Could not save preference" (2026-12-04
 * live test). The Admin SDK bypasses the rules, so this works as soon as
 * it is deployed. The rules file now also carries a `userSettings` rule
 * (owner read/write) for the next console publish.
 */

const DEFAULT_SETTINGS = {
  displayName: "",
  bio: "",
  phone: "",
  profilePicture: "",
  emailNotifications: true,
  pushNotifications: true,
  withdrawalNotifications: true,
  referralNotifications: true,
  profileVisibility: "public",
  showEarnings: true,
  showReferralCount: true,
  language: "en",
  timezone: "UTC",
  currency: "USD",
  theme: "system",
} as const

const ALLOWED_KEYS = new Set([
  "displayName",
  "bio",
  "phone",
  "profilePicture",
  "emailNotifications",
  "pushNotifications",
  "withdrawalNotifications",
  "referralNotifications",
  "profileVisibility",
  "showEarnings",
  "showReferralCount",
  "language",
  "timezone",
  "currency",
  "theme",
])

const BOOL_KEYS = new Set([
  "emailNotifications",
  "pushNotifications",
  "withdrawalNotifications",
  "referralNotifications",
  "showEarnings",
  "showReferralCount",
])

async function getUserId(request: NextRequest): Promise<string | null> {
  const authHeader = request.headers.get("authorization")
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
  if (!token) return null
  try {
    const { auth } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    return decoded.uid || null
  } catch {
    return null
  }
}

export async function GET(request: NextRequest) {
  const userId = await getUserId(request)
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const { db } = ensureAdminInitialized()
    const snap = await db.collection("userSettings").doc(userId).get()
    const data = snap.exists ? (snap.data() as Record<string, unknown>) : {}
    return NextResponse.json({ settings: { ...DEFAULT_SETTINGS, ...data } })
  } catch (error) {
    console.error("Failed to load user settings:", error)
    return NextResponse.json({ error: "Could not load settings" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const userId = await getUserId(request)
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const updates: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(body)) {
    if (!ALLOWED_KEYS.has(key)) continue
    if (BOOL_KEYS.has(key)) {
      if (typeof value === "boolean") updates[key] = value
    } else if (typeof value === "string") {
      updates[key] = value.slice(0, 500)
    }
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to save" }, { status: 400 })
  }

  try {
    const { db } = ensureAdminInitialized()
    const ref = db.collection("userSettings").doc(userId)
    await ref.set({ ...updates, updatedAt: new Date() }, { merge: true })
    const snap = await ref.get()
    const data = snap.exists ? (snap.data() as Record<string, unknown>) : {}
    return NextResponse.json({ settings: { ...DEFAULT_SETTINGS, ...data } })
  } catch (error) {
    console.error("Failed to save user settings:", error)
    return NextResponse.json({ error: "Could not save settings" }, { status: 500 })
  }
}
