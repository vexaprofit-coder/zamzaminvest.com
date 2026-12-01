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

    await db.collection("users").doc(decoded.uid).set(
      {
        onboardingAccepted: true,
        onboardingAcceptedAt: FieldValue.serverTimestamp(),
        onboardingVersion: ONBOARDING_VERSION,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )

    return NextResponse.json({ success: true, version: ONBOARDING_VERSION })
  } catch (error: any) {
    console.error("[ONBOARDING_ACKNOWLEDGE_POST]", error)
    return NextResponse.json({ error: error?.message || "Failed to acknowledge onboarding" }, { status: 500 })
  }
}
