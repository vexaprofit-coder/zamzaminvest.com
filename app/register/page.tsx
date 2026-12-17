"use client"

import type React from "react"
import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ZamzamLogo } from "@/components/zamzam-logo"
import { GoogleSignInButton } from "@/components/google-sign-in-button"
import { useAuth } from "@/contexts/auth-context"
import { clearStoredRefCode, getStoredRefCode, storeRefCode } from "@/lib/referral-ref"

const GULF_COUNTRY_CODES = ["+971", "+966", "+974", "+965", "+968", "+973", "+92", "+91", "+880", "+1", "+44"]

function RegisterForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, loading: authLoading, signUp, signInWithGoogle } = useAuth()

  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [countryCode, setCountryCode] = useState("+971")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [referralCode, setReferralCode] = useState("")
  const [referralValid, setReferralValid] = useState<boolean | null>(null)
  const [checkingReferral, setCheckingReferral] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [verificationMailFailed, setVerificationMailFailed] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  // Guard so the referral-click is recorded exactly once per mount.
  const clickRecordedRef = useRef(false)

  useEffect(() => {
    const paramRef = searchParams.get("ref") || searchParams.get("referralCode") || ""
    // Fall back to the code stored by the draw share page (?ref= there is
    // persisted in localStorage) so credit survives navigation.
    const ref = paramRef || getStoredRefCode()
    if (paramRef) storeRefCode(paramRef)
    if (ref) {
      setReferralCode(ref.trim().toUpperCase())
      // Record the referral-link click (fire-and-forget; failures are
      // ignored — the click endpoint never blocks signup).
      if (paramRef && !clickRecordedRef.current) {
        clickRecordedRef.current = true
        fetch("/api/referrals/click", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: paramRef }),
        }).catch(() => undefined)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!authLoading && user) router.push("/dashboard")
  }, [user, authLoading, router])

  useEffect(() => {
    const code = referralCode.trim()
    if (!code) {
      setReferralValid(null)
      return
    }
    setCheckingReferral(true)
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/validate-referral-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ referralCode: code }),
        })
        const data = await res.json().catch(() => null)
        setReferralValid(res.ok && data?.valid !== false)
      } catch {
        setReferralValid(null)
      } finally {
        setCheckingReferral(false)
      }
    }, 600)
    return () => window.clearTimeout(timer)
  }, [referralCode])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (password.length < 8) {
      setError("Password must be at least 8 characters.")
      return
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }
    if (referralCode.trim() && referralValid === false) {
      setError("Please enter a valid referral code, or leave it empty.")
      return
    }

    setLoading(true)
    try {
      await signUp(
        email.trim().toLowerCase(),
        password,
        firstName.trim(),
        lastName.trim(),
        phone.trim() ? `${countryCode} ${phone.trim()}` : "",
        referralCode.trim().toUpperCase() || undefined,
        countryCode,
      )

      // Send the verification mail via Resend (NOT Firebase's built-in mail —
      // its console refuses template updates for this project). A failed send
      // must never fail the signup: the user can re-request the link from
      // Settings after logging in.
      try {
        const { auth } = await import("@/lib/firebase")
        const idToken = auth?.currentUser ? await auth.currentUser.getIdToken() : null
        if (!idToken) throw new Error("No session after signup")
        const res = await fetch("/api/auth/send-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        })
        if (!res.ok) throw new Error("Verification mail failed")
      } catch (mailError) {
        console.error("⚠️ Verification email could not be sent at signup:", mailError)
        setVerificationMailFailed(true)
      }

      // Signup done — the stored referral code has served its purpose.
      clearStoredRefCode()
      setSuccess(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setError("")
    setGoogleLoading(true)
    try {
      // First Google sign-in creates the account (email pre-verified, no
      // verification mail, no OTP); the referral code in the form / ?ref=
      // is carried over and applied on creation.
      await signInWithGoogle(referralCode.trim().toUpperCase() || undefined)
      clearStoredRefCode()
      router.push("/dashboard")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Google sign-in failed. Please try again.")
    } finally {
      setGoogleLoading(false)
    }
  }

  // (E) No authLoading gate on the form: the register form is static and
  // renders immediately. The redirect-if-signed-in effect above still
  // waits for auth to resolve, so no dashboard flash.
  if (success) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-10">
        <Card className="w-full border border-border/70 bg-card/85 shadow-xl">
          <CardHeader className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <CardTitle className="mt-3 text-2xl font-bold">Welcome to Zamzam Invest!</CardTitle>
            <CardDescription>
              Your account was created. Please check your email to verify your address, then log in and activate
              your account to start investing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {verificationMailFailed && (
              <Alert className="border-amber-200 bg-amber-50 text-left">
                <AlertDescription className="text-amber-700">
                  We could not send the verification email just now. Log in and request a new one from Settings.
                </AlertDescription>
              </Alert>
            )}
            <Button asChild className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
              <Link href="/login">Go to login</Link>
            </Button>
            <Button asChild variant="outline" className="h-11 w-full">
              <Link href="/activate-account">Activate my account</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-10">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full">
        <div className="mb-6 flex justify-center">
          <ZamzamLogo size="md" showText={true} />
        </div>
        <Card className="border border-border/70 bg-card/85 shadow-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Create your account</CardTitle>
            <CardDescription>
              Join Zamzam Invest — invest once in Zamzam Brothers, Dubai, and earn daily for 60 days.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <GoogleSignInButton onClick={handleGoogleSignIn} loading={googleLoading} disabled={loading} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="register-first-name">First name</Label>
                  <div className="relative mt-2">
                    <User className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="register-first-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First name"
                      className="h-11 ps-10"
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="register-last-name">Last name</Label>
                  <Input
                    id="register-last-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last name"
                    className="h-11"
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="register-email">Email</Label>
                <div className="relative mt-2">
                  <Mail className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-11 ps-10"
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="register-phone">Phone (optional)</Label>
                <div className="mt-2 flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="h-11 rounded-md border border-input bg-background px-2 text-sm"
                    aria-label="Country code"
                  >
                    {GULF_COUNTRY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1">
                    <Phone className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="register-phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="50 123 4567"
                      className="h-11 ps-10"
                    />
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="register-password">Password</Label>
                <div className="relative mt-2">
                  <Lock className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="h-11 pe-12 ps-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="register-confirm-password">Confirm password</Label>
                <div className="relative mt-2">
                  <Lock className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat your password"
                    className="h-11 ps-10"
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="register-referral">Referral code (optional)</Label>
                <div className="relative mt-2">
                  <Users className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="register-referral"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                    placeholder="e.g. ZAMZAM123"
                    className="h-11 font-mono ps-10"
                  />
                </div>
                {checkingReferral ? (
                  <p className="mt-2 text-xs text-muted-foreground">Checking referral code…</p>
                ) : referralCode.trim() && referralValid === true ? (
                  <p className="mt-2 flex items-center gap-1 text-xs text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Valid referral code.
                  </p>
                ) : referralCode.trim() && referralValid === false ? (
                  <p className="mt-2 flex items-center gap-1 text-xs text-destructive">
                    <AlertCircle className="h-3.5 w-3.5" /> Invalid referral code — check it or leave it empty.
                  </p>
                ) : null}
              </div>

              {error ? (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <Button
                type="submit"
                disabled={loading || (referralCode.trim() !== "" && referralValid === false)}
                className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Create account
                <ArrowRight className="ms-2 h-4 w-4" />
              </Button>
            </form>

            <div className="mt-6 grid grid-cols-3 gap-2 text-center text-[11px] text-muted-foreground">
              <span className="flex flex-col items-center gap-1 rounded-xl border border-border/60 bg-muted/20 p-2.5">
                <TrendingUp className="h-4 w-4 text-emerald-500" /> 60–120% target / 60 days
              </span>
              <span className="flex flex-col items-center gap-1 rounded-xl border border-border/60 bg-muted/20 p-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> USDT
              </span>
              <span className="flex flex-col items-center gap-1 rounded-xl border border-border/60 bg-muted/20 p-2.5">
                <Users className="h-4 w-4 text-emerald-500" /> Min 100 USDT
              </span>
            </div>

            <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                Log in
              </Link>
            </div>
            <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
              By creating an account you agree to the{" "}
              <Link href="/terms-of-service" className="underline">Terms of Service</Link>.
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  )
}
