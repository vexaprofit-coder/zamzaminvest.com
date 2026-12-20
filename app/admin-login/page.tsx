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
import { ThemeToggle } from "@/components/theme-toggle"
import "../admin/admin.css"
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
      } catch (err: any) {
        setError(err?.message?.includes("ADMIN_EMAILS") ? err.message : "Could not check PIN status. Please sign in again.")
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
      } catch (err: any) {
        await cancelAdminLoginGate()
        throw new Error(
          err?.message?.includes("ADMIN_EMAILS") ? err.message : "Could not check PIN status. Please try again.",
        )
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
      <div className="admin-login-shell flex min-h-screen items-center justify-center p-4">
        <div className="h-14 w-14 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600 dark:border-indigo-900 dark:border-t-indigo-400"></div>
      </div>
    )
  }

  const pinLocked = pinLockedUntil !== null && new Date(pinLockedUntil).getTime() > Date.now()

  return (
    <div className="admin-login-shell relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute end-4 top-4"><ThemeToggle /></div>
      <div className="adm-pop w-full max-w-md">
        <Card className="overflow-hidden rounded-[28px] border-2 border-indigo-200/80 bg-white/85 shadow-[0_36px_80px_-36px_rgba(79,70,229,0.55)] backdrop-blur-xl dark:border-indigo-500/30 dark:bg-slate-900/85">
          <CardHeader className="space-y-1 text-center">
            <div className="mb-3 flex justify-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-600 text-white shadow-xl shadow-violet-500/40"><Shield className="h-8 w-8" aria-hidden /></span>
            </div>
            <CardTitle className="bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent dark:from-indigo-300 dark:via-violet-300 dark:to-cyan-300">Admin Access</CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400">Secure login for administrative personnel only</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <Alert className="rounded-2xl border-2 border-rose-300/80 bg-rose-500/10 dark:border-rose-500/40">
                <AlertDescription className="font-medium text-rose-700 dark:text-rose-300">{error}</AlertDescription>
              </Alert>
            )}

            {showPinForm ? (
              <form onSubmit={handlePinSubmit} className="space-y-4">
                <Alert className="rounded-2xl border-2 border-indigo-300/80 bg-indigo-500/10 dark:border-indigo-500/40">
                  <AlertDescription className="font-medium text-indigo-800 dark:text-indigo-200">{t.adminPin.enterPin}</AlertDescription>
                </Alert>
                {pinLocked ? (
                  <Alert className="rounded-2xl border-2 border-amber-300/80 bg-amber-500/10 dark:border-amber-500/40">
                    <AlertDescription className="font-medium text-amber-800 dark:text-amber-200">
                      {t.adminPin.pinLocked} {new Date(pinLockedUntil as string).toLocaleTimeString()}
                    </AlertDescription>
                  </Alert>
                ) : null}
                <div className="space-y-2">
                  <Label htmlFor="admin-pin" className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {t.adminPin.title}
                  </Label>
                  <OtpInput value={pin} onChange={setPin} onComplete={setPin} disabled={pinLoading || pinLocked} className="mt-1" />
                </div>
                {pinNotice ? (
                  <Alert className="rounded-2xl border-2 border-indigo-300/80 bg-indigo-500/10 dark:border-indigo-500/40">
                    <AlertDescription className="font-medium text-indigo-800 dark:text-indigo-200">{pinNotice}</AlertDescription>
                  </Alert>
                ) : null}
                <Button
                  type="submit"
                  disabled={pinLoading || pinLocked || pin.length < 6}
                  className="h-[52px] w-full rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-base font-bold text-white shadow-lg shadow-violet-500/35 transition-all duration-300 hover:shadow-xl hover:brightness-110 disabled:opacity-60"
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
                  className="h-11 w-full rounded-2xl font-semibold text-slate-600 hover:bg-indigo-500/10 hover:text-indigo-700 dark:text-slate-300 dark:hover:text-indigo-300"
                  onClick={handleBackToPassword}
                  disabled={pinLoading}
                >
                  {t.adminPin.backToPassword}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Admin Email
                </Label>
                <div className="relative">
                  <Mail className="absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-indigo-500" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-13 h-[52px] ps-11 text-base font-medium"
                    placeholder="Enter your admin email"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-indigo-500" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-[52px] ps-11 pe-12 text-base font-medium"
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute end-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-indigo-500/10 hover:text-indigo-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="h-[52px] w-full rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-base font-bold text-white shadow-lg shadow-violet-500/35 transition-all duration-300 hover:shadow-xl hover:brightness-110 disabled:opacity-60"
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
              <Link href="/auth/forgot-password" className="text-sm font-semibold text-indigo-600 underline-offset-4 hover:underline dark:text-indigo-400">
                Forgot password?
              </Link>
            </div>

            <div className="mt-4 text-center text-[13px] leading-relaxed text-slate-400 dark:text-slate-500">
              <p>This area is restricted to authorized personnel only.</p>
              <p>Unauthorized access attempts will be logged and reported.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
