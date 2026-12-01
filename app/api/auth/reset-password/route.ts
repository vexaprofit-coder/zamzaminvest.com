import { type NextRequest, NextResponse } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { syncFirestoreUserToAuth } from "@/lib/server-auth-sync"
import * as bcrypt from "bcryptjs"

export async function POST(request: NextRequest) {
  try {
    console.log("🔍 Reset password API called")

    const { token, email, newPassword } = await request.json()

    if (!token || !email || !newPassword) {
      console.log("❌ Missing required fields")
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (newPassword.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 })
    }

    const normalizedEmail = email.trim().toLowerCase()
    console.log("🔍 Verifying reset token for:", normalizedEmail)

    // Initialize Firebase Admin
    const { db, auth } = ensureAdminInitialized()

    // Find the token in Firestore
    const tokensRef = db.collection("password_reset_tokens")
    const tokenQuery = await tokensRef
      .where("email", "==", normalizedEmail)
      .where("token", "==", token)
      .where("used", "==", false)
      .limit(1)
      .get()

    if (tokenQuery.empty) {
      console.log("❌ Invalid or expired token")
      return NextResponse.json({ error: "Invalid or expired reset link" }, { status: 400 })
    }

    const tokenDoc = tokenQuery.docs[0]
    const tokenData = tokenDoc.data()

    // Check if token is expired
    const expiresAt = tokenData.expiresAt.toDate()
    const now = new Date()

    if (now > expiresAt) {
      console.log("❌ Token expired at:", expiresAt)
      return NextResponse.json({ error: "Reset link has expired. Please request a new one." }, { status: 400 })
    }

    console.log("✅ Token is valid")

    // Get user document
    const usersRef = db.collection("users")
    const userQuery = await usersRef.where("email", "==", normalizedEmail).limit(1).get()

    if (userQuery.empty) {
      console.log("❌ User not found")
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const userDoc = userQuery.docs[0]
    const userId = userDoc.id

    console.log("✅ User found:", userId)

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 12)
    console.log("🔐 Password hashed")

    // Update user password in Firestore
    await userDoc.ref.update({
      password: hashedPassword,
      passwordUpdatedAt: new Date(),
      lastPasswordChange: new Date(),
    })

    console.log("✅ Password updated in Firestore")

    const userData = userDoc.data() || {}

    // Repair or update Firebase Auth password using Firestore identity data
    try {
      const { uid: authUid } = await syncFirestoreUserToAuth({
        auth,
        userId,
        authUid: String(userData.authUid || ""),
        email: normalizedEmail,
        displayName: String(userData.displayName || `${userData.firstName || ""} ${userData.lastName || ""}`.trim()),
        password: newPassword,
      })
      await userDoc.ref.set(
        {
          authUid,
        },
        { merge: true },
      )
      console.log("✅ Firebase Auth password updated")
    } catch (authError: any) {
      console.log("⚠️ Could not update Firebase Auth password:", authError.message)
      // Continue even if Auth update fails - Firestore is the source of truth
    }

    // Mark token as used
    await tokenDoc.ref.update({
      used: true,
      usedAt: new Date(),
    })

    console.log("✅ Token marked as used")

    // Log password change
    await db.collection("security_logs").add({
      userId: userId,
      email: normalizedEmail,
      action: "password_reset",
      timestamp: new Date(),
      ipAddress: request.headers.get("x-forwarded-for") || "unknown",
      userAgent: request.headers.get("user-agent") || "unknown",
    })

    console.log("✅ Security log created")

    return NextResponse.json({
      success: true,
      message: "Password reset successful. You can now login with your new password.",
    })
  } catch (error: any) {
    console.error("❌ Reset password error:", {
      message: error.message,
      stack: error.stack,
    })

    return NextResponse.json(
      {
        error: "Failed to reset password",
        details: error.message,
      },
      { status: 500 },
    )
  }
}
