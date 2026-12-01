import { NextResponse, type NextRequest } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { FieldValue } from "firebase-admin/firestore"

export const runtime = "nodejs"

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

    const body = await request.json()
    const userId = body?.userId as string
    const wallet = body?.wallet as "balance" | "earning_wallet"
    const amount = Number(body?.amount || 0)
    const reason = (body?.reason || "Admin adjustment") as string

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 })
    }

    if (!wallet || (wallet !== "balance" && wallet !== "earning_wallet")) {
      return NextResponse.json({ error: "wallet must be balance or earning_wallet" }, { status: 400 })
    }

    if (!amount || Number.isNaN(amount)) {
      return NextResponse.json({ error: "amount must be a number" }, { status: 400 })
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

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("[ADMIN_WALLET_ADJUST]", error)
    return NextResponse.json({ error: error?.message || "Failed to adjust wallet" }, { status: 500 })
  }
}
