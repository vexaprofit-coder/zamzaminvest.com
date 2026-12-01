import { type NextRequest, NextResponse } from "next/server"
import { initializeApp, getApps, cert } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"

// Initialize Firebase Admin directly in this file
const initializeAdminApp = () => {
  if (getApps().length > 0) {
    return getApps()[0]
  }

  try {
    console.log("🔧 Initializing Firebase Admin directly in token endpoint...")

    // Try with service account JSON first
    const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON

    if (serviceAccountJson) {
      try {
        const serviceAccount = JSON.parse(serviceAccountJson)
        console.log("✅ Service account parsed successfully")
        console.log("📧 Service account email:", serviceAccount.client_email)

        return initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.project_id,
        })
      } catch (error) {
        console.error("❌ Error parsing service account JSON:", error)
      }
    }

    // Fallback to individual env vars
    console.log("🔄 Falling back to individual environment variables")
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n")
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

    if (!privateKey || !clientEmail || !projectId) {
      throw new Error("Missing required Firebase Admin environment variables")
    }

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
    console.log("🔑 Generate auth token endpoint called")

    const { userId } = await request.json()

    if (!userId) {
      console.error("❌ No userId provided")
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    console.log("🔑 Generating custom token for user:", userId)

    // Initialize Firebase Admin directly in this endpoint
    const adminApp = initializeAdminApp()
    const adminAuth = getAuth(adminApp)

    console.log("✅ Firebase Admin initialized directly in endpoint")

    // Generate custom token
    const customToken = await adminAuth.createCustomToken(userId)
    console.log("✅ Custom token generated successfully")

    return NextResponse.json({
      success: true,
      token: customToken,
    })
  } catch (error: any) {
    console.error("❌ Error generating custom token:", error)
    console.error("❌ Error code:", error.code)
    console.error("❌ Error message:", error.message)

    // Return detailed error information
    return NextResponse.json(
      {
        error: "Failed to generate authentication token",
        details: error.message,
        code: error.code || "unknown",
        stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
      },
      { status: 500 },
    )
  }
}
