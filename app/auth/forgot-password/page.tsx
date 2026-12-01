"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ArrowLeft, Mail, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
import Link from "next/link"
import { motion } from "framer-motion"

export default function ForgotPasswordPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setMessage(null)

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      })

      const data = await response.json()

      if (response.ok) {
        setMessage({
          type: "success",
          text: "✅ Password reset email sent successfully! Please check your inbox (and spam folder). The link expires in 1 hour.",
        })
        setEmail("")
      } else {
        setMessage({
          type: "error",
          text: data.details || data.error || "Failed to send password reset email. Please try again.",
        })
      }
    } catch (error: any) {
      setMessage({
        type: "error",
        text: "Network error. Please check your connection and try again.",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-white to-purple-100 p-6 relative overflow-hidden">
      {/* Subtle animated gradient orbs */}
      <div className="absolute w-72 h-72 bg-blue-200 rounded-full blur-3xl opacity-30 top-[-4rem] left-[-4rem] animate-pulse"></div>
      <div className="absolute w-72 h-72 bg-purple-200 rounded-full blur-3xl opacity-30 bottom-[-4rem] right-[-4rem] animate-pulse"></div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="w-full max-w-md"
      >
        <Card className="shadow-2xl backdrop-blur-lg bg-white/80 border border-white/40 rounded-2xl">
          <CardHeader className="text-center space-y-2">
            <Link href="/auth/login" className="inline-flex items-center justify-center text-sm text-blue-600 hover:text-blue-800 mb-1">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to Login
            </Link>

            <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Forgot your password?
            </CardTitle>
            <CardDescription className="text-gray-600">
              Enter your registered email to receive a secure password reset link.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <Label htmlFor="email" className="font-medium text-gray-700">
                  Email Address
                </Label>
                <div className="relative mt-1">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 focus:ring-2 focus:ring-blue-400"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              {message && (
                <Alert variant={message.type === "error" ? "destructive" : "default"} className="flex items-center gap-2">
                  {message.type === "success" ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-red-500" />
                  )}
                  <AlertDescription>{message.text}</AlertDescription>
                </Alert>
              )}

              <Button
                type="submit"
                disabled={isLoading || !email}
                className="w-full py-2.5 text-base bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-lg transition-all duration-300"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="animate-spin mr-2 h-5 w-5" />
                    Sending Reset Link...
                  </>
                ) : (
                  "Send Reset Link"
                )}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm text-gray-600">
              <p>Remembered your password?</p>
              <Link href="/auth/login" className="text-blue-600 hover:text-blue-800 font-medium">
                Sign in instead
              </Link>
            </div>

            <div className="mt-8 border-t pt-4 text-xs text-gray-500 text-center">
              <p>
                🔒 We never store passwords. Reset links are valid for 1 hour only.
              </p>
              <p className="mt-1">Need help? <Link href="/contact" className="text-blue-600 hover:underline">Contact Support</Link></p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
