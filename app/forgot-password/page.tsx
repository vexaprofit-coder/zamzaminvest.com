"use client"

import type React from "react"
import { useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Mail, ArrowLeft, CheckCircle2, Loader2, MessageCircle } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ZamzamLogo } from "@/components/zamzam-logo"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"

export default function ForgotPasswordPage() {
  const { t } = useZamzamLanguage()
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess(false)

    try {
      setLoading(true)
      // Reset mail goes through the Resend route (branded Zamzam template) —
      // NOT Firebase's built-in mail, whose template still says vexaprofit.com.
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data.details || data.error || "Failed to send password reset email")
      }
      setSuccess(true)
    } catch (err: any) {
      setError(err.message || "Failed to send password reset email")
    } finally {
      setLoading(false)
    }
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
              <Mail className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <CardTitle className="text-2xl font-bold">{t.auth.forgotTitle}</CardTitle>
            <CardDescription>{t.auth.forgotSubtitle}</CardDescription>
          </CardHeader>
          <CardContent>
            {error ? (
              <Alert variant="destructive" className="mb-5">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            {success ? (
              <div className="space-y-5 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-5">
                  <h3 className="mb-2 text-lg font-semibold">{t.auth.resetSentTitle}</h3>
                  <p className="text-sm text-muted-foreground">{t.auth.resetSentBody}</p>
                </div>
                <div className="rounded-lg bg-muted p-4">
                  <div className="mb-2 flex items-center justify-center gap-2">
                    <MessageCircle className="h-4 w-4 text-muted-foreground" />
                    <h4 className="text-sm font-medium">{t.auth.needHelp}</h4>
                  </div>
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-2 font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t.auth.contactSupport}
                  </Link>
                </div>
                <Link href="/login">
                  <Button className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    {t.auth.goToLogin}
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <Label htmlFor="forgot-email">{t.auth.emailLabel}</Label>
                  <div className="relative mt-2">
                    <Mail className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t.auth.emailPlaceholder}
                      className="h-12 ps-10"
                      required
                      disabled={loading}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading || !email}
                  className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
                >
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {loading ? t.auth.sending : t.auth.sendResetLink}
                </Button>
              </form>
            )}

            <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
              {t.auth.rememberPassword}{" "}
              <Link href="/login" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                {t.auth.signInHere}
              </Link>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
