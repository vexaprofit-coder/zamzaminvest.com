import { doc, getDoc } from "firebase/firestore"
import { auth, db } from "./firebase"
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth"

// NOTE: Firebase's built-in verification mail (sendEmailVerification /
// applyActionCode) was REMOVED from this file on purpose: Firebase's
// console refuses template updates for project vexa-a7d64, so its mail
// still comes from noreply@vexa-a7d64.firebaseapp.com. Verification and
// email change now go through Resend server routes — POST
// /api/auth/send-verification + POST /api/auth/verify-email, and POST
// /api/auth/request-email-change (token in `email_tokens`, branded
// Zamzam templates). Links already sent from Firebase (oobCode) stop
// working; users re-request a link from Settings or the register page.
// The old client-side token functions (createActivationToken,
// sendActivationEmail, verifyActivationToken, resendActivationEmail)
// were deleted with the legacy mailers: no client code may flip
// emailVerified / email on its own — only the server verify route may.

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
 * Request an email change with verification (Resend token flow).
 *
 * The current password is verified first by re-authenticating the
 * signed-in Firebase user — a stale session alone can never move an
 * account to a new address. The server route then checks the fresh
 * auth_time, creates the token and mails the branded confirmation to
 * the NEW address; POST /api/auth/verify-email applies the change.
 */
export const requestEmailChange = async (userId: string, newEmail: string, currentPassword: string): Promise<void> => {
  try {
    if (!auth.currentUser) {
      throw new Error("No user is currently logged in")
    }

    const user = auth.currentUser
    if (!user.email) {
      throw new Error("User email not available")
    }

    // Re-authenticate with the current password — proves the requester
    // owns the account right now, not just an old session.
    const credential = EmailAuthProvider.credential(user.email, currentPassword)
    await reauthenticateWithCredential(user, credential)

    const idToken = await user.getIdToken(true)
    const res = await fetch("/api/auth/request-email-change", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, newEmail }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(data?.error || "Failed to request email change")
    }

    console.log("✅ Email change verification sent to:", newEmail)
  } catch (error: any) {
    console.error("❌ Error requesting email change:", error)

    if (error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
      throw new Error("Current password is incorrect")
    } else if (error.code === "auth/too-many-requests") {
      throw new Error("Too many attempts. Please wait and try again.")
    } else if (error.code === "auth/requires-recent-login") {
      throw new Error("Please log out and log back in before changing your email")
    } else {
      throw new Error(error.message || "Failed to request email change")
    }
  }
}
