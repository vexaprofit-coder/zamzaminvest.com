/**
 * GET /api/admin/pin/status — does this admin have a PIN hash stored?
 * (2026-12-04, item G.) Admin-only. Returns { hasPin, lockedUntil }.
 * The PIN value is never read or returned — only whether a bcrypt hash
 * exists in `admins/{uid}.pinHash`.
 */
import { NextResponse, type NextRequest } from "next/server"

import { verifyAdmin } from "@/lib/admin-api-auth"

export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  try {
    const { adminId, db } = await verifyAdmin(request)
    const snap = await db.collection("admins").doc(adminId).get()
    const data = snap.exists ? snap.data() || {} : {}
    let lockedUntil: string | null = null
    const lockedRaw = data.pinLockedUntil
    if (lockedRaw) {
      const millis = typeof lockedRaw.toMillis === "function" ? lockedRaw.toMillis() : new Date(lockedRaw).getTime()
      if (Number.isFinite(millis) && millis > Date.now()) {
        lockedUntil = new Date(millis).toISOString()
      }
    }
    return NextResponse.json({ hasPin: typeof data.pinHash === "string" && data.pinHash.length > 0, lockedUntil })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    return NextResponse.json({ error: "Failed to check PIN status" }, { status })
  }
}
