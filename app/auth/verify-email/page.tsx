"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CheckCircle, XCircle, Loader2, Mail } from "lucide-react"
import { ZamzamLogo } from "@/components/zamzam-logo"

/**
 * /auth/verify-email — the landing page for Zamzam verification links
 * sent via Resend (POST /api/auth/send-verification).
 *
 * The token is validated SERVER-SIDE by POST /api/auth/verify-email
 * (Admin SDK): single-use, 24h expiry, email must match. This page
 * never marks anything verified itself.
 */
function VerifyEmailContent() {
  const searchParams = useSearchParams()
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading")
  const [message, setMessage] = useState("")
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const verify = async () => {
      const token = searchParams.get("token")
      const email = searchParams.get("email")

      if (!token || !email) {
        setStatus("error")
        setMessage("Invalid verification link. Please check your email for the correct link.")
        return
      }

      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, email: decodeURIComponent(email) }),
        })
        const data = await res.json().catch(() => ({}))

        if (!res.ok) {
          setStatus("error")
          setMessage(data?.error || "Verification failed. Please request a new link.")
          return
        }

        setStatus("success")
        setMessage(data?.message || "Email verified successfully!")
      } catch {
        setStatus("error")
        setMessage("Something went wrong. Please try again or request a new link.")
      }
    }

    verify()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-10">
      <div className="mb-6 flex justify-center">
        <ZamzamLogo size="md" showText={true} />
      </div>
      <Card className="w-full border border-border/70 bg-card/85 shadow-xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4">
            {status === "loading" && <Loader2 className="h-16 w-16 animate-spin text-emerald-500" />}
            {status === "success" && <CheckCircle className="h-16 w-16 text-green-600" />}
            {status === "error" && <XCircle className="h-16 w-16 text-red-600" />}
          </div>
          <CardTitle className="text-2xl font-bold">
            {status === "loading" && "Verifying your email..."}
            {status === "success" && "Email verified!"}
            {status === "error" && "Verification failed"}
          </CardTitle>
          <CardDescription>
            {status === "loading" && "Please wait while we verify your email address"}
            {status === "success" && "Welcome to Zamzam Invest! Your account is now ready."}
            {status === "error" && "There was a problem verifying your email address"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {message && (
            <Alert className={status === "error" ? "border-red-200 bg-red-50" : "border-green-200 bg-green-50"}>
              <AlertDescription className={status === "error" ? "text-red-700" : "text-green-700"}>
                {message}
              </AlertDescription>
            </Alert>
          )}

          {status === "success" && (
            <Button asChild className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
              <Link href="/login">Continue to login</Link>
            </Button>
          )}

          {status === "error" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-900/20">
                <div className="flex items-center space-x-2 text-emerald-800 dark:text-emerald-200">
                  <Mail className="h-4 w-4" />
                  <span className="font-semibold">Need a new link?</span>
                </div>
                <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">
                  Log in and request a new verification email from Settings, or register again with the same email.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" asChild>
                  <Link href="/register">Try again</Link>
                </Button>
                <Button asChild>
                  <Link href="/login">Back to login</Link>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  )
}
