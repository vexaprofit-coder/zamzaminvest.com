"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { signInWithCustomToken, signInWithEmailAndPassword, signOut, type User as FirebaseUser } from "firebase/auth"
import { getDoc, doc } from "firebase/firestore"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Eye, EyeOff, Mail, Lock, ArrowRight, Shield } from "lucide-react"
import { logSecurityEvent } from "@/lib/security-service"
import { useAuth } from "@/contexts/auth-context"

export default function AdminLoginPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [showPassword, setShowPassword] = useState(false)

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
    console.log("User data retrieved:", { role: userData.role, email: firebaseUser.email })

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

  // Check if user is already logged in and is admin
  useEffect(() => {
    console.log("Admin login page - Auth state:", { user: user?.email, role: user?.role, loading })

    if (!loading && user && user.role === "admin") {
      console.log("Admin user already logged in, redirecting to admin panel")
      router.replace("/admin")
    }
  }, [user, loading, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!email || !password) {
      setError("Please fill in all fields")
      return
    }

    try {
      setIsLoading(true)
      console.log("Starting admin login process")
      const normalizedEmail = email.trim().toLowerCase()
      setEmail(normalizedEmail)
      const auth = getFirebaseAuth()
      if (!auth) {
        throw new Error("Firebase authentication is not ready")
      }

      // Authenticate with Firebase
      let firebaseUser

      try {
        const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, password)
        firebaseUser = userCredential.user
        console.log("Firebase authentication successful, email verified:", firebaseUser.emailVerified)
      } catch (authError: any) {
        if (authError?.code !== "auth/invalid-credential" && authError?.code !== "auth/user-not-found") {
          throw authError
        }

        const fallbackResponse = await fetch("/api/admin/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: normalizedEmail,
            password,
          }),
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
        console.log("Admin login repaired through server-side auth sync")
      }

      await finalizeAdminSession(firebaseUser)
      console.log("Admin login successful, auth context should update automatically")

      // Let the auth context handle the redirect
      // The useEffect above will handle the redirect once the auth state updates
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

  // Show loading if auth is still loading
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-indigo-900 flex items-center justify-center p-4">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    )
  }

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
                    className="pl-10 pr-10 h-12 bg-gray-800/50 border-gray-700 text-white focus:border-blue-500 focus:ring-blue-500"
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300 transition-colors"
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
