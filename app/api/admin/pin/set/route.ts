/**
 * POST /api/admin/pin/set — set or change the admin's own 6-digit PIN
 * (2026-12-04, item G). Admin-only (Bearer ID token).
 *
 * - If a PIN hash already exists, the current PIN must be supplied and
 *   must verify first (bcrypt.compare, timing-safe).
 * - The new PIN is hashed server-side with bcrypt (cost 10) and ONLY the
 *   hash is stored in `admins/{uid}.pinHash`. The PIN value itself is
 *   never written to Firestore, logs, or the response.
 * - Setting the PIN resets the failed-attempt counter and any lockout.
 * - Every set/change is written to `admin_logs`.
 */
import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"
import bcrypt from "bcryptjs"

import { logAdminAction, verifyAdmin } from "@/lib/admin-api-auth"

export const runtime = "nodejs"

export async function POST(request: NextRequest) {
  try {
    const { adminId, adminEmail, db } = await verifyAdmin(request)
    const body = await request.json().catch(() => ({}))
    const pin = typeof body.pin === "string" ? body.pin : ""
    const currentPin = typeof body.currentPin === "string" ? body.currentPin : ""

    if (!/^\d{6}$/.test(pin)) {
      return NextResponse.json({ error: "New PIN must be exactly 6 digits." }, { status: 400 })
    }

    const ref = db.collection("admins").doc(adminId)
    const snap = await ref.get()
    const data = snap.exists ? snap.data() || {} : {}
    const existingHash = typeof data.pinHash === "string" ? data.pinHash : ""
    const isChange = existingHash.length > 0

    if (isChange) {
      if (!/^\d{6}$/.test(currentPin)) {
        return NextResponse.json({ error: "Enter your current PIN to change it." }, { status: 400 })
      }
      const currentMatches = await bcrypt.compare(currentPin, existingHash)
      if (!currentMatches) {
        return NextResponse.json({ error: "Current PIN is incorrect." }, { status: 401 })
      }
      if (currentPin === pin) {
        return NextResponse.json({ error: "New PIN must be different from the current PIN." }, { status: 400 })
      }
    }

    const pinHash = await bcrypt.hash(pin, 10)
    await ref.set(
      {
        pinHash,
        pinUpdatedAt: FieldValue.serverTimestamp(),
        pinUpdatedBy: adminId,
        pinFailedAttempts: 0,
        pinLockedUntil: FieldValue.delete(),
      },
      { merge: true },
    )
    await logAdminAction(db, {
      action: isChange ? "admin_pin_changed" : "admin_pin_set",
      adminId,
      adminEmail,
    })
    return NextResponse.json({ ok: true, hasPin: true })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    console.error("[ADMIN_PIN_SET]", error?.message || error)
    return NextResponse.json({ error: "Could not save PIN" }, { status })
  }
}
