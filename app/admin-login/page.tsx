"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { signOut, type User as FirebaseUser } from "firebase/auth"
import { getDoc, doc } from "firebase/firestore"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Eye, EyeOff, Mail, Lock, ArrowRight, Shield, Loader2 } from "lucide-react"
import { logSecurityEvent } from "@/lib/security-service"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { OtpInput } from "@/components/otp-input"
import {
  cancelAdminLoginGate,
  getAdminPinStatus,
  initiateAdminLogin,
  isAdminPinVerified,
  setAdminPinVerified,
  setOtpGateActive,
  verifyAdminPin,
} from "@/lib/auth"

/**
 * Admin login — password + 6-digit PIN (2026-12-04, item G).
 * Admins do NOT use the email OTP flow (that is for users only). After the
 * password is accepted, the login gate holds the session unpublished until
 * the PIN verifies against the server-stored bcrypt hash. Bootstrap: if no
 * PIN hash exists yet, the password-only login is allowed once and the
 * admin is sent to Admin Settings > Security to set a PIN.
 */
export default function AdminLoginPage() {
  const router = useRouter()
  const { user, loading, refreshUser } = useAuth()
  const { t } = useZamzamLanguage()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  // PIN step (2026-12-04, item G): 6-box input with paste support
  // (OtpInput), 5 attempts then a 15-minute server-side lockout.
  const [showPinForm, setShowPinForm] = useState(false)
  const [pendingUid, setPendingUid] = useState("")
  const [pin, setPin] = useState("")
  const [pinLoading, setPinLoading] = useState(false)
  const [pinNotice, setPinNotice] = useState("")
  const [pinLockedUntil, setPinLockedUntil] = useState<string | null>(null)
  const navigatingRef = useRef(false)
  const restoredPinTried = useRef(false)

  const finalizeAdminSession = async (firebaseUser: FirebaseUser) => {
    const firestore = getFirebaseFirestore()
    const auth = getFirebaseAuth()
    if (!firestore || !auth) {
      throw new Error("Firebase services are not ready")
    }

    // Check if user has admin role
    const userDoc = await getDoc(doc(firestore, "users", firebaseUser.uid))

    if (!userDoc.exists()) {
      throw new Error("User not found")
    }

    const userData = userDoc.data()

    if (userData.role !== "admin") {
      await logSecurityEvent(firebaseUser.uid, firebaseUser.email || "", "suspicious_activity", {
        attemptedArea: "admin_panel",
        userRole: userData.role || "user",
      })

      throw new Error("You don't have permission to access the admin panel")
    }

    const token = await firebaseUser.getIdToken()
    const authResponse = await fetch("/api/admin/authorize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    if (!authResponse.ok) {
      await signOut(auth)
      throw new Error("Access denied: Admin authorization failed")
    }

    await logSecurityEvent(firebaseUser.uid, firebaseUser.email || "", "login", {
      success: true,
      isAdminLogin: true,
    })
  }

  // Already signed in (e.g. a restored session): only go straight to
  // /admin when the PIN was verified in this browser session. Otherwise
  // show the PIN form — the admin layout bounces PIN-less sessions here,
  // and this effect must not bounce them back (no redirect loop).
  useEffect(() => {
    if (loading || !user || user.role !== "admin" || navigatingRef.current) return
    const uid = user.uid || user.id || ""
    if (!uid) return
    if (isAdminPinVerified(uid)) {
      navigatingRef.current = true
      router.replace("/admin")
      return
    }
    if (restoredPinTried.current) return
    restoredPinTried.current = true
    void (async () => {
      try {
        const status = await getAdminPinStatus()
        if (status.lockedUntil && new Date(status.lockedUntil).getTime() > Date.now()) {
          setPinLockedUntil(status.lockedUntil)
        }
        setPendingUid(uid)
        if (status.hasPin) {
          setShowPinForm(true)
        } else {
          // No PIN yet — let the admin through once to set it.
          setAdminPinVerified(uid)
          setOtpGateActive(false)
          navigatingRef.current = true
          router.replace("/admin/settings")
        }
      } catch {
        setError("Could not check PIN status. Please sign in again.")
      }
    })()
  }, [loading, user, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!email || !password) {
      setError("Please fill in all fields")
      return
    }

    try {
      setIsLoading(true)
      const normalizedEmail = email.trim().toLowerCase()
      setEmail(normalizedEmail)

      // Password accepted — the login gate is now raised (inside
      // initiateAdminLogin) so the session stays unpublished until the
      // PIN step passes. Then check whether a PIN hash exists.
      const { userId } = await initiateAdminLogin(normalizedEmail, password)
      let status: { hasPin: boolean; lockedUntil: string | null }
      try {
        status = await getAdminPinStatus()
      } catch {
        await cancelAdminLoginGate()
        throw new Error("Could not check PIN status. Please try again.")
      }

      if (!status.hasPin) {
        // Bootstrap: no PIN set yet — allow this login once and send the
        // admin to Settings > Security to set a PIN.
        setAdminPinVerified(userId)
        setOtpGateActive(false)
        // The auth listener already fired while the login gate was raised,
        // so the user is still unpublished in context — re-publish it here
        // (same pattern as the user OTP login) or the admin layout sees no
        // user and bounces straight back to this page (login blink loop).
        await refreshUser()
        const auth = getFirebaseAuth()
        const firebaseUser = auth?.currentUser
        if (!firebaseUser) throw new Error("Login failed. Please try again.")
        await finalizeAdminSession(firebaseUser)
        navigatingRef.current = true
        router.replace("/admin/settings")
        return
      }

      if (status.lockedUntil && new Date(status.lockedUntil).getTime() > Date.now()) {
        setPinLockedUntil(status.lockedUntil)
      }
      setPendingUid(userId)
      setShowPinForm(true)
    } catch (err: any) {
      console.error("Admin login error:", err)

      // Handle specific error messages
      if (err.message.includes("password reset")) {
        setError(err.message)
      } else if (err.message.includes("permission") || err.message.includes("administrator")) {
        setError("Access denied: You don't have administrator privileges")
      } else if (
        err.code === "auth/user-not-found" ||
        err.code === "auth/wrong-password" ||
        err.code === "auth/invalid-credential"
      ) {
        setError("Invalid email or password")
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many failed login attempts. Please try again later")
      } else {
        setError(err.message || "Login failed. Please try again")
      }

      // Log failed admin login attempt
      try {
        await logSecurityEvent("unknown", email, "failed_login", {
          error: err.code || "unknown_error",
          reason: err.message || "Unknown error",
          isAdminLogin: true,
        })
      } catch (logError) {
        console.error("Failed to log security event:", logError)
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setPinNotice("")
    setPinLoading(true)
    try {
      await verifyAdminPin(pin.trim(), pendingUid)
      // Gate lowered by verifyAdminPin, but the auth listener already fired
      // while gated — re-publish the signed-in admin (see above) or the
      // admin layout bounces back to this page.
      await refreshUser()
      const auth = getFirebaseAuth()
      const firebaseUser = auth?.currentUser
      if (!firebaseUser) throw new Error("Login failed. Please try again.")
      await finalizeAdminSession(firebaseUser)
      navigatingRef.current = true
      router.replace("/admin")
    } catch (err: any) {
      const attemptsLeft = typeof err?.attemptsLeft === "number" ? err.attemptsLeft : null
      if (err?.lockedUntil) setPinLockedUntil(err.lockedUntil)
      if (attemptsLeft !== null && attemptsLeft > 0) {
        setPinNotice(`${attemptsLeft} ${t.adminPin.attemptsLeft}`)
      }
      setError(err instanceof Error ? err.message : "Incorrect PIN. Please try again.")
      setPin("")
    } finally {
      setPinLoading(false)
    }
  }

  const handleBackToPassword = async () => {
    await cancelAdminLoginGate()
    setShowPinForm(false)
    setPendingUid("")
    setPin("")
    setPinNotice("")
    setPinLockedUntil(null)
    setError("")
    setPassword("")
  }

  // Show loading if auth is still loading
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  const pinLocked = pinLockedUntil !== null && new Date(pinLockedUntil).getTime() > Date.now()

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card className="backdrop-blur-lg bg-white/10 border-white/20 shadow-2xl">
          <CardHeader className="space-y-1 text-center">
            <div className="flex justify-center mb-2">
              <Shield className="h-12 w-12 text-blue-400" />
            </div>
            <CardTitle className="text-3xl font-bold text-white">Admin Access</CardTitle>
            <CardDescription className="text-gray-300">Secure login for administrative personnel only</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <Alert className="border-red-800 bg-red-900/30">
                <AlertDescription className="text-red-300">{error}</AlertDescription>
              </Alert>
            )}

            {showPinForm ? (
              <form onSubmit={handlePinSubmit} className="space-y-4">
                <Alert className="border-blue-800 bg-blue-900/30">
                  <AlertDescription className="text-blue-200">{t.adminPin.enterPin}</AlertDescription>
                </Alert>
                {pinLocked ? (
                  <Alert className="border-amber-800 bg-amber-900/30">
                    <AlertDescription className="text-amber-200">
                      {t.adminPin.pinLocked} {new Date(pinLockedUntil as string).toLocaleTimeString()}
                    </AlertDescription>
                  </Alert>
                ) : null}
                <div className="space-y-2">
                  <Label htmlFor="admin-pin" className="text-sm font-medium text-gray-200">
                    {t.adminPin.title}
                  </Label>
                  <OtpInput value={pin} onChange={setPin} onComplete={setPin} disabled={pinLoading || pinLocked} className="mt-1" />
                </div>
                {pinNotice ? (
                  <Alert className="border-blue-800 bg-blue-900/30">
                    <AlertDescription className="text-blue-200">{pinNotice}</AlertDescription>
                  </Alert>
                ) : null}
                <Button
                  type="submit"
                  disabled={pinLoading || pinLocked || pin.length < 6}
                  className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-all duration-300"
                >
                  {pinLoading ? (
                    <div className="flex items-center justify-center space-x-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t.adminPin.verifying}</span>
                    </div>
                  ) : (
                    <span>{t.adminPin.verify}</span>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-gray-300 hover:text-white hover:bg-white/10"
                  onClick={handleBackToPassword}
                  disabled={pinLoading}
                >
                  {t.adminPin.backToPassword}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium text-gray-200">
                  Admin Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 h-12 bg-gray-800/50 border-gray-700 text-white focus:border-blue-500 focus:ring-blue-500"
                    placeholder="Enter your admin email"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium text-gray-200">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-12 h-12 bg-gray-800/50 border-gray-700 text-white focus:border-blue-500 focus:ring-blue-500"
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-gray-400 hover:text-gray-300 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-all duration-300"
              >
                {isLoading ? (
                  <div className="flex items-center justify-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Authenticating...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center space-x-2">
                    <span>Access Admin Panel</span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                )}
              </Button>
            </form>
            )}

            <div className="text-center">
              <Link href="/auth/forgot-password" className="text-sm text-blue-300 hover:text-blue-200 underline underline-offset-4">
                Forgot password?
              </Link>
            </div>

            <div className="text-center text-sm text-gray-400 mt-4">
              <p>This area is restricted to authorized personnel only.</p>
              <p>Unauthorized access attempts will be logged and reported.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
