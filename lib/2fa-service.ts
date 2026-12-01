import {
  multiFactor,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  RecaptchaVerifier,
  getMultiFactorResolver,
  type MultiFactorError,
  type MultiFactorResolver,
  type User as FirebaseUser,
} from "firebase/auth"
import { doc, updateDoc, serverTimestamp } from "firebase/firestore"
import { auth, db } from "./firebase"

export interface TwoFactorSetup {
  phoneNumber: string
  verificationId: string
  verificationCode: string
}

export interface TwoFactorChallenge {
  resolver: MultiFactorResolver
  selectedHint: any
  verificationId: string
}

// Initialize reCAPTCHA verifier
let recaptchaVerifier: RecaptchaVerifier | null = null

export const getRecaptchaVerifier = (): RecaptchaVerifier => {
  if (!recaptchaVerifier) {
    recaptchaVerifier = new RecaptchaVerifier(auth!, "recaptcha-container", {
      size: "invisible",
      callback: () => {
        console.log("reCAPTCHA solved")
      },
      "expired-callback": () => {
        console.log("reCAPTCHA expired")
      },
    })
  }
  return recaptchaVerifier
}

// Helper function to get current Firebase user
const getCurrentFirebaseUser = (): FirebaseUser | null => {
  return auth?.currentUser || null
}

// Check if user has 2FA enabled
export const is2FAEnabled = async (user?: FirebaseUser | null): Promise<boolean> => {
  try {
    // Use the current user from auth if no user is provided
    const currentUser = user || getCurrentFirebaseUser()

    if (!currentUser) {
      console.log("No authenticated user found")
      return false
    }

    // Ensure we have a fresh user object
    await currentUser.reload()

    const multiFactorUser = multiFactor(currentUser)
    const enrolledFactors = multiFactorUser.enrolledFactors

    return enrolledFactors.length > 0
  } catch (error: any) {
    console.error("Error checking 2FA status:", error)
    // Return false instead of throwing to prevent UI crashes
    return false
  }
}

// Get enrolled 2FA factors
export const getEnrolled2FAFactors = async (user?: FirebaseUser | null) => {
  try {
    const currentUser = user || getCurrentFirebaseUser()

    if (!currentUser) {
      console.log("No authenticated user found")
      return []
    }

    // Ensure we have a fresh user object
    await currentUser.reload()

    const multiFactorUser = multiFactor(currentUser)
    return multiFactorUser.enrolledFactors.map((factor) => ({
      uid: factor.uid,
      displayName: factor.displayName,
      factorId: factor.factorId,
      enrollmentTime: factor.enrollmentTime,
    }))
  } catch (error) {
    console.error("Error getting 2FA factors:", error)
    return []
  }
}

// Start 2FA enrollment process
export const start2FAEnrollment = async (phoneNumber: string): Promise<string> => {
  try {
    const currentUser = getCurrentFirebaseUser()

    if (!currentUser) {
      throw new Error("No authenticated user found. Please log in again.")
    }

    // Ensure we have a fresh user object
    await currentUser.reload()

    const multiFactorUser = multiFactor(currentUser)
    const session = await multiFactorUser.getSession()

    const phoneInfoOptions = {
      phoneNumber,
      session,
    }

    const phoneAuthProvider = new PhoneAuthProvider(auth!)
    const verificationId = await phoneAuthProvider.verifyPhoneNumber(phoneInfoOptions, getRecaptchaVerifier())

    return verificationId
  } catch (error: any) {
    console.error("Error starting 2FA enrollment:", error)
    throw new Error(error.message || "Failed to start 2FA enrollment")
  }
}

// Complete 2FA enrollment
export const complete2FAEnrollment = async (
  verificationId: string,
  verificationCode: string,
  displayName?: string,
): Promise<void> => {
  try {
    const currentUser = getCurrentFirebaseUser()

    if (!currentUser) {
      throw new Error("No authenticated user found. Please log in again.")
    }

    // Ensure we have a fresh user object
    await currentUser.reload()

    const multiFactorUser = multiFactor(currentUser)
    const phoneCredential = PhoneAuthProvider.credential(verificationId, verificationCode)
    const multiFactorAssertion = PhoneMultiFactorGenerator.assertion(phoneCredential)

    await multiFactorUser.enroll(multiFactorAssertion, displayName || "Phone Number")

    // Update user document in Firestore
    if (db && currentUser.uid) {
      try {
        await updateDoc(doc(db, "users", currentUser.uid), {
          twoFactorEnabled: true,
          twoFactorEnabledAt: serverTimestamp(),
          twoFactorRequired: false, // Mark as completed
          updatedAt: serverTimestamp(),
        })
      } catch (firestoreError) {
        console.warn("Failed to update Firestore document:", firestoreError)
        // Don't throw here as the main 2FA operation succeeded
      }
    }

    console.log("2FA enrollment completed successfully")
  } catch (error: any) {
    console.error("Error completing 2FA enrollment:", error)
    throw new Error(error.message || "Failed to complete 2FA enrollment")
  }
}

