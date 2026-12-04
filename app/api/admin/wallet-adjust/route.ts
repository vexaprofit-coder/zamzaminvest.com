import { NextResponse, type NextRequest } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { FieldValue } from "firebase-admin/firestore"

export const runtime = "nodejs"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)

    if (!decoded.uid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const adminSnap = await db.collection("users").doc(decoded.uid).get()
    if (!adminSnap.exists || adminSnap.data()?.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // ADMIN_EMAILS allowlist — same pattern as /api/admin/process-withdrawal
    // and /api/admin/authorize. No-op when the env var is unset.
    const allowlist = parseAllowlist(process.env.ADMIN_EMAILS)
    const email = (decoded.email || "").toLowerCase()
    if (allowlist.length > 0 && !allowlist.includes(email)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    const userId = typeof body?.userId === "string" ? body.userId.trim() : ""
    const wallet = body?.wallet as "balance" | "earning_wallet"
    const amount = Number(body?.amount || 0)
    // SECURITY AUDIT 2026-12-04: cap the adjustment (was unbounded — a
    // typo could credit millions), cap the reason, and require the user
    // to exist (was silently creating wallets for phantom uids).
    const reason = String(body?.reason || "Admin adjustment").slice(0, 500)

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 })
    }

    if (!wallet || (wallet !== "balance" && wallet !== "earning_wallet")) {
      return NextResponse.json({ error: "wallet must be balance or earning_wallet" }, { status: 400 })
    }

    if (!amount || !Number.isFinite(amount) || Math.abs(amount) > 1000000) {
      return NextResponse.json({ error: "amount must be a number between -1,000,000 and 1,000,000" }, { status: 400 })
    }

    const userSnap = await db.collection("users").doc(userId).get()
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const statsRef = db.collection("userStats").doc(userId)
    const statsSnap = await statsRef.get()
    if (!statsSnap.exists) {
      await statsRef.set({
        userId,
        balance: 0,
        earning_wallet: 0,
        locked_wallet: 0,
        totalEarned: 0,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
    }

    await statsRef.update({
      [wallet]: FieldValue.increment(amount),
      updatedAt: FieldValue.serverTimestamp(),
    })

    await db.collection("transactions").add({
      userId,
      type: "admin_adjustment",
      amount,
      status: "completed",
      method: "admin",
      details: {
        wallet,
        reason,
        adjustedBy: decoded.uid,
      },
      date: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    })

    // Audit trail: wallet adjustments move real money and previously left
    // no admin-side record beyond the user's own transaction history.
    await db
      .collection("admin_logs")
      .add({
        adminId: decoded.uid,
        action: "wallet_adjust",
        targetUserId: userId,
        wallet,
        amount,
        reason,
        createdAt: FieldValue.serverTimestamp(),
      })
      .catch(() => {})

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("[ADMIN_WALLET_ADJUST]", error?.message || error)
    return NextResponse.json({ error: "Failed to adjust wallet" }, { status: 500 })
  }
}
