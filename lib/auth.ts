import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  signInWithCustomToken,
  GoogleAuthProvider,
  signInWithPopup,
  getAdditionalUserInfo,
} from "firebase/auth"
import { deleteDoc, doc, setDoc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore"
import { generateAndSendEmailOtp } from "./otp-service"
import { getDeviceIdHash, isTrustedDevice } from "./device-trust"
import { resolveUserPhotoURL } from "./avatar"

// ---------------------------------------------------------------------------
// OTP gate + 48h trusted-device OTP window
// ---------------------------------------------------------------------------
// After a password login Firebase is briefly signed in while the OTP step is
// still pending. The auth listener (contexts/auth-context.tsx) must NOT
// publish the user during that window, or the login page would flash the
// dashboard before the OTP is entered. login() raises this gate the moment
// the password is accepted; verifyEmailOtpAndCompleteLogin() lowers it right
// before signing in with the custom token. The 48h trusted-device skip path and every
// failure path lower it too, so a stale gate can never strand a later
// sign-in (register / logout also clear it).
let otpGateActive = false
export const isOtpGateActive = () => otpGateActive
export const setOtpGateActive = (value: boolean) => {
  otpGateActive = value
}

/** OTP is required at most once per 48 hours after a successful
 *  verification, and only on a trusted device (owner decision
 *  2026-12-17: 48h + new device always gets a code). */
export const OTP_VERIFIED_WINDOW_MS = 48 * 60 * 60 * 1000
/** Client-side mirror of the server-recorded window (display only — the
 *  Firestore users/{uid}.otpVerifiedUntil field is the source of truth and
 *  is what login() checks before skipping the OTP). */
export const OTP_VERIFIED_UNTIL_STORAGE_KEY = "zamzam:otp-verified-until"

const toMillis = (value: unknown): number | null => {
  if (value === null || value === undefined) return null
  if (typeof value === "number") return value
  if (value instanceof Date) return value.getTime()
  const maybeTimestamp = value as { toDate?: unknown; seconds?: unknown }
  if (typeof maybeTimestamp.toDate === "function") {
    try {
      return (maybeTimestamp.toDate as () => Date)().getTime()
    } catch {
      return null
    }
  }
  if (typeof maybeTimestamp.seconds === "number") {
    return maybeTimestamp.seconds * 1000
  }
  return null
}

/**
 * Server-recorded OTP validity: users/{uid}.otpVerifiedUntil is written by
 * POST /api/verify-otp-server after a successful OTP (now + 48h) together with the trusted-device
 * hash. Older docs that only carry lastOtpVerifiedAt are treated as valid
 * for 48h from
 * that stamp. Returns null when no verification has ever been recorded.
 */
const otpVerifiedUntilMillis = (userData: Record<string, unknown> | null): number | null => {
  if (!userData) return null
  const until = toMillis(userData.otpVerifiedUntil)
  if (until !== null) return until
  const last = toMillis(userData.lastOtpVerifiedAt)
  if (last !== null) return last + OTP_VERIFIED_WINDOW_MS
  return null
}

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

    // Raise the OTP gate BEFORE signing in (2026-12-20 fix): the auth
    // listener fires the moment sign-in resolves, so raising the gate
    // after firebaseLogin() left a race where the user was published
    // and /dashboard flashed before the OTP screen. The catch below
    // lowers the gate again on any failure; the 48h trusted-device
    // skip path lowers it too.
    setOtpGateActive(true)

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

        if (userData.isBanned === true || userData.accountStatus === "banned") {
          await signOutUser()
          const banReason = String(userData.banReason || userData.bannedReason || "").trim()
          throw new Error(
            `Your account has been banned.${banReason ? ` Reason: ${banReason}.` : ""} Please email support@zamzaminvest.com to appeal.`,
          )
        }
        if (userData.accountStatus === "suspended") {
          await signOutUser()
          throw new Error("Your account has been suspended. Please email support@zamzaminvest.com for help.")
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

    // Build the user object once — both the skip path and the OTP path
    // return it (the OTP path with requiresOTP: true).
    const user: User = {
      id: firebaseUser.uid,
      uid: firebaseUser.uid,
      email: firebaseUser.email || "",
      displayName: firebaseUser.displayName,
      photoURL: resolveUserPhotoURL(userData, firebaseUser.photoURL),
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

    // OTP AT MOST ONCE PER 48 HOURS, TRUSTED DEVICE ONLY (2026-12-17):
    // the verify route records otpVerifiedUntil (now + 48h) and this
    // browser's device hash in trustedDevices after a successful OTP.
    // Inside the window AND on a trusted device the password alone is
    // enough. A new device/browser always gets a code, even inside the
    // window — that is where a stolen password would be used. Existing
    // users have no trustedDevices yet, so their first login after this
    // change asks for one code and then trusts the device.
    const verifiedUntil = otpVerifiedUntilMillis(userData)
    const deviceHash = await getDeviceIdHash()
    if (verifiedUntil !== null && verifiedUntil > Date.now() && isTrustedDevice(userData, deviceHash)) {
      console.log("✅ OTP verified within the last 48h on a trusted device (until", new Date(verifiedUntil).toISOString(), ") — skipping OTP")
      setOtpGateActive(false)
      return { user, requiresOTP: false }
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

    // Always sign out user and require OTP verification.
    // The OTP gate stays raised: the listener must keep the user unpublished
    // until the code is entered on the login page (no dashboard flash).
    await signOutUser()

    console.log("Login function returning:", { userId: user.id, requiresOTP: true })
    return { user, requiresOTP: true }
  } catch (error: any) {
    console.error("❌ Error logging in:", error)
    // Any failure after the password was accepted must lower the gate, or a
    // later sign-in in this session could be wrongly held back.
    setOtpGateActive(false)

    // Handle Firebase auth errors
    if (error.code === "auth/user-not-found" || error.code === "auth/wrong-password") {
      throw new Error("Invalid email or password. Please try again.")
    } else if (error.code === "auth/invalid-credential") {
      throw new Error("Invalid email or password. Please check your credentials and try again.")
    } else if (error.code === "auth/too-many-requests") {
      throw new Error("Too many failed login attempts. Please try again later.")
    } else if (error.code === "auth/user-disabled") {
      throw new Error("This account has been disabled. Please email support@zamzaminvest.com for help.")
    } else if (error.code === "auth/network-request-failed") {
      throw new Error("Network error. Please check your internet connection and try again.")
    } else {
      throw new Error(error.message || "Login failed. Please try again.")
    }
  }
}

/**
 * Admin password login — password + PIN (admin flow unchanged by the OTP policy).
 *
 * ADMIN LOGIN — PASSWORD + PIN (2026-12-04, item G; supersedes the
 * 2026-12-04 OTP version of this function).
 * /admin-login used to sign in with signInWithEmailAndPassword directly
 * and never asked for a second factor, so an admin account was protected
 * by password alone while every user account needed a code. Admins now
 * verify a 6-digit PIN after the password — the PIN is separate from the
 * email OTP flow (users keep OTP; admins use password + PIN). Only a
 * bcrypt hash of the PIN is stored, server-side in Firestore
 * (`admins/{uid}.pinHash`, written by POST /api/admin/pin/set) — the PIN
 * value itself is never written anywhere. The login gate (setOtpGateActive)
 * is raised before sign-in so the auth listener cannot publish the user
 * (and redirect to /admin) before the PIN step passes; verifyAdminPin()
 * lowers it on success. If no PIN hash exists yet (bootstrap), the
 * password-only login is allowed once and the admin is redirected to
 * Admin Settings > Security to set a PIN. After the gate lowers, the
 * login page must re-publish the user via the auth context's refreshUser()
 * — the listener already fired while gated and will not fire again, so
 * without it the admin layout sees no user and bounces to /admin-login
 * (the login blink loop).
 * The /api/admin/login custom-token fallback is kept: it repairs admin
 * accounts whose Auth password drifted out of sync.
 */
export const initiateAdminLogin = async (
  email: string,
  password: string,
): Promise<{ userId: string; email: string }> => {
  try {
    const { db, auth, isFirebaseReady } = await import("./firebase")

    if (!isFirebaseReady()) {
      throw new Error("Firebase services not ready")
    }
    if (!db || !auth) {
      throw new Error("Firebase services not available")
    }
    if (!email || !password) {
      throw new Error("Email and password are required.")
    }

    // Raise the login gate BEFORE signing in: the auth listener can fire
    // the moment sign-in resolves, and raising it after (old position)
    // left a race where the user was published before the PIN step.
    // The catch below lowers it again on any failure.
    setOtpGateActive(true)

    // Password sign-in, with the server repair fallback for accounts whose
    // Auth password drifted out of sync.
    let firebaseUser
    try {
      const credential = await signInWithEmailAndPassword(auth, email, password)
      firebaseUser = credential.user
    } catch (authError: any) {
      if (authError?.code !== "auth/invalid-credential" && authError?.code !== "auth/user-not-found") {
        throw authError
      }
      const fallbackResponse = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      const fallbackResult = await fallbackResponse.json().catch(() => null)
      if (!fallbackResponse.ok || !fallbackResult?.token) {
        if (fallbackResult?.requiresPasswordReset) {
          throw new Error("Admin account needs a password reset. Please use Forgot password once, then sign in again.")
        }
        throw authError
      }
      const session = await signInWithCustomToken(auth, fallbackResult.token)
      firebaseUser = session.user
    }

    // Must be an admin account (and not suspended). A read failure is
    // treated as "not found" rather than leaking rule internals.
    const userDoc = await getDoc(doc(db, "users", firebaseUser.uid)).catch(() => null)
    if (!userDoc || !userDoc.exists()) {
      await signOutUser()
      throw new Error("User account not found. Please contact support.")
    }
    const userData = userDoc.data()
    if (userData.accountStatus === "suspended") {
      await signOutUser()
      throw new Error("Your account has been suspended. Please email support@zamzaminvest.com for help.")
    }
    if (userData.role !== "admin") {
      await signOutUser()
      throw new Error("This account does not have administrator privileges.")
    }

    // No email OTP for admins (item G): password + PIN. The caller checks
    // the PIN status (GET /api/admin/pin/status) and shows the PIN form
    // when a hash exists, or lets the admin through once to set a PIN.
    return { userId: firebaseUser.uid, email: firebaseUser.email || email }
  } catch (error: any) {
    // Any failure after the password was accepted must lower the gate, or a
    // later sign-in in this session could be wrongly held back.
    setOtpGateActive(false)

    if (error.code === "auth/user-not-found" || error.code === "auth/wrong-password") {
      throw new Error("Invalid email or password. Please try again.")
    } else if (error.code === "auth/invalid-credential") {
      throw new Error("Invalid email or password. Please check your credentials and try again.")
    } else if (error.code === "auth/too-many-requests") {
      throw new Error("Too many failed login attempts. Please try again later.")
    } else if (error.code === "auth/user-disabled") {
      throw new Error("This account has been disabled. Please email support@zamzaminvest.com for help.")
    } else if (error.code === "auth/network-request-failed") {
      throw new Error("Network error. Please check your internet connection and try again.")
    } else {
      throw new Error(error.message || "Login failed. Please try again.")
    }
  }
}

// ---- Admin login PIN (2026-12-04, item G) ----
// Admin login is password + PIN (not the email OTP users get). The PIN
// value itself is NEVER stored anywhere: only a bcrypt hash lives in
// Firestore (`admins/{uid}.pinHash`, written server-side by POST
// /api/admin/pin/set). Comparison is server-side (bcrypt.compare, which
// is timing-safe); 5 wrong attempts lock the PIN for 15 minutes.
//
// The PIN session marker below means "this browser passed the PIN gate
// for this admin within the last 12h". logout() clears all `user_*`
// localStorage keys, which includes this marker. The admin layout
// redirects to /admin-login when the marker is missing, so a signed-in
// admin session alone is not enough to open /admin.
const ADMIN_PIN_MARKER_KEY = "user_admin_pin_verified"
const ADMIN_PIN_SESSION_MS = 12 * 60 * 60 * 1000

export const setAdminPinVerified = (uid: string): void => {
  try {
    localStorage.setItem(ADMIN_PIN_MARKER_KEY, JSON.stringify({ uid, at: Date.now() }))
  } catch {
    // Storage unavailable — the PIN will be asked again on next navigation.
  }
}

export const isAdminPinVerified = (uid: string): boolean => {
  try {
    const raw = localStorage.getItem(ADMIN_PIN_MARKER_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw) as { uid?: string; at?: number }
    return parsed.uid === uid && typeof parsed.at === "number" && Date.now() - parsed.at < ADMIN_PIN_SESSION_MS
  } catch {
    return false
  }
}

const getAdminIdToken = async (): Promise<string> => {
  const { auth } = await import("./firebase")
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
  if (!token) throw new Error("Admin authentication required")
  return token
}

/** Does this admin have a PIN hash stored yet? (Bootstrap: false until set.) */
export const getAdminPinStatus = async (): Promise<{ hasPin: boolean; lockedUntil: string | null }> => {
  const token = await getAdminIdToken()
  const response = await fetch("/api/admin/pin/status", {
    headers: { Authorization: `Bearer ${token}` },
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error || "Could not check PIN status")
  return { hasPin: Boolean(result?.hasPin), lockedUntil: result?.lockedUntil ?? null }
}

/**
 * Verify the 6-digit PIN against the server-stored bcrypt hash. On success
 * the PIN session marker is set and the login gate is lowered. On failure
 * the server message is thrown (wrong PIN / locked out with a time).
 */
export const verifyAdminPin = async (pin: string, uid: string): Promise<{ attemptsLeft: number | null }> => {
  const token = await getAdminIdToken()
  const response = await fetch("/api/admin/pin/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ pin }),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    const message = result?.error || "Incorrect PIN. Please try again."
    const error = new Error(message) as Error & { attemptsLeft?: number | null; lockedUntil?: string | null }
    error.attemptsLeft = typeof result?.attemptsLeft === "number" ? result.attemptsLeft : null
    error.lockedUntil = result?.lockedUntil ?? null
    throw error
  }
  setAdminPinVerified(uid)
  setOtpGateActive(false)
  return { attemptsLeft: null }
}

/** Back out of an admin login: sign out and lower the login gate. */
export const cancelAdminLoginGate = async (): Promise<void> => {
  setOtpGateActive(false)
  await signOutUser()
}

export const verifyEmailOtpAndCompleteLogin = async (userId: string, otp: string): Promise<User> => {
  try {
    console.log("🚀 Verifying OTP and completing login for user:", userId)

    // Use server-side OTP verification
    console.log("🔑 Using server-side OTP verification...")

    // The verify route trusts this device (hash only) on success, so the
    // next 48h of password logins on this browser skip the code.
    const deviceIdHash = await getDeviceIdHash()
    const response = await fetch("/api/verify-otp-server", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ userId, otp, deviceIdHash }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      console.error("❌ Server-side OTP verification failed:", errorData)
      throw new Error(errorData.error || "OTP verification failed")
    }

    const { token, user: userData } = await response.json()
    console.log("✅ Server-side OTP verification successful")

    // OTP passed — lower the gate BEFORE signing in, so the auth listener
    // can publish the user and the login page can go to /dashboard.
    setOtpGateActive(false)

    // Sign in with custom token
    const { auth } = await import("./firebase")
    if (!auth) {
      throw new Error("Firebase authentication service not available")
    }
    await signInWithCustomToken(auth, token)

    console.log("✅ Sign in with custom token successful")

    // Client-side mirror of the 48h window (display only — the Firestore
    // users/{uid}.otpVerifiedUntil written by the verify route is the source
    // of truth for the next login's OTP skip).
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          OTP_VERIFIED_UNTIL_STORAGE_KEY,
          String(Date.now() + OTP_VERIFIED_WINDOW_MS),
        )
      } catch {
        // ignore
      }
    }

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
  // A previous login attempt may have left the OTP gate raised (user closed
  // the tab mid-OTP). A fresh registration must not be held back by it.
  setOtpGateActive(false)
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
  setOtpGateActive(false)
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

/**
 * Continue with Google (2026-12-17). One tap: Firebase popup, then
 * POST /api/auth/google-profile creates the profile doc on first sign-in
 * (server-side, because Firestore rules rightly forbid the client from
 * writing emailVerified: true) or returns the existing one.
 *
 * - Google emails arrive pre-verified: NO verification email is sent.
 * - Google users skip the email OTP entirely (owner decision to confirm:
 *   Google already runs its own sign-in security; a code on top only adds
 *   friction and burns the 100/day email quota). Password users keep the
 *   48h trusted-device OTP rule above.
 * - Same email as an existing password account: Firebase throws
 *   auth/account-exists-with-different-credential (when "one account per
 *   email" is on) — surfaced as a clear "log in with your password first"
 *   message. If Firebase instead links/merges, the existing profile doc
 *   is reused and no second account is created.
 * - referralCode: from ?ref= / stored ref on the register page; only
 *   applied when the profile is first created.
 */
export const loginWithGoogle = async (
  referralCode?: string,
): Promise<{ user: User; isNewUser: boolean }> => {
  const { auth, isFirebaseReady } = await import("./firebase")
  if (!isFirebaseReady() || !auth) {
    throw new Error("Firebase services not ready")
  }
  // Hold the listener back until the profile doc exists, so a first-time
  // Google user is never published half-created (same gate as OTP login).
  setOtpGateActive(true)
  try {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: "select_account" })
    const credential = await signInWithPopup(auth, provider)
    const firebaseUser = credential.user
    const isNewAuthUser = getAdditionalUserInfo(credential)?.isNewUser === true

    const idToken = await firebaseUser.getIdToken()
    const response = await fetch("/api/auth/google-profile", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({
        referralCode: referralCode?.trim().toUpperCase() || undefined,
      }),
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result?.user) {
      await signOutUser().catch(() => undefined)
      throw new Error(result?.error || "Google sign-in failed. Please try again.")
    }

    setOtpGateActive(false)
    const u = result.user
    return {
      isNewUser: Boolean(result.isNewUser ?? isNewAuthUser),
      user: {
        id: u.id,
        uid: u.id,
        email: u.email || firebaseUser.email || "",
        displayName: u.displayName || firebaseUser.displayName,
        photoURL: resolveUserPhotoURL(u, firebaseUser.photoURL),
        role: u.role || "user",
        emailVerified: true,
        isActive: u.isActive !== false,
        firstName: u.firstName,
        lastName: u.lastName,
        phone: u.phone,
        countryCode: u.countryCode,
        referralCode: u.referralCode,
        referredBy: u.referredBy,
        twoFactorEnabled: u.twoFactorEnabled || false,
        accountStatus: u.accountStatus || "active",
      },
    }
  } catch (error: any) {
    setOtpGateActive(false)
    if (error?.code === "auth/account-exists-with-different-credential") {
      throw new Error(
        "An account with this email already exists. Please log in with your email and password first.",
      )
    }
    if (error?.code === "auth/popup-closed-by-user" || error?.code === "auth/cancelled-popup-request") {
      throw new Error("Google sign-in was cancelled.")
    }
    if (error?.code === "auth/popup-blocked") {
      throw new Error("Your browser blocked the Google sign-in popup. Please allow popups and try again.")
    }
    if (error?.code === "auth/operation-not-allowed") {
      throw new Error("Google sign-in is not enabled yet. Please use email and password.")
    }
    throw new Error(error?.message || "Google sign-in failed. Please try again.")
  }
}