// Disable 2FA
export const disable2FA = async (factorUid?: string): Promise<void> => {
  try {
    const currentUser = getCurrentFirebaseUser()

    if (!currentUser) {
      throw new Error("No authenticated user found. Please log in again.")
    }

    // Ensure we have a fresh user object
    await currentUser.reload()

    const multiFactorUser = multiFactor(currentUser)
    const enrolledFactors = multiFactorUser.enrolledFactors

    if (enrolledFactors.length === 0) {
      throw new Error("No 2FA factors enrolled")
    }

    // If no specific factor UID provided, disable the first one
    const factorToUnenroll = factorUid ? enrolledFactors.find((factor) => factor.uid === factorUid) : enrolledFactors[0]

    if (!factorToUnenroll) {
      throw new Error("2FA factor not found")
    }

    await multiFactorUser.unenroll(factorToUnenroll)

    // Update user document in Firestore
    if (db && currentUser.uid) {
      try {
        await updateDoc(doc(db, "users", currentUser.uid), {
          twoFactorEnabled: false,
          twoFactorDisabledAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      } catch (firestoreError) {
        console.warn("Failed to update Firestore document:", firestoreError)
        // Don't throw here as the main 2FA operation succeeded
      }
    }

    console.log("2FA disabled successfully")
  } catch (error: any) {
    console.error("Error disabling 2FA:", error)
    throw new Error(error.message || "Failed to disable 2FA")
  }
}

// Handle 2FA challenge during login
export const handle2FAChallenge = (error: MultiFactorError): TwoFactorChallenge => {
  try {
    const resolver = getMultiFactorResolver(auth!, error)
    const phoneHints = resolver.hints.filter((hint) => hint.factorId === PhoneMultiFactorGenerator.FACTOR_ID)

    if (phoneHints.length === 0) {
      throw new Error("No phone number enrolled for 2FA")
    }

    return {
      resolver,
      selectedHint: phoneHints[0],
      verificationId: "",
    }
  } catch (error: any) {
    console.error("Error handling 2FA challenge:", error)
    throw new Error(error.message || "Failed to handle 2FA challenge")
  }
}

// Send 2FA verification code during login
export const send2FAVerificationCode = async (resolver: MultiFactorResolver, hint: any): Promise<string> => {
  try {
    const phoneAuthProvider = new PhoneAuthProvider(auth!)
    const verificationId = await phoneAuthProvider.verifyPhoneNumber(
      {
        multiFactorHint: hint,
        session: resolver.session,
      },
      getRecaptchaVerifier(),
    )

    return verificationId
  } catch (error: any) {
    console.error("Error sending 2FA verification code:", error)
    throw new Error(error.message || "Failed to send verification code")
  }
}

// Verify 2FA code during login
export const verify2FACode = async (
  resolver: MultiFactorResolver,
  verificationId: string,
  verificationCode: string,
): Promise<void> => {
  try {
    const phoneCredential = PhoneAuthProvider.credential(verificationId, verificationCode)
    const multiFactorAssertion = PhoneMultiFactorGenerator.assertion(phoneCredential)

    await resolver.resolveSignIn(multiFactorAssertion)
    console.log("2FA verification completed successfully")
  } catch (error: any) {
    console.error("Error verifying 2FA code:", error)
    throw new Error(error.message || "Invalid verification code")
  }
}

// Clean up reCAPTCHA verifier
export const cleanup2FA = (): void => {
  if (recaptchaVerifier) {
    recaptchaVerifier.clear()
    recaptchaVerifier = null
  }
}

// Helper function to check if 2FA is available
export const is2FAAvailable = (): boolean => {
  try {
    return !!getCurrentFirebaseUser()
  } catch (error) {
    console.error("Error checking 2FA availability:", error)
    return false
  }
}
