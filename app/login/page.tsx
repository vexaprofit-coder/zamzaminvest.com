"use client"

import type React from "react"
import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowRight, ClipboardPaste, Eye, EyeOff, Loader2, Lock, Mail, RefreshCw } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ZamzamLogo } from "@/components/zamzam-logo"
import { OtpSingleInput } from "@/components/otp-single-input"
import { GoogleSignInButton } from "@/components/google-sign-in-button"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { resendOTP } from "@/lib/auth"

const LAST_LOGIN_EMAIL_KEY = "zamzam:last-login-email"

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t } = useZamzamLanguage()
  const { user, loading: authLoading, signIn, signInWithGoogle, otpStep, pendingUserId, completeLogin } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [otp, setOtp] = useState("")
  const [otpLoading, setOtpLoading] = useState(false)
  const [otpNotice, setOtpNotice] = useState("")
  const [resendLoading, setResendLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  // Email-link auto-verify (?code=&uid=&email=): the uid comes from the link,
  // not from the OTP-step state, because no password was typed on this visit.
  const [autoOtpUid, setAutoOtpUid] = useState("")
  const autoVerifyTried = useRef(false)
  // (J) OTP auto-verify: guard against double submission while a
  // verification is already in flight (typing, paste, email-link and the
  // Verify button all funnel through verifyOtpCode).
  const otpVerifyingRef = useRef(false)
  const verifyOtpCode = useCallback(
    async (code: string, explicitId?: string) => {
      if (otpVerifyingRef.current) return
      if (!/^\d{6}$/.test(code.trim())) return
      otpVerifyingRef.current = true
      setError("")
      setOtpNotice("")
      setOtpLoading(true)
      try {
        await completeLogin(
          explicitId || pendingUserId || autoOtpUid || email.trim().toLowerCase(),
          code.trim(),
        )
        router.push("/dashboard")
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Invalid code. Please try again.")
        // Allow a retry: the user fixes a digit and the next auto-complete
        // (or the Verify button) submits again.
        otpVerifyingRef.current = false
      } finally {
        setOtpLoading(false)
      }
    },
    [completeLogin, pendingUserId, autoOtpUid, email, router],
  )
  const resetSuccess = searchParams.get("reset") === "success"
  const showOtpForm = otpStep || autoOtpUid !== ""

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

  // One-tap verify from the OTP email link (?code=123456&uid=...&email=...).
  // Runs once: fills the OTP form and submits it. On failure the form stays
  // open with the error so the user can type the code by hand instead.
  // NOTE: this is the ONLY place the dashboard is entered after an OTP —
  // the password step never publishes the user before the code passes
  // (see the OTP gate in lib/auth.ts + contexts/auth-context.tsx), so there
  // is no dashboard flash.
  useEffect(() => {
    if (authLoading || user || autoVerifyTried.current) return
    const code = searchParams.get("code")
    const uid = searchParams.get("uid")
    const linkEmail = searchParams.get("email")
    if (!code || !uid) return
    if (!/^\d{6}$/.test(code)) return
    autoVerifyTried.current = true
    if (linkEmail) setEmail(linkEmail)
    setAutoOtpUid(uid)
    setOtp(code)
    // Drop the code from the address bar once consumed.
    router.replace("/login", { scroll: false })
    // (J) Same guarded path as typed/pasted codes. The single input only
    // auto-submits from its own change/paste handlers, so setting the value
    // here cannot double-submit.
    verifyOtpCode(code, uid)
  }, [searchParams, authLoading, user, completeLogin, router, verifyOtpCode])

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
      // No OTP was required (48h window on a trusted device) — the auth
      // context published the user and the redirect effect takes over.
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

  const handleGoogleSignIn = async () => {
    setError("")
    setGoogleLoading(true)
    try {
      // Google users skip the email OTP entirely (see lib/auth.ts).
      await signInWithGoogle()
      router.push("/dashboard")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Google sign-in failed. Please try again.")
    } finally {
      setGoogleLoading(false)
    }
  }

  // (J) Verify button = fallback only. Typing/pasting all 6 digits
  // auto-submits via OtpSingleInput onComplete -> verifyOtpCode (same guarded
  // path, so a double-tap / Enter while verifying is a no-op).
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await verifyOtpCode(otp.trim())
  }

  const handlePasteCode = async () => {
    setOtpNotice("")
    try {
      const text = await navigator.clipboard.readText()
      // First standalone 6-digit sequence = the code, even if the clipboard
      // carries surrounding text; fall back to all digits found.
      const digits = text.match(/\d{6}/)?.[0] ?? text.replace(/\D/g, "").slice(0, 6)
      if (digits.length === 6) {
        setOtp(digits)
        // Fill + auto-submit through the same guarded path as typing.
        verifyOtpCode(digits)
      } else {
        setOtpNotice(t.auth.pasteEmpty)
      }
    } catch {
      // Clipboard permission denied/unavailable: hint at manual long-press
      // paste into the single input; the flow stays usable.
      setOtpNotice(t.auth.pasteFailed)
    }
  }

  const handleResendCode = async () => {
    const uid = pendingUserId || autoOtpUid
    const targetEmail = email.trim().toLowerCase()
    if (!uid || !targetEmail) return
    setResendLoading(true)
    setOtpNotice("")
    setError("")
    try {
      await resendOTP(uid, targetEmail)
      setOtp("")
      setOtpNotice(t.auth.codeResent)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to resend code. Please try again.")
    } finally {
      setResendLoading(false)
    }
  }

  // (E) No authLoading gate on the form: the login form is static and
  // renders immediately. The redirect-if-signed-in effect above still
  // waits for auth to resolve, so no dashboard flash.
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-6 sm:py-10">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full">
        <div className="mb-6 flex justify-center">
          <ZamzamLogo size="md" showText={true} />
        </div>
        {resetSuccess ? (
          <Alert className="mb-4 border-emerald-500/30 bg-emerald-500/10">
            <AlertDescription>{t.auth.resetSuccess}</AlertDescription>
          </Alert>
        ) : null}
        <Card className="rounded-3xl border border-border/70 bg-card/85 shadow-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">{t.auth.welcomeBack}</CardTitle>
            <CardDescription>{t.auth.loginSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            {showOtpForm ? (
              <form onSubmit={handleOtpSubmit} className="space-y-5">
                <Alert className="border-emerald-500/30 bg-emerald-500/10">
                  <AlertDescription>
                    {otpLoading && autoOtpUid ? t.auth.autoVerifying : t.auth.otpSent}
                  </AlertDescription>
                </Alert>
                <div>
                  <Label htmlFor="login-otp">{t.auth.otpLabel}</Label>
                  {/* Single input (owner request 2026-12-13): type or paste
                      the code in one box; 6 digits auto-verifies
                      (onComplete). The Verify button below stays as a
                      fallback, and the Paste button fills from clipboard. */}
                  <OtpSingleInput
                    id="login-otp"
                    value={otp}
                    onChange={setOtp}
                    onComplete={verifyOtpCode}
                    disabled={otpLoading}
                    className="mt-3"
                  />
                </div>
                {otpNotice ? (
                  <Alert className="border-emerald-500/30 bg-emerald-500/10">
                    <AlertDescription>{otpNotice}</AlertDescription>
                  </Alert>
                ) : null}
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
                  {otpLoading ? t.auth.verifying : t.auth.verifyLogin}
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="h-11 flex-1" onClick={handlePasteCode} disabled={otpLoading}>
                    <ClipboardPaste className="mr-2 h-4 w-4" />
                    {t.auth.pasteCode}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 flex-1"
                    onClick={handleResendCode}
                    disabled={otpLoading || resendLoading}
                  >
                    {resendLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                    {t.auth.resendCode}
                  </Button>
                </div>
                <Button type="button" variant="ghost" className="w-full" onClick={() => window.location.reload()}>
                  {t.auth.backToPassword}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <GoogleSignInButton onClick={handleGoogleSignIn} loading={googleLoading} disabled={loading} />
                <div>
                  <Label htmlFor="login-email">{t.auth.emailLabel}</Label>
                  <div className="relative mt-2">
                    <Mail className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      className="h-12 border-2 bg-background ps-10 text-base"
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="login-password">{t.auth.passwordLabel}</Label>
                  <div className="relative mt-2">
                    <Lock className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.auth.passwordPlaceholder}
                      className="h-12 border-2 bg-background pe-12 ps-10 text-base"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute end-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                      aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="mt-2 text-end">
                    <Link href="/forgot-password" className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                      {t.auth.forgotPassword}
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
                  {loading ? t.auth.loggingIn : t.auth.loginButton}
                  <ArrowRight className="ms-2 h-4 w-4" />
                </Button>
              </form>
            )}

            <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
              {t.auth.newToZamzam}{" "}
              <Link href="/register" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                {t.auth.createAccount}
              </Link>
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              <Link href="/help/sign-in" className="inline-flex min-h-11 items-center underline underline-offset-4">{t.auth.needHelp}</Link>
            </p>

          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  )
}
