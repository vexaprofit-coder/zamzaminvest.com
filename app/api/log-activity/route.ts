import { type NextRequest, NextResponse } from "next/server"
import { ActivityLogger } from "@/lib/user-activities-service"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, userEmail, activityType, description, metadata, amount } = body

    if (!userId || !userEmail || !activityType) {
      return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 })
    }

    // Log activity with request object for proper IP detection
    switch (activityType) {
      case "login":
        await ActivityLogger.login(userId, userEmail, request)
        break
      case "logout":
        await ActivityLogger.logout(userId, userEmail, request)
        break
      case "registration":
        await ActivityLogger.registration(userId, userEmail, request)
        break
      case "deposit":
        await ActivityLogger.deposit(userId, userEmail, amount, metadata?.method || "Unknown", request)
        break
      case "withdrawal":
        await ActivityLogger.withdrawal(userId, userEmail, amount, metadata?.method || "Unknown", request)
        break
      case "failed_login":
        await ActivityLogger.failedLogin(userEmail, request)
        break
      case "otp_verification":
        await ActivityLogger.otpVerification(userId, userEmail, request)
        break
      default:
        return NextResponse.json({ success: false, error: "Invalid activity type" }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      message: "Activity logged successfully",
      ip: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "Unknown",
      userAgent: request.headers.get("user-agent") || "Unknown",
    })
  } catch (error) {
    console.error("❌ Error in log-activity API:", error)
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to log activity" },
      { status: 500 },
    )
  }
}
