import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  signInWithCustomToken,
} from "firebase/auth"
import { deleteDoc, doc, setDoc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore"
import { generateAndSendEmailOtp } from "./otp-service"

const validateReferralCodeForRegistration = async (referralCode?: string) => {
  if (!referralCode) {
    return null
  }

  const normalizedCode = referralCode.trim().toUpperCase()
  const response = await fetch("/api/validate-referral-code", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ referralCode: normalizedCode }),
  })

  const result = await response.json()
  if (!response.ok || !result?.valid || !result?.referrer?.id) {
    return null
  }

  return {
    id: String(result.referrer.id),
    name: String(result.referrer.name || ""),
    email: String(result.referrer.email || ""),
    referralCode: normalizedCode,
  }
}

const registerReferralForUser = async ({
  userId,
  email,
  displayName,
  referralCode,
}: {
  userId: string
  email: string
  displayName: string
  referralCode: string
}) => {
  const { auth } = await import("./firebase")
  const currentUser = auth?.currentUser

  if (!currentUser) {
    throw new Error("Authentication session missing during referral registration")
  }

  const token = await currentUser.getIdToken()
  const response = await fetch("/api/referrals/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      referralCode,
      referredUserId: userId,
      referredUserEmail: email,
      referredUserName: displayName,
    }),
  })

  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.success) {
    throw new Error(result?.error || "Failed to register referral relationship")
  }

  return result
}

export type User = {
  id: string
  uid?: string
  email: string
  displayName: string | null
  photoURL?: string | null
  firstName?: string
  lastName?: string
  phone?: string
  countryCode?: string
  role?: string
  createdAt?: any
  referralCode?: string
  referredBy?: string
  emailVerified?: boolean
  isActive?: boolean
  twoFactorEnabled?: boolean
  accountStatus?: "pending_verification" | "pending_activation" | "active" | "suspended"
}

// Internal function to handle Firebase authentication
const firebaseLogin = async (email: string, password: string) => {
  const { auth, isFirebaseReady } = await import("./firebase")

  if (!isFirebaseReady()) {
    throw new Error("Firebase services not ready")
  }
  if (!auth) {
    throw new Error("Firebase authentication service not available")
  }

  return signInWithEmailAndPassword(auth, email, password)
}

export const login = async (email: string, password: string): Promise<{ user: User; requiresOTP: boolean }> => {
  try {
    console.log("🚀 Starting login process for:", email)

    const { db, isFirebaseReady } = await import("./firebase")

    if (!isFirebaseReady()) {
      throw new Error("Firebase services not ready")
    }
    if (!db) {
      throw new Error("Firebase Firestore service not available")
    }

    if (!email || !password) {
      throw new Error("Email and password are required.")
    }

    console.log("🔐 Attempting Firebase authentication...")
    const userCredential = await firebaseLogin(email, password)
    const firebaseUser = userCredential.user

    console.log("✅ Firebase authentication successful for:", firebaseUser.uid)

    // Get user data from Firestore
    let userData = null
    try {
      const userDoc = await getDoc(doc(db, "users", firebaseUser.uid))
      if (userDoc.exists()) {
        userData = userDoc.data()

        // Just check if account is suspended
        if (userData.accountStatus === "suspended") {
          await signOutUser()
          throw new Error("Your account has been suspended. Please contact support.")
        }

        if (userData.role === "admin") {
          await signOutUser()
          throw new Error("Admin accounts must use the admin login page.")
        }
      } else {
        await signOutUser()
        throw new Error("User account not found. Please contact support.")
      }
    } catch (firestoreError) {
      console.error("⚠️ Firestore error during user data fetch:", firestoreError)
      await signOutUser()
      throw new Error("Unable to verify account status. Please try again later.")
    }

    // Generate and send OTP
    console.log("📧 Generating and sending OTP...")
    try {
      await generateAndSendEmailOtp(firebaseUser.uid, firebaseUser.email || "")
      console.log("✅ OTP sent successfully")
    } catch (otpError) {
      console.error("⚠️ OTP sending had issues, but continuing with flow:", otpError)
      // Continue with OTP flow even if email sending has issues
      // The OTP is still stored in Firestore and user might have received it
    }

    // Always sign out user and require OTP verification
    await signOutUser()

    // Return user data and indicate OTP is required
    const user: User = {
      id: firebaseUser.uid,
      uid: firebaseUser.uid,
      email: firebaseUser.email || "",
      displayName: firebaseUser.displayName,
      photoURL: userData?.photoURL || userData?.profilePicture || firebaseUser.photoURL || null,
      role: userData?.role || "user",
      emailVerified: userData?.emailVerified !== false, // Default to true
      isActive: userData?.isActive !== false, // Default to true
      firstName: userData?.firstName,
      lastName: userData?.lastName,
      phone: userData?.phone,
      countryCode: userData?.countryCode,
      referralCode: userData?.referralCode,
      referredBy: userData?.referredBy,
      twoFactorEnabled: userData?.twoFactorEnabled || false,
      accountStatus: userData?.accountStatus || "active", // Default to active
    }

    console.log("Login function returning:", { userId: user.id, requiresOTP: true })
    return { user, requiresOTP: true }
  } catch (error: any) {
    console.error("❌ Error logging in:", error)

    // Handle Firebase auth errors
    if (error.code === "auth/user-not-found" || error.code === "auth/wrong-password") {
      throw new Error("Invalid email or password. Please try again.")
    } else if (error.code === "auth/invalid-credential") {
      throw new Error("Invalid email or password. Please check your credentials and try again.")
    } else if (error.code === "auth/too-many-requests") {
      throw new Error("Too many failed login attempts. Please try again later.")
    } else if (error.code === "auth/user-disabled") {
      throw new Error("This account has been disabled. Please contact support.")
    } else if (error.code === "auth/network-request-failed") {
      throw new Error("Network error. Please check your internet connection and try again.")
    } else {
      throw new Error(error.message || "Login failed. Please try again.")
    }
  }
}

