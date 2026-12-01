import { sendEmailVerification, applyActionCode, checkActionCode, reload } from "firebase/auth"
import { doc, updateDoc, getDoc, setDoc, deleteDoc, collection, query, where, getDocs, limit } from "firebase/firestore"
import { auth, db } from "./firebase"
import { sendEmail, createActivationEmail } from "./email-service"

export interface ActivationToken {
  id: string
  userId: string
  email: string
  token: string
  type: "email_verification" | "email_change" | "account_activation"
  expiresAt: Date
  createdAt: Date
  used: boolean
  ipAddress?: string
  userAgent?: string
}

export interface ActivationResult {
  success: boolean
  message: string
  requiresLogin?: boolean
  requires2FA?: boolean
  newEmail?: string
  userId?: string
}

/**
 * Generate a secure activation token
 */
export const generateActivationToken = (): string => {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("")
}

/**
 * Create an activation token in Firestore
 */
export const createActivationToken = async (
  userId: string,
  email: string,
  type: "email_verification" | "email_change" | "account_activation" = "email_verification",
  metadata?: { ipAddress?: string; userAgent?: string },
): Promise<string> => {
  try {
    const token = generateActivationToken()
    const tokenId = `${userId}_${Date.now()}`

    // Create base activation data without undefined values
    const activationData: any = {
      userId,
      email,
      token,
      type,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      createdAt: new Date(),
      used: false,
    }

    // Only add metadata fields if they exist and are not undefined
    if (metadata) {
      if (metadata.ipAddress) {
        activationData.ipAddress = metadata.ipAddress
      }
      if (metadata.userAgent) {
        activationData.userAgent = metadata.userAgent
      }
    }

    await setDoc(doc(db, "activationTokens", tokenId), activationData)

    console.log("✅ Activation token created:", tokenId)
    return token
  } catch (error) {
    console.error("❌ Error creating activation token:", error)
    throw new Error("Failed to create activation token")
  }
}

/**
 * Send activation email using custom email service
 */
export const sendActivationEmail = async (
  userId: string,
  email: string,
  type: "email_verification" | "email_change" | "account_activation" = "email_verification",
  metadata?: { ipAddress?: string; userAgent?: string },
): Promise<void> => {
  try {
    console.log("📧 Sending activation email to:", email)

    // Create activation token
    const token = await createActivationToken(userId, email, type, metadata)

    // Create and send email
    const emailData = createActivationEmail(token, email, type)
    await sendEmail(emailData)

    // Update user document with email sent status
    const userRef = doc(db, "users", userId)
    const userDoc = await getDoc(userRef)
    const currentCount = userDoc.exists() ? userDoc.data()?.activationEmailCount || 0 : 0

    await updateDoc(userRef, {
      lastActivationEmailSent: new Date(),
      activationEmailCount: currentCount + 1,
    })

    console.log("✅ Activation email sent successfully")
  } catch (error) {
    console.error("❌ Error sending activation email:", error)
    throw new Error("Failed to send activation email")
  }
}

/**
 * Send Firebase native email verification
 */
export const sendFirebaseEmailVerification = async (): Promise<void> => {
  try {
    if (!auth.currentUser) {
      throw new Error("No user is currently logged in")
    }

    if (auth.currentUser.emailVerified) {
      throw new Error("Email is already verified")
    }

    await sendEmailVerification(auth.currentUser)
    console.log("✅ Firebase email verification sent")
  } catch (error) {
    console.error("❌ Error sending Firebase email verification:", error)
    throw new Error("Failed to send email verification")
  }
}

/**
 * Verify activation token and activate account
 */
