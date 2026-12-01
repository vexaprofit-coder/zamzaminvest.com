"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Shield, Phone, CheckCircle, AlertTriangle, RefreshCw, ArrowRight } from "lucide-react"
import { start2FAEnrollment, complete2FAEnrollment, is2FAEnabled } from "@/lib/2fa-service"
import { useToast } from "@/components/ui/use-toast"
import { useRouter } from "next/navigation"
import { doc, updateDoc } from "firebase/firestore"
import { db, auth } from "@/lib/firebase"

interface TwoFactorSetupRequiredProps {
  onSetupComplete?: () => void
  canSkip?: boolean
}

export default function TwoFactorSetupRequired({ onSetupComplete, canSkip = false }: TwoFactorSetupRequiredProps) {
  const [step, setStep] = useState<"phone" | "verify" | "complete">("phone")
  const [phoneNumber, setPhoneNumber] = useState("")
  const [verificationId, setVerificationId] = useState("")
  const [verificationCode, setVerificationCode] = useState("")
  const [loading, setLoading] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const { toast } = useToast()
  const router = useRouter()
  useEffect(() => {
    let timer: NodeJS.Timeout
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000)
    }
    return () => clearTimeout(timer)
  }, [countdown])

  useEffect(() => {
    // Check if 2FA is already enabled
    const check2FA = async () => {
      if (auth.currentUser) {
        const enabled = await is2FAEnabled(auth.currentUser)
        if (enabled) {
          setStep("complete")
          if (onSetupComplete) {
            onSetupComplete()
          }
        }
      }
    }
    check2FA()
  }, [onSetupComplete])

  const handlePhoneSubmit = async () => {
    if (!phoneNumber || !auth.currentUser) return

    try {
      setLoading(true)
      const verificationId = await start2FAEnrollment(phoneNumber)
      setVerificationId(verificationId)
      setStep("verify")
      setCountdown(30)
      toast({
        title: "SMS Sent",
        description: "Please check your phone for the verification code.",
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to send SMS. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleVerificationSubmit = async () => {
    if (!verificationCode || !verificationId || !auth.currentUser) return

    try {
      setLoading(true)
      await complete2FAEnrollment(verificationId, verificationCode, "Primary Phone")

      // Update user document to mark 2FA as completed
      if (db) {
        await updateDoc(doc(db, "users", auth.currentUser.uid), {
          twoFactorEnabled: true,
          twoFactorRequired: false,
          twoFactorSetupCompletedAt: new Date(),
        })
      }

      setStep("complete")
      toast({
        title: "Success!",
        description: "Two-factor authentication has been enabled successfully.",
      })

      if (onSetupComplete) {
        onSetupComplete()
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Invalid verification code. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSkip = async () => {
    if (!canSkip || !auth.currentUser) return

    try {
      // Mark as skipped but still required for later
      if (db) {
        await updateDoc(doc(db, "users", auth.currentUser.uid), {
          twoFactorRequired: false,
          twoFactorSkippedAt: new Date(),
        })
      }

      toast({
        title: "2FA Setup Skipped",
        description: "You can enable 2FA later from your security settings.",
      })

      if (onSetupComplete) {
        onSetupComplete()
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to skip setup. Please try again.",
        variant: "destructive",
      })
    }
  }

  if (step === "complete") {
    return (
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <CardTitle className="text-2xl font-bold text-green-600">2FA Enabled!</CardTitle>
          <CardDescription>Your account is now secured with two-factor authentication</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <Alert className="border-green-200 bg-green-50 dark:bg-green-900/20">
            <Shield className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-700 dark:text-green-400">
              Your account security has been enhanced. You'll need your phone for future logins.
            </AlertDescription>
          </Alert>

          <Button onClick={() => router.push("/dashboard")} className="w-full">
            <ArrowRight className="w-4 h-4 mr-2" />
            Continue to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-900 dark:to-indigo-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-md backdrop-blur-lg bg-white/80 dark:bg-gray-900/80 border-white/20 shadow-2xl">
        <CardHeader className="text-center">
          <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-10 h-10 text-blue-500" />
          </div>
          <CardTitle className="text-2xl font-bold">Setup Two-Factor Authentication</CardTitle>
          <CardDescription>
            Secure your account with SMS verification. This is required for all new accounts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Two-factor authentication is mandatory for account security. Please complete the setup to continue.
            </AlertDescription>
          </Alert>

          {step === "phone" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    id="phone"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="pl-10"
                    placeholder="+1234567890"
                    required
                  />
                </div>
                <p className="text-xs text-gray-500">Include country code (e.g., +1 for US)</p>
              </div>

              <Button onClick={handlePhoneSubmit} disabled={loading || !phoneNumber} className="w-full">
                {loading ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Phone className="w-4 h-4 mr-2" />}
                Send Verification Code
              </Button>
            </div>
          )}

          {step === "verify" && (
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Verification code sent to <strong>{phoneNumber}</strong>
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="code">Verification Code</Label>
                <Input
                  id="code"
                  type="text"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  maxLength={6}
                  className="text-center text-lg tracking-widest"
                />
              </div>

              <Button
                onClick={handleVerificationSubmit}
                disabled={loading || verificationCode.length !== 6}
                className="w-full"
              >
                {loading ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4 mr-2" />
                )}
                Verify & Enable 2FA
              </Button>

              <div className="text-center">
                <Button
                  variant="ghost"
                  onClick={() => setStep("phone")}
                  disabled={loading}
                  className="text-sm text-gray-500"
                >
                  Change Phone Number
                </Button>
              </div>

              {countdown > 0 && <p className="text-xs text-center text-gray-500">Resend code in {countdown} seconds</p>}
            </div>
          )}

          {canSkip && step === "phone" && (
            <div className="pt-4 border-t">
              <Button onClick={handleSkip} variant="outline" className="w-full">
                Skip for Now
              </Button>
              <p className="text-xs text-center text-gray-500 mt-2">You can enable 2FA later from security settings</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
