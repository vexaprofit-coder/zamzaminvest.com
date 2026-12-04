/**
 * GET + POST /api/admin/settings — admin site settings (2026-12-04).
 *
 * The settings live in Firestore doc `settings/deposit` so the admin can
 * change them from the Admin Settings page without a code deploy. The
 * deposit page reads the same doc (falling back to the hardcoded values in
 * lib/zamzam-config.ts when the doc does not exist yet).
 *
 * Editable today: minimum deposit (USDT). The TRC20 receiving wallet is
 * intentionally NOT editable here — the deposit QR code is a static image
 * generated for that exact address, so changing the wallet needs a new
 * decode-verified QR image (a code/asset change, not a toggle).
 *
 * Both routes require a Bearer ID token from an admin (users-doc role +
 * ADMIN_EMAILS allowlist when set) — same gate as the other admin routes.
 */
import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const SETTINGS_DOC = "deposit"
const DEFAULT_MIN_DEPOSIT_USDT = 100
const MAX_MIN_DEPOSIT_USDT = 1_000_000

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const verifyAdmin = async (request: NextRequest) => {
  const authHeader = request.headers.get("authorization")
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
  if (!token) {
    throw new Error("Unauthorized")
  }

  const { auth, db } = ensureAdminInitialized()
  const decoded = await auth.verifyIdToken(token)
  const adminSnap = await db.collection("users").doc(decoded.uid).get()
  if (!adminSnap.exists) {
    throw new Error("Unauthorized")
  }
  const adminData = adminSnap.data() || {}
  if (adminData.role !== "admin") {
    throw new Error("Unauthorized")
  }

  const allowlist = parseAllowlist(process.env.ADMIN_EMAILS)
  const email = (decoded.email || "").toLowerCase()
  if (allowlist.length > 0 && !allowlist.includes(email)) {
    throw new Error("Unauthorized")
  }

  return { adminId: decoded.uid, db }
}

const readSettings = async (db: FirebaseFirestore.Firestore) => {
  const snap = await db.collection("settings").doc(SETTINGS_DOC).get()
  const data = snap.exists ? snap.data() || {} : {}
  const minDepositRaw = Number(data.minDepositUsdt)
  return {
    minDepositUsdt:
      Number.isFinite(minDepositRaw) && minDepositRaw >= DEFAULT_MIN_DEPOSIT_USDT && minDepositRaw <= MAX_MIN_DEPOSIT_USDT
        ? Math.floor(minDepositRaw)
        : DEFAULT_MIN_DEPOSIT_USDT,
    configured: snap.exists,
    updatedAt: data.updatedAt ? String(data.updatedAt.toDate ? data.updatedAt.toDate().toISOString() : data.updatedAt) : null,
    updatedBy: typeof data.updatedBy === "string" ? data.updatedBy : null,
  }
}

export async function GET(request: NextRequest) {
  try {
    const { db } = await verifyAdmin(request)
    return NextResponse.json({ success: true, settings: await readSettings(db) })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    return NextResponse.json({ error: "Failed to load settings" }, { status })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { adminId, db } = await verifyAdmin(request)
    const body = await request.json().catch(() => ({}))

    const minDepositUsdt = Number(body.minDepositUsdt)
    if (!Number.isFinite(minDepositUsdt) || !Number.isInteger(minDepositUsdt)) {
      return NextResponse.json({ error: "Minimum deposit must be a whole number of USDT." }, { status: 400 })
    }
    if (minDepositUsdt < DEFAULT_MIN_DEPOSIT_USDT || minDepositUsdt > MAX_MIN_DEPOSIT_USDT) {
      return NextResponse.json(
        { error: `Minimum deposit must be between ${DEFAULT_MIN_DEPOSIT_USDT} and ${MAX_MIN_DEPOSIT_USDT.toLocaleString()} USDT.` },
        { status: 400 },
      )
    }

    await db
      .collection("settings")
      .doc(SETTINGS_DOC)
      .set(
        {
          minDepositUsdt,
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: adminId,
        },
        { merge: true },
      )

    return NextResponse.json({ success: true, settings: await readSettings(db) })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    console.error("[ADMIN_SETTINGS_POST]", error?.message || error)
    return NextResponse.json({ error: "Failed to save settings" }, { status })
  }
}
