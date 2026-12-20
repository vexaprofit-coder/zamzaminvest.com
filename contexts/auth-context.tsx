"use client"

import type React from "react"
import { createContext, useState, useEffect, useContext, type ReactNode, useRef } from "react"
import { login, initiateLogin, completeLogin, register, logout, activateAccount, isOtpGateActive, loginWithGoogle } from "@/lib/auth"
import type { User } from "@/lib/auth"
import { usePathname, useRouter } from "next/navigation"
import { useFirebase } from "@/components/firebase-provider"
import { resolveUserPhotoURL } from "@/lib/avatar"

interface AuthContextProps {
  user: User | null
  loading: boolean
  signIn: (email: string, password: string, otp?: string) => Promise<User>
  signUp: typeof register
  signInWithGoogle: (referralCode?: string) => Promise<User>
  signOut: (redirectTo?: string | null) => Promise<void>
  logout: (redirectTo?: string | null) => Promise<void>
  otpStep: boolean
  pendingUserId: string
  initiateLogin: typeof initiateLogin
  completeLogin: typeof completeLogin
  activateAccount: typeof activateAccount
  loggingOut: boolean
  isAdmin: () => boolean
  refreshUser: () => Promise<void>
  registerFirestoreListener: (unsubscribe: () => void) => () => void
  error: string | null
}

const AuthContext = createContext<AuthContextProps>({
  user: null,
  loading: true,
  signIn: async () => {
    throw new Error("signIn function not implemented")
  },
  signUp: async () => {
    throw new Error("signUp function not implemented")
  },
  signInWithGoogle: async () => {
    throw new Error("signInWithGoogle function not implemented")
  },
  signOut: async () => {
    throw new Error("signOut function not implemented")
  },
  logout: async () => {
    throw new Error("logout function not implemented")
  },
  otpStep: false,
  pendingUserId: "",
  initiateLogin: async () => {
    throw new Error("initiateLogin function not implemented")
  },
  completeLogin: async () => {
    throw new Error("completeLogin function not implemented")
  },
  activateAccount: async () => {
    throw new Error("activateAccount function not implemented")
  },
  loggingOut: false,
  isAdmin: () => false,
  refreshUser: async () => {
    throw new Error("refreshUser function not implemented")
  },
  registerFirestoreListener: () => {
    throw new Error("registerFirestoreListener function not implemented")
  },
  error: null,
})

interface AuthProviderProps {
  children: ReactNode
}

