/**
 * Zamzam Invest — presence heartbeat (W1, 2026-12-04).
 *
 * POST /api/user/heartbeat — signed-in user reports they are still
 * online. Writes `lastSeenAt` (server timestamp) + `lastPage` to
 * users/{uid} via the Admin SDK, so the admin Users list can show
 * who is online right now. Never fails the client: any error still
 * returns { ok: true }.
 *
 * Server-side throttle: at most one write per uid per 60s (best
 * effort, in-memory; the client also throttles to 90s). Throttled
 * calls are silently accepted without a write.
 */
import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const MIN_INTERVAL_MS = 60 * 1000
const MAX_PAGE_LENGTH = 200

// Best-effort per-user throttle. In-memory only: a cold start /
// second instance resets it, which is harmless — the client also
// throttles, and an extra write is just a Firestore update.
const lastWriteByUid = new Map<string, number>()

const normalizePage = (value: unknown): string => {
  if (typeof value !== "string") return ""
  return value.trim().slice(0, MAX_PAGE_LENGTH)
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!token) {
      // Not an error for the client — heartbeat is best effort.
      return NextResponse.json({ ok: true })
    }

    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    const uid = decoded.uid

    const now = Date.now()
    const lastWrite = lastWriteByUid.get(uid) ?? 0
    if (now - lastWrite < MIN_INTERVAL_MS) {
      return NextResponse.json({ ok: true })
    }

    const body = await request.json().catch(() => ({}))
    const page = normalizePage(body?.page)

    try {
      // update(), never set(merge): a heartbeat must not CREATE a
      // users doc. A signed-in session whose profile doc was deleted
      // (or never completed) used to recreate a stub doc with only
      // lastSeenAt/lastPage, which showed in admin as "Unknown User /
      // No email / Online" (owner report 2026-12-20).
      const userRef = db.collection("users").doc(uid)
      const snap = await userRef.get()
      if (!snap.exists) {
        return NextResponse.json({ ok: true })
      }
      const data = snap.data() || {}
      if (!data.email) {
        // Pre-existing presence-only stub: clean it up instead of
        // keeping it "online" forever. Real profiles always have email.
        const keys = Object.keys(data)
        const presenceOnly = keys.every((k) => ["lastSeenAt", "lastPage"].includes(k))
        if (presenceOnly) await userRef.delete()
        return NextResponse.json({ ok: true })
      }
      await userRef.update({
        lastSeenAt: FieldValue.serverTimestamp(),
        ...(page ? { lastPage: page } : {}),
      })
      lastWriteByUid.set(uid, now)
    } catch (writeError) {
      console.error("[HEARTBEAT] write failed:", writeError)
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    // A heartbeat must never surface as an error to the client.
    console.error("[HEARTBEAT]", error)
    return NextResponse.json({ ok: true })
  }
}
