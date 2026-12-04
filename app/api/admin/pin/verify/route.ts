/**
 * POST /api/admin/pin/verify — verify the admin's 6-digit PIN (2026-12-04,
 * item G). Admin-only (Bearer ID token).
 *
 * - The PIN is compared server-side with bcrypt.compare against the hash
 *   in `admins/{uid}.pinHash` (timing-safe; the PIN value itself is never
 *   stored, logged, or returned).
 * - 5 wrong attempts → the PIN locks for 15 minutes (pinLockedUntil on
 *   the admins doc). Attempts and lockout are tracked server-side so a
 *   client-side reset cannot bypass them.
 * - Success resets the attempt counter and writes an audit row to
 *   `admin_logs`. It does NOT create a session by itself — the client sets
 *   its PIN-verified marker after this returns ok.
 */
import { NextResponse, type NextRequest } from "next/server"
import { FieldValue, Timestamp } from "firebase-admin/firestore"
import bcrypt from "bcryptjs"

import { logAdminAction, verifyAdmin } from "@/lib/admin-api-auth"

export const runtime = "nodejs"

const MAX_ATTEMPTS = 5
const LOCKOUT_MS = 15 * 60 * 1000

export async function POST(request: NextRequest) {
  try {
    const { adminId, adminEmail, db } = await verifyAdmin(request)
    const body = await request.json().catch(() => ({}))
    const pin = typeof body.pin === "string" ? body.pin : ""

    if (!/^\d{6}$/.test(pin)) {
      return NextResponse.json({ error: "PIN must be exactly 6 digits." }, { status: 400 })
    }

    const ref = db.collection("admins").doc(adminId)
    const snap = await ref.get()
    const data = snap.exists ? snap.data() || {} : {}
    const pinHash = typeof data.pinHash === "string" ? data.pinHash : ""

    if (!pinHash) {
      return NextResponse.json({ error: "No PIN is set for this admin." }, { status: 400 })
    }

    const lockedRaw = data.pinLockedUntil
    const lockedMillis =
      lockedRaw && typeof lockedRaw.toMillis === "function"
        ? lockedRaw.toMillis()
        : lockedRaw
          ? new Date(lockedRaw).getTime()
          : 0
    if (Number.isFinite(lockedMillis) && lockedMillis > Date.now()) {
      return NextResponse.json(
        { error: "Too many wrong PIN attempts. Try again later.", lockedUntil: new Date(lockedMillis).toISOString() },
        { status: 423 },
      )
    }

    const matches = await bcrypt.compare(pin, pinHash)
    if (!matches) {
      const attempts = Number(data.pinFailedAttempts || 0) + 1
      const updates: Record<string, unknown> = { pinFailedAttempts: attempts }
      let lockedUntil: string | null = null
      if (attempts >= MAX_ATTEMPTS) {
        const until = Date.now() + LOCKOUT_MS
        updates.pinLockedUntil = Timestamp.fromMillis(until)
        updates.pinFailedAttempts = 0
        lockedUntil = new Date(until).toISOString()
      }
      await ref.set(updates, { merge: true })
      await logAdminAction(db, {
        action: "admin_pin_failed",
        adminId,
        adminEmail,
        details: { attempts },
      })
      if (lockedUntil) {
        return NextResponse.json(
          { error: "Too many wrong PIN attempts. PIN locked for 15 minutes.", lockedUntil, attemptsLeft: 0 },
          { status: 423 },
        )
      }
      return NextResponse.json(
        { error: "Incorrect PIN. Please try again.", attemptsLeft: MAX_ATTEMPTS - attempts },
        { status: 401 },
      )
    }

    await ref.set({ pinFailedAttempts: 0, pinLockedUntil: FieldValue.delete(), pinVerifiedAt: FieldValue.serverTimestamp() }, { merge: true })
    await logAdminAction(db, { action: "admin_pin_verified", adminId, adminEmail })
    return NextResponse.json({ ok: true })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    console.error("[ADMIN_PIN_VERIFY]", error?.message || error)
    return NextResponse.json({ error: "PIN verification failed" }, { status })
  }
}