export const verifyEmailOtpAndCompleteLogin = async (userId: string, otp: string): Promise<User> => {
  try {
    console.log("🚀 Verifying OTP and completing login for user:", userId)

    // Use server-side OTP verification
    console.log("🔑 Using server-side OTP verification...")

    const response = await fetch("/api/verify-otp-server", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ userId, otp }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      console.error("❌ Server-side OTP verification failed:", errorData)
      throw new Error(errorData.error || "OTP verification failed")
    }

    const { token, user: userData } = await response.json()
    console.log("✅ Server-side OTP verification successful")

    // Sign in with custom token
    const { auth } = await import("./firebase")
    if (!auth) {
      throw new Error("Firebase authentication service not available")
    }
    await signInWithCustomToken(auth, token)

    console.log("✅ Sign in with custom token successful")

    const user: User = {
      id: userData.id,
      uid: userData.id,
      email: userData.email,
      displayName: userData.displayName,
      photoURL: userData.photoURL || userData.profilePicture || null,
      role: userData.role,
      emailVerified: userData.emailVerified,
      isActive: userData.isActive,
      firstName: userData.firstName,
      lastName: userData.lastName,
      phone: userData.phone,
      countryCode: userData.countryCode,
      referralCode: userData.referralCode,
      referredBy: userData.referredBy,
      twoFactorEnabled: userData.twoFactorEnabled,
      accountStatus: userData.accountStatus,
    }

    console.log("✅ OTP verified and login completed for:", userId)
    return user
  } catch (error: any) {
    console.error("❌ Error verifying OTP and completing login:", error)
    throw new Error(error.message || "OTP verification failed. Please try again.")
  }
}

// Internal signOut function to avoid circular dependencies
const signOutUser = async (): Promise<void> => {
  try {
    const { auth } = await import("./firebase")
    if (auth) {
      await signOut(auth)
    }
  } catch (error) {
    console.error("Error signing out user internally:", error)
    throw error
  }
}

