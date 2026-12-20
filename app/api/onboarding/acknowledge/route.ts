import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const ONBOARDING_VERSION = 1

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

    // update(), never set(merge): acknowledging onboarding must not
    // create a profile-less stub doc (see heartbeat, 2026-12-20).
    const userRef = db.collection("users").doc(decoded.uid)
    const snap = await userRef.get()
    if (!snap.exists || !snap.data()?.email) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 })
    }
    await userRef.update({
      onboardingAccepted: true,
      onboardingAcceptedAt: FieldValue.serverTimestamp(),
      onboardingVersion: ONBOARDING_VERSION,
      updatedAt: FieldValue.serverTimestamp(),
    })

    return NextResponse.json({ success: true, version: ONBOARDING_VERSION })
  } catch (error: any) {
    console.error("[ONBOARDING_ACKNOWLEDGE_POST]", error)
    return NextResponse.json({ error: "Failed to acknowledge onboarding" }, { status: 500 })
  }
}
