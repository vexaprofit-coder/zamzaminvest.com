/**
 * Shared helpers for admin-only API routes (2026-12-04, item G).
 *
 * verifyAdmin: Bearer ID token → users-doc role "admin" + ADMIN_EMAILS
 * allowlist when set (same gate as the other admin routes). Returns the
 * Admin SDK db/auth plus the admin's uid + email.
 *
 * logAdminAction: appends one row to `admin_logs` (Admin SDK write;
 * default-deny Firestore rules cover the collection for clients, no
 * rules entry needed). Used for every admin security action so there is
 * an audit trail (PIN set/verified, OTP-skip resets, lock/ban, ...).
 */
import type { NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

export const verifyAdmin = async (request: NextRequest) => {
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
    // Distinct message so admin-login can tell the owner exactly why:
    // the account has role "admin" but its email is missing from the
    // ADMIN_EMAILS env allowlist in Vercel.
    throw new Error("Admin email is not in the ADMIN_EMAILS allowlist")
  }

  return { adminId: decoded.uid, adminEmail: decoded.email || "", db, auth }
}

export const logAdminAction = async (
  db: FirebaseFirestore.Firestore,
  entry: {
    action: string
    adminId: string
    adminEmail?: string
    targetUserId?: string
    targetEmail?: string
    reason?: string
    details?: Record<string, unknown>
  },
) => {
  try {
    await db.collection("admin_logs").add({
      ...entry,
      createdAt: FieldValue.serverTimestamp(),
    })
  } catch (error) {
    // Audit logging must never break the action itself.
    console.error("[ADMIN_LOG]", error)
  }
}
