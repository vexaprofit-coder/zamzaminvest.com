import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    console.log("🔍 Starting OTP verification API...")

    const body = await request.json()
    const { userId, otp } = body

    if (!userId || !otp) {
      return NextResponse.json({ success: false, error: "User ID and OTP are required" }, { status: 400 })
    }

    console.log(`🔍 Verifying OTP for user: ${userId}`)
    console.log(`📝 Entered OTP: ${otp}`)

    // Get OTP from cookie (simple base64 decode)
    const cookieValue = request.cookies.get(`otp_${userId}`)?.value

    if (!cookieValue) {
      console.log("❌ No OTP cookie found for user")
      return NextResponse.json({ success: false, error: "OTP not found or expired" }, { status: 400 })
    }

    // Decode the OTP data
    let otpData
    try {
      const decodedData = Buffer.from(cookieValue, "base64").toString("utf-8")
      otpData = JSON.parse(decodedData)
      console.log("📋 Decoded OTP data:", otpData)
    } catch (error) {
      console.error("❌ Failed to decode OTP data:", error)
      return NextResponse.json({ success: false, error: "Invalid OTP data" }, { status: 400 })
    }

    // Check if OTP has expired
    const now = Date.now()
    if (now > otpData.expiresAt) {
      console.log("❌ OTP has expired")
      return NextResponse.json({ success: false, error: "OTP has expired. Please request a new one." }, { status: 400 })
    }

    // Check if already used
    if (otpData.used) {
      console.log("❌ OTP already used")
      return NextResponse.json({ success: false, error: "OTP has already been used" }, { status: 400 })
    }

    // Verify OTP
    console.log("🔑 Comparing OTPs:", {
      provided: otp,
      stored: otpData.otp,
      match: otpData.otp === otp,
    })

    if (otpData.otp !== otp) {
      console.log("❌ OTP mismatch")
      return NextResponse.json({ success: false, error: "Invalid OTP" }, { status: 400 })
    }

    console.log("✅ OTP verified successfully")

    // Create response and mark OTP as used
    const response = NextResponse.json({
      success: true,
      message: "OTP verified successfully",
    })

    // Mark as used in cookie
    otpData.used = true
    const updatedCookieValue = Buffer.from(JSON.stringify(otpData)).toString("base64")
    response.cookies.set(`otp_${userId}`, updatedCookieValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 10, // 10 minutes
      path: "/",
    })

    return response
  } catch (error: any) {
    console.error("❌ Error in verify-otp:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error", details: error.message },
      { status: 500 },
    )
  }
}
