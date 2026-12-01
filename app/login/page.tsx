"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { motion } from "framer-motion"
import { AlertTriangle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ZamzamLogo } from "@/components/zamzam-logo"
import { useAuth } from "@/contexts/auth-context"

const LAST_LOGIN_EMAIL_KEY = "zamzam:last-login-email"

export default function LoginPage() {
  const router = useRouter()
  const { user, loading: authLoading, signIn, otpStep, pendingUserId, completeLogin } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [otp, setOtp] = useState("")
  const [otpLoading, setOtpLoading] = useState(false)

  useEffect(() => {
    try {
      const last = window.localStorage.getItem(LAST_LOGIN_EMAIL_KEY)
      if (last) setEmail(last)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    if (!authLoading && user) router.push("/dashboard")
  }, [user, authLoading, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const normalizedEmail = email.trim().toLowerCase()
      await signIn(normalizedEmail, password)
      try {
        window.localStorage.setItem(LAST_LOGIN_EMAIL_KEY, normalizedEmail)
      } catch {
        // ignore
      }
      router.push("/dashboard")
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Login failed"
      if (message === "OTP_REQUIRED") {
        // OTP step is now active — the form below switches to the OTP input.
        setError("")
      } else {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setOtpLoading(true)
    try {
      await completeLogin(pendingUserId || email.trim().toLowerCase(), otp.trim())
      router.push("/dashboard")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid code. Please try again.")
    } finally {
      setOtpLoading(false)
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-10">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full">
        <div className="mb-6 flex justify-center">
          <ZamzamLogo size="md" showText={true} />
        </div>
        <Card className="border border-border/70 bg-card/85 shadow-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Welcome back</CardTitle>
            <CardDescription>Log in to Zamzam Invest to manage your pooled investment.</CardDescription>
          </CardHeader>
          <CardContent>
            {otpStep ? (
              <form onSubmit={handleOtpSubmit} className="space-y-5">
                <Alert className="border-emerald-500/30 bg-emerald-500/10">
                  <AlertDescription>
                    A verification code was sent to your email. Enter it below to complete your login.
                  </AlertDescription>
                </Alert>
                <div>
                  <Label htmlFor="login-otp">Verification code</Label>
                  <Input
                    id="login-otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit code"
                    className="mt-2 h-12 text-center text-lg font-semibold tracking-[0.3em]"
                  />
                </div>
                {error ? (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                ) : null}
                <Button
                  type="submit"
                  disabled={otpLoading || otp.length < 6}
                  className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
                >
                  {otpLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Verify & log in
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => window.location.reload()}>
                  Back to password login
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <Label htmlFor="login-email">Email</Label>
                  <div className="relative mt-2">
                    <Mail className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-12 ps-10"
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="login-password">Password</Label>
                  <div className="relative mt-2">
                    <Lock className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your password"
                      className="h-12 pe-10 ps-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="mt-2 text-end">
                    <Link href="/forgot-password" className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                      Forgot password?
                    </Link>
                  </div>
                </div>
                {error ? (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                ) : null}
                <Button
                  type="submit"
                  disabled={loading}
                  className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
                >
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Log in
                  <ArrowRight className="ms-2 h-4 w-4" />
                </Button>
              </form>
            )}

            <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
              New to Zamzam Invest?{" "}
              <Link href="/register" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                Create an account
              </Link>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs leading-relaxed text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <p>
                Risk warning: the 20% figure is an expected / target return over 60 days, not a guarantee. Capital
                is locked for 60 days and at risk. Only invest money you can afford to lose.
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