export const register = async (
  email: string,
  password: string,
  firstName: string,
  lastName: string,
  phone: string,
  referralCode?: string,
  countryCode?: string,
  detectedCountryInfo?: any,
): Promise<User> => {
  try {
    console.log("🚀 Starting registration process...")
    console.log("📝 Registration data:", { email, firstName, lastName, referralCode, countryCode, detectedCountryInfo })

    const { auth, db, isFirebaseReady } = await import("./firebase")

    if (!isFirebaseReady()) {
      throw new Error("Firebase services not ready")
    }

    if (!auth || !db) {
      throw new Error("Firebase services not available")
    }

    const normalizedReferralCode = referralCode?.trim().toUpperCase()
    const referrerDataPromise = normalizedReferralCode
      ? validateReferralCodeForRegistration(normalizedReferralCode)
      : Promise.resolve(null)
    const userCredentialPromise = createUserWithEmailAndPassword(auth, email, password)

    const [referrerData, userCredential] = await Promise.all([referrerDataPromise, userCredentialPromise])

    if (normalizedReferralCode && !referrerData) {
      // User created but invalid referral - delete user and throw error
      await userCredential.user.delete()
      throw new Error("Invalid referral code. Please check and try again.")
    }

    const firebaseUser = userCredential.user
    console.log("✅ User created in Firebase Auth:", firebaseUser.uid)

    const displayName = `${firstName} ${lastName}`
    const referralCodeForUser = generateReferralCode(firebaseUser.uid, email)
    const finalCountryCode = countryCode || "+1"

    const userData = {
      email,
      firstName,
      lastName,
      phone,
      countryCode: finalCountryCode,
      displayName,
      role: "user",
      createdAt: serverTimestamp(),
      referredBy: normalizedReferralCode || null,
      referralCode: referralCodeForUser,
      // Email starts UNVERIFIED — the verification mail goes out via Resend
      // (POST /api/auth/send-verification) right after signup, and the user
      // becomes verified only by clicking its link (POST /api/auth/verify-email).
      // Firebase's own verification mail is not used: its console refuses
      // template updates for this project and still mails from
      // noreply@vexa-a7d64.firebaseapp.com.
      emailVerified: false,
      isActive: true,
      accountStatus: "active",
      twoFactorEnabled: false,
      registrationStep: "completed",
      activatedAt: serverTimestamp(),
      detectedCountry: detectedCountryInfo?.countryCode || null,
      detectedCity: detectedCountryInfo?.city || null,
      detectedRegion: detectedCountryInfo?.region || null,
      ipAddress: detectedCountryInfo?.ip || null,
      timezone: detectedCountryInfo?.timezone || null,
      registrationSource: "web",
      updatedAt: serverTimestamp(),
    }

    await Promise.all([
      updateProfile(firebaseUser, { displayName }),
      setDoc(doc(db, "users", firebaseUser.uid), userData),
    ])

    console.log("✅ User document created in Firestore - account fully activated")

    if (normalizedReferralCode && referrerData) {
      try {
        await registerReferralForUser({
          userId: firebaseUser.uid,
          email,
          displayName,
          referralCode: normalizedReferralCode,
        })
      } catch (referralError: any) {
        console.error("⚠️ Error creating referral relationship:", referralError)
        await Promise.allSettled([deleteDoc(doc(db, "users", firebaseUser.uid)), firebaseUser.delete()])
        throw new Error(referralError?.message || "Failed to register referral relationship")
      }
    }

    // Account created unverified — the register page sends the Resend
    // verification mail right after this returns (POST /api/auth/send-verification).
    console.log("✅ Account created — verification email is sent by the register page")

    // User stays logged in after registration
    console.log("✅ User stays logged in after registration")

    return {
      id: firebaseUser.uid,
      uid: firebaseUser.uid,
      email: firebaseUser.email || "",
      displayName,
      photoURL: firebaseUser.photoURL || null,
      firstName,
      lastName,
      phone,
      countryCode: finalCountryCode,
      role: "user",
      referralCode: referralCodeForUser,
      referredBy: normalizedReferralCode,
      emailVerified: false, // Unverified until the Resend link is clicked
      isActive: true, // Return as active
      accountStatus: "active", // Return as active
      twoFactorEnabled: false,
    }
  } catch (error: any) {
    console.error("❌ Error registering user:", error)

    if (error.code === "auth/email-already-in-use") {
      throw new Error("Email is already in use. Please use a different email or try logging in.")
    } else if (error.code === "auth/weak-password") {
      throw new Error("Password is too weak. Please use a stronger password.")
    } else if (error.code === "auth/invalid-email") {
      throw new Error("Invalid email address. Please check your email and try again.")
    } else {
      throw new Error(error.message || "Registration failed. Please try again.")
    }
  }
}

export const logout = async (): Promise<void> => {
  try {
    const { auth } = await import("./firebase")
    if (auth) {
      await signOut(auth)
    }

    if (typeof window !== "undefined") {
      try {
        const keys = Object.keys(localStorage)
        keys.forEach((key) => {
          if (key.startsWith("user_")) {
            localStorage.removeItem(key)
          }
        })
      } catch (error) {
        console.error("Error clearing cached data:", error)
      }
    }
  } catch (error) {
    console.error("Error logging out:", error)
    throw error
  }
}