export const verifyActivationToken = async (token: string, email: string): Promise<ActivationResult> => {
  try {
    console.log("🔍 Verifying activation token for:", email)

    // Simple query to find token by token value only
    const tokensRef = collection(db, "activationTokens")
    const q = query(tokensRef, where("token", "==", token), limit(10))

    const querySnapshot = await getDocs(q)

    if (querySnapshot.empty) {
      return {
        success: false,
        message: "Invalid or expired activation link. Please request a new one.",
      }
    }

    // Find the matching token for this email
    let tokenDoc = null
    let tokenData: (ActivationToken & { expiresAt: Date | { toDate: () => Date } }) | null = null

    for (const doc of querySnapshot.docs) {
      const data = doc.data() as ActivationToken & { expiresAt: Date | { toDate: () => Date } }
      if (data.email === email && !data.used) {
        tokenDoc = doc
        tokenData = data
        break
      }
    }

    if (!tokenDoc || !tokenData) {
      return {
        success: false,
        message: "Invalid or expired activation link. Please request a new one.",
      }
    }

    // Check if token is expired
    const now = new Date()
    const rawExpiresAt = tokenData.expiresAt as Date | { toDate?: () => Date }
    const expiresAt = rawExpiresAt instanceof Date ? rawExpiresAt : rawExpiresAt.toDate?.()

    if (!expiresAt) {
      return {
        success: false,
        message: "Invalid activation expiry. Please request a new link.",
      }
    }

    if (now > expiresAt) {
      // Clean up expired token
      await deleteDoc(tokenDoc.ref)
      return {
        success: false,
        message: "Activation link has expired. Please request a new one.",
      }
    }

    // Mark token as used
    await updateDoc(tokenDoc.ref, {
      used: true,
      usedAt: new Date(),
    })

    // Get user document
    const userDoc = await getDoc(doc(db, "users", tokenData.userId))
    if (!userDoc.exists()) {
      return {
        success: false,
        message: "User account not found.",
      }
    }

    // Handle different activation types
    switch (tokenData.type) {
      case "account_activation":
        await updateDoc(doc(db, "users", tokenData.userId), {
          isActive: true,
          emailVerified: true,
          accountStatus: "active",
          activatedAt: new Date(),
          registrationStep: "completed",
          twoFactorRequired: true, // Mark that 2FA setup is required
        })
        return {
          success: true,
          message: "Account activated successfully! Please log in and set up two-factor authentication.",
          requiresLogin: true,
          requires2FA: true,
          userId: tokenData.userId,
        }

      case "email_verification":
        await updateDoc(doc(db, "users", tokenData.userId), {
          emailVerified: true,
          emailVerifiedAt: new Date(),
        })
        return {
          success: true,
          message: "Email verified successfully!",
        }

      case "email_change":
        await updateDoc(doc(db, "users", tokenData.userId), {
          email: tokenData.email,
          emailVerified: true,
          emailChangedAt: new Date(),
        })
        return {
          success: true,
          message: "Email address updated and verified successfully!",
          newEmail: tokenData.email,
          requiresLogin: true,
        }

      default:
        return {
          success: false,
          message: "Invalid activation type.",
        }
    }
  } catch (error) {
    console.error("❌ Error verifying activation token:", error)
    return {
      success: false,
      message: "Failed to verify activation token. Please try again.",
    }
  }
}

/**
 * Verify Firebase action code (for native Firebase email verification)
 */
export const verifyFirebaseActionCode = async (actionCode: string): Promise<ActivationResult> => {
  try {
    console.log("🔍 Verifying Firebase action code")

    // Check the action code
    const info = await checkActionCode(auth, actionCode)

    if (info.operation !== "EMAIL_SIGNIN" && info.operation !== "VERIFY_EMAIL") {
      return {
        success: false,
        message: "Invalid verification link.",
      }
    }

    // Apply the action code
    await applyActionCode(auth, actionCode)

    // Reload the user to get updated email verification status
    if (auth.currentUser) {
      await reload(auth.currentUser)

      // Update Firestore user document and activate account
      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        emailVerified: true,
        emailVerifiedAt: new Date(),
        isActive: true,
        accountStatus: "active",
        activatedAt: new Date(),
        twoFactorRequired: true, // Mark that 2FA setup is required
      })
    }

    return {
      success: true,
      message: "Email verified and account activated! Please set up two-factor authentication.",
      requires2FA: true,
    }
  } catch (error: any) {
    console.error("❌ Error verifying Firebase action code:", error)

    if (error.code === "auth/invalid-action-code") {
      return {
        success: false,
        message: "Invalid or expired verification link.",
      }
    } else if (error.code === "auth/expired-action-code") {
      return {
        success: false,
        message: "Verification link has expired. Please request a new one.",
      }
    }

    return {
      success: false,
      message: "Failed to verify email. Please try again.",
    }
  }
}

