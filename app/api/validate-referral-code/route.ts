import { NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const { referralCode } = await request.json()

    if (!referralCode || typeof referralCode !== "string") {
      return NextResponse.json({ valid: false, error: "Referral code is required" }, { status: 400 })
    }

    const normalizedCode = referralCode.trim().toUpperCase()

    if (normalizedCode.length < 6) {
      return NextResponse.json({ valid: false, error: "Invalid referral code" }, { status: 400 })
    }

    const { db } = ensureAdminInitialized()
    let referrer: Record<string, any> | null = null

    const exactCodeSnapshot = await db.collection("users").where("referralCode", "==", normalizedCode).limit(1).get()

    if (!exactCodeSnapshot.empty) {
      const referrerDoc = exactCodeSnapshot.docs[0]
      referrer = {
        id: referrerDoc.id,
        ...referrerDoc.data(),
      }
    } else {
      const allUsersSnapshot = await db.collection("users").limit(500).get()
      const fallbackDoc = allUsersSnapshot.docs.find((docSnap) => {
        const data = docSnap.data() || {}
        const storedCode = String(data.referralCode || "").trim().toUpperCase()
        const legacyCode = docSnap.id.slice(0, 8).toUpperCase()
        return storedCode === normalizedCode || legacyCode === normalizedCode
      })

      if (fallbackDoc) {
        referrer = {
          id: fallbackDoc.id,
          ...fallbackDoc.data(),
        }
      }
    }

    if (!referrer) {
      return NextResponse.json({ valid: false, error: "Invalid referral code" }, { status: 404 })
    }

    return NextResponse.json({
      valid: true,
      referrer: {
        id: referrer.id,
        name: `${referrer.firstName || ""} ${referrer.lastName || ""}`.trim(),
        email: referrer.email || "",
      },
    })
  } catch (error: any) {
    console.error("🔥 Error validating referral code:", error)
    return NextResponse.json(
      { valid: false, error: error.message || "Server error validating referral code" },
      { status: 500 },
    )
  }
}