// Helper function to generate referral code
const generateReferralCode = (userId: string, email: string): string => {
  // Generate 8 random alphanumeric characters (uppercase)
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // Excluding similar looking characters (I, O, 0, 1, L)
  let code = ""

  // Use a combination of userId hash and random for uniqueness
  const userIdHash = userId.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0)
  const seed = userIdHash + Date.now()

  // Generate 8 random characters
  for (let i = 0; i < 8; i++) {
    const randomIndex = Math.floor((Math.abs(Math.sin(seed + i) * 10000) * characters.length) % characters.length)
    code += characters[randomIndex]
  }

  return code
}

// Keep OTP functions for compatibility
export const initiateLogin = async (
  email: string,
  password: string,
): Promise<{ userId: string; requiresOTP: boolean; email: string }> => {
  const { user, requiresOTP } = await login(email, password)
  return {
    userId: user.id,
    requiresOTP,
    email: user.email,
  }
}

export const completeLogin = async (userId: string, otp: string): Promise<User> => {
  return await verifyEmailOtpAndCompleteLogin(userId, otp)
}

export const activateAccount = async (userId: string, email: string): Promise<void> => {
  try {
    console.log("🔓 Activating account for:", { userId, email })

    const { db } = await import("./firebase")

    if (!db) {
      throw new Error("Firebase db not available")
    }

    const userDoc = await getDoc(doc(db, "users", userId))

    if (!userDoc.exists()) {
      throw new Error("User not found")
    }

    const userData = userDoc.data()

    if (userData.email !== email) {
      throw new Error("Invalid activation link")
    }

    if (userData.isActive === true && userData.accountStatus === "active") {
      console.log("Account is already activated")
      return
    }

    await updateDoc(doc(db, "users", userId), {
      isActive: true,
      emailVerified: true,
      accountStatus: "active",
      activatedAt: serverTimestamp(),
      registrationStep: "completed",
      twoFactorRequired: true,
      updatedAt: serverTimestamp(),
    })

    console.log("✅ Account activated successfully")
  } catch (error) {
    console.error("Error activating account:", error)
    throw error
  }
}

export const resetPassword = async (email: string): Promise<void> => {
  try {
    const { auth } = await import("./firebase")

    if (!auth) {
      throw new Error("Firebase auth not available")
    }

    await sendPasswordResetEmail(auth, email)
  } catch (error: any) {
    console.error("Error resetting password:", error)

    if (error.code === "auth/user-not-found") {
      throw new Error("No account found with this email address.")
    } else if (error.code === "auth/invalid-email") {
      throw new Error("Invalid email address. Please check your email and try again.")
    } else {
      throw new Error(error.message || "Password reset failed. Please try again.")
    }
  }
}

export const getUserRole = async (userId: string): Promise<string> => {
  try {
    const { db } = await import("./firebase")

    if (!db) {
      return "user"
    }

    const userDoc = await getDoc(doc(db, "users", userId))

    if (!userDoc.exists()) {
      return "user"
    }

    const role = userDoc.data()?.role || "user"
    return role
  } catch (error) {
    console.error("Error getting user role:", error)
    return "user"
  }
}

export const isAuthenticated = (): boolean => {
  try {
    const { auth } = require("./firebase")
    return auth?.currentUser !== null
  } catch {
    return false
  }
}

export const getCurrentUser = (): User | null => {
  try {
    const { auth } = require("./firebase")
    const firebaseUser = auth?.currentUser

    if (!firebaseUser) {
      return null
    }

    return {
      id: firebaseUser.uid,
      email: firebaseUser.email || "",
      displayName: firebaseUser.displayName,
      emailVerified: firebaseUser.emailVerified,
    }
  } catch {
    return null
  }
}

// Resend OTP function
export const resendOTP = async (userId: string, email: string): Promise<void> => {
  try {
    console.log("🔄 Resending OTP for user:", userId)
    await generateAndSendEmailOtp(userId, email)
    console.log("✅ OTP resent successfully")
  } catch (error: any) {
    console.error("❌ Error resending OTP:", error)
    throw new Error(error.message || "Failed to resend OTP. Please try again.")
  }
}
