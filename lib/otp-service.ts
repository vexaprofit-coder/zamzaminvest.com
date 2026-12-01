import { db } from "./firebase"
import { doc, setDoc, getDoc, deleteDoc, serverTimestamp } from "firebase/firestore"

const OTP_EXPIRY_MINUTES = 10

export const generateAndSendEmailOtp = async (userId: string, email: string): Promise<void> => {
  try {
    console.log(`🔄 Generating OTP for user ${userId} (${email})`)

    // Generate a 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000)

    console.log(`📝 Generated OTP: ${otp} for ${email}`)

    // Store OTP in Firestore first
    await setDoc(doc(db, "user_otps", userId), {
      otp,
      email,
      createdAt: serverTimestamp(),
      expiresAt,
      status: "pending",
    })

    console.log(`💾 OTP stored in Firestore for user ${userId}`)

    // Send OTP via API route using relative path
    try {
      console.log("📧 Sending OTP via API route...")

      const response = await fetch("/api/send-login-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          otp,
          userId,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to send OTP email")
      }

      const result = await response.json()
      console.log(`✅ OTP sent successfully via API:`, result)
    } catch (emailError) {
      console.error("❌ Email sending failed:", emailError)

      // Clean up the stored OTP if email sending failed
      await deleteDoc(doc(db, "user_otps", userId))

      // Throw a more specific error
      throw new Error(
        `Failed to send verification code to ${email}. Please check your email address or try again later.`,
      )
    }

    console.log(`🎉 OTP successfully generated and sent to ${email}`)
  } catch (error: any) {
    console.error("❌ Error in generateAndSendEmailOtp:", error)
    throw new Error(error.message || "Failed to send verification code. Please try again.")
  }
}

export const verifyEmailOtp = async (userId: string, otp: string): Promise<boolean> => {
  try {
    console.log(`🔍 Verifying OTP for user ${userId}`)
    console.log(`📝 Entered OTP: ${otp}`)

    const otpDocRef = doc(db, "user_otps", userId)
    const otpDoc = await getDoc(otpDocRef)

    if (!otpDoc.exists()) {
      console.log("❌ OTP document not found")
      throw new Error("OTP not found or expired.")
    }

    const data = otpDoc.data()
    const storedOtp = data.otp
    const expiresAt = data.expiresAt?.toDate()

    console.log(`🔍 Stored OTP: ${storedOtp}`)
    console.log(`⏰ Expires at: ${expiresAt}`)

    if (storedOtp !== otp) {
      console.log("❌ OTP mismatch")
      throw new Error("Invalid OTP.")
    }

    if (expiresAt && expiresAt < new Date()) {
      console.log("❌ OTP expired")
      await deleteDoc(otpDocRef) // Clean up expired OTP
      throw new Error("OTP has expired. Please request a new one.")
    }

    // OTP is valid, delete it to prevent reuse
    await deleteDoc(otpDocRef)
    console.log(`✅ OTP verified successfully for user ${userId}`)
    return true
  } catch (error: any) {
    console.error("❌ Error verifying OTP:", error)
    throw new Error(error.message || "OTP verification failed.")
  }
}
