"use client"

import { useState, useEffect } from "react"
import { send2FAVerificationCode, verify2FACode, cleanup2FA } from "@/lib/2fa-service"
import type { TwoFactorChallenge } from "@/lib/2fa-service"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Shield, ArrowLeft, RefreshCw } from "lucide-react"

interface TwoFactorVerificationProps {
  challenge: TwoFactorChallenge
  onSuccess: () => void
  onCancel: () => void
}

export default function TwoFactorVerification({ challenge, onSuccess, onCancel }: TwoFactorVerificationProps) {
  const [verificationCode, setVerificationCode] = useState("")
  const [verificationId, setVerificationId] = useState(challenge.verificationId || "")
  const [loading, setLoading] = useState(false)
  const [sendingCode, setSendingCode] = useState(false)
  const [error, setError] = useState("")
  const [countdown, setCountdown] = useState(0)

  useEffect(() => {
    // Send verification code on mount if not already sent
    if (!verificationId) {
      sendVerificationCode()
    }

    // Cleanup on unmount
    return () => {
      cleanup2FA()
    }
  }, [])

  useEffect(() => {
    // Countdown timer for resend button
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  const sendVerificationCode = async () => {
    try {
      setSendingCode(true)
      setError("")
      const id = await send2FAVerificationCode(challenge.resolver, challenge.selectedHint)
      setVerificationId(id)
      setCountdown(30) // 30 seconds cooldown for resend
    } catch (err: any) {
      console.error("Error sending verification code:", err)
      setError(err.message || "Failed to send verification code")
    } finally {
      setSendingCode(false)
    }
  }

  const handleVerify = async () => {
    if (!verificationCode) {
      setError("Please enter the verification code")
      return
    }

    try {
      setLoading(true)
      setError("")
      await verify2FACode(challenge.resolver, verificationId, verificationCode)
      onSuccess()
    } catch (err: any) {
      console.error("Error verifying code:", err)
      setError(err.message || "Invalid verification code")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto shadow-lg">
      <CardHeader className="space-y-1">
        <div className="flex items-center justify-center mb-4">
          <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
            <Shield className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
        </div>
        <CardTitle className="text-2xl font-bold text-center">Two-Factor Authentication</CardTitle>
        <CardDescription className="text-center">
          Enter the verification code sent to your phone to complete sign in
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <Alert className="border-red-200 bg-red-50 dark:bg-red-900/20">
            <AlertDescription className="text-red-700 dark:text-red-400">{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            A verification code has been sent to your phone number ending in{" "}
            {challenge.selectedHint.phoneNumber
              ? `****${challenge.selectedHint.phoneNumber.substring(challenge.selectedHint.phoneNumber.length - 4)}`
              : "your registered phone"}
          </div>

          <div className="space-y-1">
            <Input
              type="text"
              placeholder="Enter verification code"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
              className="text-center text-lg tracking-widest"
              maxLength={6}
            />
          </div>

          <div className="text-center">
            <Button
              variant="link"
              size="sm"
              onClick={sendVerificationCode}
              disabled={countdown > 0 || sendingCode}
              className="text-sm"
            >
              {sendingCode ? (
                <RefreshCw className="w-3 h-3 mr-2 animate-spin" />
              ) : countdown > 0 ? (
                `Resend code in ${countdown}s`
              ) : (
                "Resend code"
              )}
            </Button>
          </div>
        </div>

        <div id="recaptcha-container"></div>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="outline" onClick={onCancel} disabled={loading}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <Button onClick={handleVerify} disabled={loading || !verificationCode}>
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
              Verifying...
            </>
          ) : (
            "Verify"
          )}
        </Button>
      </CardFooter>
    </Card>
  )
}
