import { type NextRequest, NextResponse } from "next/server"
import { initializeApp, getApps, cert } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { getFirestore } from "firebase-admin/firestore"

// Initialize Firebase Admin with enhanced error handling
const initializeAdminApp = () => {
  if (getApps().length > 0) {
    return getApps()[0]
  }

  try {
    console.log("🔧 Initializing Firebase Admin SDK...")

    // Try to use the full service account JSON first
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
    if (serviceAccountJson) {
      try {
        const serviceAccount = JSON.parse(serviceAccountJson)
        console.log("✅ Using FIREBASE_SERVICE_ACCOUNT_JSON")
        return initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.project_id,
        })
      } catch (parseError) {
        console.error("❌ Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON:", parseError)
      }
    }

    // Fallback to individual env vars with enhanced private key formatting
    console.log("🔄 Using individual Firebase environment variables")

    let privateKey = process.env.FIREBASE_PRIVATE_KEY
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

    if (!privateKey || !clientEmail || !projectId) {
      throw new Error("Missing required Firebase Admin credentials")
    }

    // Enhanced private key formatting
    // Remove any extra quotes and escape sequences
    privateKey = privateKey.replace(/\\n/g, "\n")

    // If the key is wrapped in quotes, remove them
    if (privateKey.startsWith('"') && privateKey.endsWith('"')) {
      privateKey = privateKey.slice(1, -1)
    }

    // Ensure proper line breaks
    if (!privateKey.includes("\n")) {
      // If there are no line breaks, try to add them at proper intervals
      privateKey = privateKey.replace(/-----BEGIN PRIVATE KEY-----/g, "-----BEGIN PRIVATE KEY-----\n")
      privateKey = privateKey.replace(/-----END PRIVATE KEY-----/g, "\n-----END PRIVATE KEY-----")
      privateKey = privateKey.replace(/(.{64})/g, "$1\n")
    }

    console.log("✅ Firebase Admin credentials loaded:", {
      projectId,
      clientEmail,
      privateKeyLength: privateKey.length,
      hasBeginMarker: privateKey.includes("-----BEGIN PRIVATE KEY-----"),
      hasEndMarker: privateKey.includes("-----END PRIVATE KEY-----"),
    })

    return initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      projectId,
    })
  } catch (error) {
    console.error("❌ Failed to initialize Firebase Admin:", error)
    throw error
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log("🔍 Server-side OTP verification called")

    const { userId, otp } = await request.json()

    if (!userId || !otp) {
      return NextResponse.json({ error: "User ID and OTP are required" }, { status: 400 })
    }

    console.log("🔍 Verifying OTP for user:", userId)

    // Initialize Firebase Admin
    const adminApp = initializeAdminApp()
    const adminDb = getFirestore(adminApp)
    const adminAuth = getAuth(adminApp)

    console.log("✅ Firebase Admin SDK initialized successfully")

    // Get OTP document using Admin SDK
    console.log("📖 Reading OTP document from Firestore...")
    const otpDoc = await adminDb.collection("user_otps").doc(userId).get()

    if (!otpDoc.exists) {
      console.log("❌ No OTP found for user:", userId)
      return NextResponse.json({ error: "No OTP found. Please request a new one." }, { status: 404 })
    }

    const otpData = otpDoc.data()
    if (!otpData) {
      return NextResponse.json({ error: "OTP data not found. Please request a new one." }, { status: 404 })
    }

    console.log("📝 Retrieved OTP data:", {
      hasOtp: !!otpData.otp,
      hasExpiresAt: !!otpData.expiresAt,
      email: otpData.email,
    })

    // Check if OTP has expired
    const now = new Date()
    const expiresAt = otpData.expiresAt?.toDate?.()

    if (!expiresAt || now > expiresAt) {
      console.log("⏰ OTP has expired")
      // Delete expired OTP
      await adminDb.collection("user_otps").doc(userId).delete()
      return NextResponse.json({ error: "OTP has expired. Please request a new one." }, { status: 400 })
    }

    // Verify OTP
    if (otpData.otp !== otp) {
      console.log("❌ Invalid OTP provided")
      return NextResponse.json({ error: "Invalid OTP. Please try again." }, { status: 400 })
    }

    console.log("✅ OTP verified successfully")

    // Delete the used OTP
    await adminDb.collection("user_otps").doc(userId).delete()
    console.log("🗑️ Used OTP deleted")

    // Generate custom token
    console.log("🔑 Generating custom token...")
    const customToken = await adminAuth.createCustomToken(userId)
    console.log("✅ Custom token generated successfully")

    // Get user data
    console.log("📖 Fetching user data...")
    const userDoc = await adminDb.collection("users").doc(userId).get()
    const userData = userDoc.data()

    if (!userData) {
      return NextResponse.json({ error: "User data not found" }, { status: 404 })
    }

    console.log("✅ User data retrieved successfully")

    return NextResponse.json({
      success: true,
      token: customToken,
      user: {
        id: userId,
        email: userData.email || "",
        displayName: userData.displayName,
        role: userData.role || "user",
        emailVerified: userData.emailVerified || false,
        isActive: userData.isActive || false,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phone: userData.phone,
        referralCode: userData.referralCode,
        referredBy: userData.referredBy,
        twoFactorEnabled: userData.twoFactorEnabled || false,
        accountStatus: userData.accountStatus || "pending_verification",
      },
    })
  } catch (error: any) {
    console.error("❌ Error in server-side OTP verification:", error)
    console.error("Error details:", {
      message: error.message,
      code: error.code,
      stack: error.stack,
    })
    return NextResponse.json(
      {
        error: "OTP verification failed",
        details: error.message,
      },
      { status: 500 },
    )
  }
}
