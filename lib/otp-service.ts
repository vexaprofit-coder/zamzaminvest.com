/**
 * OTP sending — client helper (SECURITY AUDIT 2026-12-04).
 *
 * The code is generated SERVER-SIDE by POST /api/send-login-otp
 * (crypto.randomInt, stored via the Admin SDK in `user_otps/{uid}`).
 * This file only ASKS the server to send a code — it never generates,
 * stores, or reads one. The old version generated the 6-digit code here
 * with Math.random and wrote it to Firestore from the browser, where the
 * open `user_otps` rules let anyone read any user's live code.
 *
 * Verification is server-side only: POST /api/verify-otp-server
 * (lib/auth.ts verifyEmailOtpAndCompleteLogin). There is no client-side
 * verify function here on purpose.
 */
export const generateAndSendEmailOtp = async (userId: string, email: string): Promise<void> => {
  try {
    const response = await fetch("/api/send-login-otp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, userId }),
    })

    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(result?.error || "Failed to send verification code")
    }
  } catch (error: any) {
    console.error("❌ Error in generateAndSendEmailOtp:", error?.message || error)
    throw new Error(error?.message || "Failed to send verification code. Please try again.")
  }
}
