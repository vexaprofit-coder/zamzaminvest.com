import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json({ success: false, error: "User ID is required" }, { status: 400 })
    }

    console.log(`📋 Fetching user data for: ${userId}`)

    // Get user data using Firebase Admin (bypasses security rules)
    const { db } = ensureAdminInitialized()
    const userDoc = await db.collection("users").doc(userId).get()

    if (!userDoc.exists) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 })
    }

    const userData = userDoc.data()
    console.log("✅ User data retrieved successfully")

    return NextResponse.json({
      success: true,
      user: {
        id: userId,
        email: userData?.email || "",
        displayName: userData?.displayName || "",
        firstName: userData?.firstName || "",
        lastName: userData?.lastName || "",
        phone: userData?.phone || "",
        role: userData?.role || "user",
        emailVerified: userData?.emailVerified || false,
        isActive: userData?.isActive || false,
        referralCode: userData?.referralCode || "",
        referredBy: userData?.referredBy || null,
        twoFactorEnabled: userData?.twoFactorEnabled || false,
        accountStatus: userData?.accountStatus || "active",
      },
    })
  } catch (error: any) {
    console.error("❌ Error fetching user data:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to fetch user data",
      },
      { status: 500 },
    )
  }
}
