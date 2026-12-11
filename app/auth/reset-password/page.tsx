"use client"

import type React from "react"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Eye, EyeOff, Lock, CheckCircle2, Loader2 } from "lucide-react"
import Link from "next/link"
import { ZamzamLogo } from "@/components/zamzam-logo"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"

function ResetPasswordContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t } = useZamzamLanguage()

  const [token, setToken] = useState("")
  const [email, setEmail] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const tokenParam = searchParams.get("token")
    const emailParam = searchParams.get("email")

    if (!tokenParam || !emailParam) {
      setError(t.auth.invalidLink)
      return
    }

    setToken(tokenParam)
    setEmail(emailParam)
  }, [searchParams, t])

  const validatePassword = (password: string) => {
    if (password.length < 8) {
      return t.auth.passwordTooShort
    }
    if (!/[A-Z]/.test(password)) {
      return t.auth.passwordNoUpper
    }
    if (!/[a-z]/.test(password)) {
      return t.auth.passwordNoLower
    }
    if (!/[0-9]/.test(password)) {
      return t.auth.passwordNoNumber
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    // Validation
    const passwordError = validatePassword(newPassword)
    if (passwordError) {
      setError(passwordError)
      return
    }

    if (newPassword !== confirmPassword) {
      setError(t.auth.passwordsNoMatch)
      return
    }

    setLoading(true)

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          email,
          newPassword,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to reset password")
      }

      setSuccess(true)

      // Redirect to login after 3 seconds
      setTimeout(() => {
        router.push("/login?reset=success")
      }, 3000)
    } catch (err: any) {
      setError(err.message || "Failed to reset password. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-10">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full">
          <div className="mb-6 flex justify-center">
            <ZamzamLogo size="md" showText={true} />
          </div>
          <Card className="border border-border/70 bg-card/85 shadow-xl">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              </div>
              <CardTitle className="text-2xl font-bold">{t.auth.resetDoneTitle}</CardTitle>
              <CardDescription>{t.auth.resetDoneBody}</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button
                onClick={() => router.push("/login")}
                className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
              >
                {t.auth.goToLogin}
              </Button>
            </CardContent>
          </Card>
        </motion.div>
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
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15">
              <Lock className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <CardTitle className="text-2xl font-bold">{t.auth.resetTitle}</CardTitle>
            <CardDescription>{t.auth.resetSubtitle}</CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium">{t.auth.emailLabel}</label>
                <Input type="email" value={email} disabled className="bg-muted" />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t.auth.newPassword}</label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t.auth.newPassword}
                    required
                    disabled={loading}
                    className="h-12 pe-12"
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
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t.auth.confirmPassword}</label>
                <Input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.auth.confirmPassword}
                  required
                  disabled={loading}
                  className="h-12"
                />
              </div>

              <div className="rounded-lg bg-muted p-3 text-xs">
                <p className="font-medium">{t.auth.passwordRulesTitle}</p>
                <ul className="mt-1 list-inside list-disc space-y-1 text-muted-foreground">
                  <li>{t.auth.ruleLength}</li>
                  <li>{t.auth.ruleCase}</li>
                  <li>{t.auth.ruleNumber}</li>
                </ul>
              </div>
            </CardContent>

            <CardFooter className="flex-col space-y-4">
              <Button
                type="submit"
                className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
                disabled={loading}
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {loading ? t.auth.resetting : t.auth.resetButton}
              </Button>

              <div className="text-center text-sm">
                <Link href="/login" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                  {t.auth.backToPassword}
                </Link>
              </div>
            </CardFooter>
          </form>
        </Card>
      </motion.div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  )
}