let authInitialized = false

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [otpStep, setOtpStep] = useState(false)
  const [pendingUserId, setPendingUserId] = useState("")
  const [loggingOut, setLoggingOut] = useState(false)
  const [firestoreListeners, setFirestoreListeners] = useState<(() => void)[]>([])
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const pathname = usePathname()
  const isMounted = useRef(true)
  const { isReady: firebaseReady, error: firebaseError } = useFirebase()

  // Handle component unmounting
  useEffect(() => {
    return () => {
      isMounted.current = false
    }
  }, [])

  const registerFirestoreListener = (unsubscribe: () => void) => {
    setFirestoreListeners((prev) => [...prev, unsubscribe])
    return unsubscribe
  }

  useEffect(() => {
    // Only run on client side and when Firebase is ready
    if (typeof window === "undefined") {
      setLoading(false)
      return
    }

    if (!firebaseReady) {
      console.log("⏳ Waiting for Firebase to be ready...")
      if (firebaseError) {
        setError(firebaseError)
        setLoading(false)
      }
      return
    }

    // Prevent multiple auth initializations
    if (authInitialized) {
      console.log("⚠️ Auth already initialized, skipping...")
      return
    }

    let unsubscribeAuth: (() => void) | undefined

    const initializeAuth = async () => {
      try {
        console.log("🔄 Initializing auth context...")
        setError(null)
        authInitialized = true

        // Import Firebase services
        const { auth, db, isFirebaseReady } = await import("@/lib/firebase")

        // Double-check if Firebase is ready
        if (!isFirebaseReady()) {
          console.log("⚠️ Firebase services not ready")
          setError("Firebase services not available")
          setLoading(false)
          authInitialized = false
          return
        }

        console.log("✅ Firebase services ready, setting up auth listener")

        // Import Firebase modules
        const { onAuthStateChanged } = await import("firebase/auth")
        const { doc, getDoc, updateDoc, serverTimestamp } = await import("firebase/firestore")

        // Set up auth listener with better error handling
        unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
          console.log("Auth state changed:", firebaseUser ? `User logged in: ${firebaseUser.email}` : "No user")

          if (!isMounted.current) return

          if (firebaseUser) {
            // OTP GATE: the password was accepted but the OTP step has not
            // passed yet (login() raises the gate). Do NOT publish the user
            // — the login page would redirect to /dashboard and flash it
            // before the code is entered. Loading still ends so the OTP
            // form on the login page can render.
            if (isOtpGateActive()) {
              console.log("⏳ OTP pending — holding user unpublished until the code is verified")
              if (isMounted.current) setLoading(false)
              return
            }

            try {
              const userDoc = await getDoc(doc(db, "users", firebaseUser.uid))
              if (userDoc.exists()) {
                const userData = userDoc.data()

                // Auto-activate if email is verified — LOCAL state only.
                // The Firestore flags are set server-side by
                // /api/auth/verify-email; the client must NOT write them
                // (security audit 2026-12-04: owner updates are allowlisted
                // and this write is denied by the rules, which threw here
                // and blocked login). Keep the local sync so the session
                // reflects Firebase's verified flag.
                if (firebaseUser.emailVerified && !userData.emailVerified) {
                  userData.emailVerified = true
                  userData.isActive = true
                  userData.accountStatus = "active"
                  userData.twoFactorRequired = true
                }

                // Check if account needs activation - be more lenient
                if (!userData.emailVerified && !firebaseUser.emailVerified) {
                  console.log("❌ Account needs email verification")
                  if (isMounted.current) setUser(null)
                  return
                }

                if (!userData.isActive && userData.accountStatus !== "active") {
                  console.log("❌ Account needs activation")
                  if (isMounted.current) setUser(null)
                  return
                }

                // Account is active, set user
                const user: User = {
                  id: firebaseUser.uid,
                  uid: firebaseUser.uid,
                  email: firebaseUser.email || "",
                  displayName: firebaseUser.displayName,
                  photoURL: resolveUserPhotoURL(userData, firebaseUser.photoURL),
                  role: userData.role || "user",
                  emailVerified: userData.emailVerified || firebaseUser.emailVerified,
                  isActive: userData.isActive,
                  firstName: userData.firstName,
                  lastName: userData.lastName,
                  phone: userData.phone,
                  referralCode: userData.referralCode,
                  referredBy: userData.referredBy,
                  twoFactorEnabled: userData.twoFactorEnabled || false,
                  accountStatus: userData.accountStatus,
                }

                // Re-check the gate after the async fetch: if a login
                // raised it while this callback was in flight, the OTP
                // step is pending and the user must stay unpublished.
                if (isOtpGateActive()) {
                  console.log("⏳ OTP pending (late gate) — holding user unpublished")
                  if (isMounted.current) setLoading(false)
                  return
                }

                console.log("✅ Setting authenticated user:", user.email)
                if (isMounted.current) {
                  setUser(user)
                  setError(null)
                }
              } else {
                console.log("❌ User document not found")
                if (isMounted.current) setUser(null)
              }
            } catch (error) {
              console.error("❌ Error fetching user data:", error)
              if (isMounted.current) {
                setError("Failed to load user data")
              }
            }
          } else {
            console.log("🔓 No Firebase user, clearing user state")
            if (isMounted.current) setUser(null)
          }

          if (isMounted.current) setLoading(false)
        })
      } catch (error) {
        console.error("Error initializing auth:", error)
        if (isMounted.current) {
          setError(error instanceof Error ? error.message : "Auth initialization failed")
          setLoading(false)
        }
        authInitialized = false
      }
    }

    // Start initialization
    initializeAuth()

    return () => {
      if (unsubscribeAuth) unsubscribeAuth()
      authInitialized = false

      // Clean up all Firestore listeners
      firestoreListeners.forEach((unsubscribe) => {
        if (typeof unsubscribe === "function") {
          try {
            unsubscribe()
          } catch (e) {
            console.error("Error unsubscribing:", e)
          }
        }
      })
    }
  }, [firebaseReady, firebaseError])

  // Logout transition ends only once the login screen is showing, so
  // AppShell keeps its single loading screen until then (no flash of
  // the dashboard with public chrome, no double screen).
  useEffect(() => {
    if (loggingOut && (pathname === "/login" || pathname === "/admin-login")) {
      setLoggingOut(false)
    }
  }, [loggingOut, pathname])

  const signIn = async (email: string, password: string, otp?: string): Promise<User> => {
    if (otp) {
      const authenticatedUser = await completeLogin(pendingUserId || email, otp)
      if (isMounted.current) {
        setUser(authenticatedUser)
        setOtpStep(false)
        setPendingUserId("")
      }
      return authenticatedUser
    } else {
      try {
        const result = await login(email, password)
        if (result.requiresOTP) {
          if (isMounted.current) {
            setOtpStep(true)
            setPendingUserId(result.user.id)
          }
          throw new Error("OTP_REQUIRED")
        }

        if (isMounted.current) setUser(result.user)
        return result.user
      } catch (error: any) {
        throw error
      }
    }
  }

  const signInWithGoogle = async (referralCode?: string): Promise<User> => {
    const { user: googleUser } = await loginWithGoogle(referralCode)
    if (isMounted.current) {
      setUser(googleUser)
      setOtpStep(false)
      setPendingUserId("")
    }
    return googleUser
  }

  const signOut = async (redirectTo: string | null = "/login") => {
    if (isMounted.current) setLoggingOut(true)
    try {
      if (firestoreListeners && firestoreListeners.length > 0) {
        firestoreListeners.forEach((unsubscribe) => {
          if (typeof unsubscribe === "function") {
            try {
              unsubscribe()
            } catch (e) {
              console.error("Error unsubscribing:", e)
            }
          }
        })
      }

      await logout()
      if (isMounted.current) setUser(null)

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
      // One clean transition: AppShell shows a single loading screen
      // while loggingOut, and this is the only redirect. Callers must
      // not push /login themselves (that double redirect, plus the
      // shell swapping to public chrome when user hit null, was the
      // logout double-screen flash). Admin passes null and routes to
      // /admin-login itself.
      if (redirectTo) router.replace(redirectTo)
    } catch (error) {
      console.error("Logout error:", error)
      if (isMounted.current) setLoggingOut(false)
      throw error
    }
  }

  const isAdmin = () => {
    return user?.role === "admin"
  }

  const refreshUser = async () => {
    try {
      const { auth, db, isFirebaseReady } = await import("@/lib/firebase")
      if (!isFirebaseReady() || !auth?.currentUser || !db) {
        return
      }

      await auth.currentUser.reload()
      const firebaseUser = auth.currentUser
      const { doc, getDoc } = await import("firebase/firestore")
      const userDoc = await getDoc(doc(db, "users", firebaseUser.uid))

      if (!userDoc.exists()) {
        if (isMounted.current) {
          setUser(null)
        }
        return
      }

      const userData = userDoc.data()
      const nextUser: User = {
        id: firebaseUser.uid,
        uid: firebaseUser.uid,
        email: firebaseUser.email || "",
        displayName: userData.displayName || firebaseUser.displayName,
        photoURL: resolveUserPhotoURL(userData, firebaseUser.photoURL),
        role: userData.role || "user",
        emailVerified: userData.emailVerified || firebaseUser.emailVerified,
        isActive: userData.isActive,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phone: userData.phone,
        referralCode: userData.referralCode,
        referredBy: userData.referredBy,
        twoFactorEnabled: userData.twoFactorEnabled || false,
        accountStatus: userData.accountStatus,
      }

      if (isMounted.current) {
        setUser(nextUser)
      }
    } catch (error) {
      console.error("Error refreshing user:", error)
    }
  }

  const value = {
    user,
    loading,
    signIn,
    signUp: register,
    signInWithGoogle,
    signOut,
    logout: signOut,
    otpStep,
    pendingUserId,
    initiateLogin,
    completeLogin,
    activateAccount,
    loggingOut,
    isAdmin,
    refreshUser,
    registerFirestoreListener,
    error,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