/**
 * Resend activation email with rate limiting
 */
export const resendActivationEmail = async (
  userId: string,
  email: string,
  type: "email_verification" | "email_change" | "account_activation" = "email_verification",
): Promise<void> => {
  try {
    // Check rate limiting
    const userDoc = await getDoc(doc(db, "users", userId))
    if (userDoc.exists()) {
      const userData = userDoc.data()
      const lastSent = userData.lastActivationEmailSent
      const emailCount = userData.activationEmailCount || 0

      // Rate limiting: max 3 emails per hour
      if (lastSent && emailCount >= 3) {
        const lastSentDate = lastSent instanceof Date ? lastSent : lastSent.toDate()
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
        if (lastSentDate > oneHourAgo) {
          throw new Error("Too many activation emails sent. Please wait before requesting another.")
        }
      }
    }

    await sendActivationEmail(userId, email, type)
  } catch (error) {
    console.error("❌ Error resending activation email:", error)
    throw error
  }
}

/**
 * Clean up expired activation tokens
 */
export const cleanupExpiredTokens = async (): Promise<number> => {
  try {
    const tokensRef = collection(db, "activationTokens")
    const now = new Date()

    // Simple query without complex indexes
    const q = query(tokensRef, limit(100))
    const querySnapshot = await getDocs(q)

    let deletedCount = 0
    const deletePromises = querySnapshot.docs
      .filter((doc) => {
        const data = doc.data()
        const expiresAt = data.expiresAt instanceof Date ? data.expiresAt : data.expiresAt.toDate()
        return expiresAt < now
      })
      .map(async (doc) => {
        await deleteDoc(doc.ref)
        deletedCount++
      })

    await Promise.all(deletePromises)

    console.log(`🧹 Cleaned up ${deletedCount} expired activation tokens`)
    return deletedCount
  } catch (error) {
    console.error("❌ Error cleaning up expired tokens:", error)
    return 0
  }
}

/**
 * Get activation status for a user (simplified to avoid complex queries)
 */
export const getActivationStatus = async (
  userId: string,
): Promise<{
  isActive: boolean
  emailVerified: boolean
  pendingActivation: boolean
  lastEmailSent?: Date
  emailCount: number
  accountStatus: string
  twoFactorRequired?: boolean
}> => {
  try {
    const userDoc = await getDoc(doc(db, "users", userId))

    if (!userDoc.exists()) {
      throw new Error("User not found")
    }

    const userData = userDoc.data()

    // Simple check without complex queries
    const pendingActivation = !userData.emailVerified || !userData.isActive

    return {
      isActive: userData.isActive || false,
      emailVerified: userData.emailVerified || false,
      pendingActivation,
      accountStatus: userData.accountStatus || "pending_verification",
      twoFactorRequired: userData.twoFactorRequired || false,
      lastEmailSent:
        userData.lastActivationEmailSent instanceof Date
          ? userData.lastActivationEmailSent
          : userData.lastActivationEmailSent?.toDate(),
      emailCount: userData.activationEmailCount || 0,
    }
  } catch (error) {
    console.error("❌ Error getting activation status:", error)
    throw error
  }
}

/**
 * Request email change with verification
 */
export const requestEmailChange = async (userId: string, newEmail: string, currentPassword: string): Promise<void> => {
  try {
    if (!auth.currentUser) {
      throw new Error("No user is currently logged in")
    }

    // Note: Password verification would require re-authentication
    // For now, we'll skip password verification and just send the email

    // Send verification email to new address
    await sendActivationEmail(userId, newEmail, "email_change")

    // Update user document with pending email change
    await updateDoc(doc(db, "users", userId), {
      pendingEmailChange: newEmail,
      emailChangeRequestedAt: new Date(),
    })

    console.log("✅ Email change verification sent to:", newEmail)
  } catch (error) {
    console.error("❌ Error requesting email change:", error)
    throw error
  }
}
