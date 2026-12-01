"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import {
  is2FAEnabled,
  getEnrolled2FAFactors,
  start2FAEnrollment,
  complete2FAEnrollment,
  disable2FA,
  cleanup2FA,
  is2FAAvailable,
} from "@/lib/2fa-service"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Shield, CheckCircle, XCircle, Smartphone, Loader2, AlertTriangle, Phone } from "lucide-react"

export default function TwoFactorSetup() {
  const { user } = useAuth()
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [enrolling, setEnrolling] = useState(false)
  const [disabling, setDisabling] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [phoneNumber, setPhoneNumber] = useState("")
  const [verificationId, setVerificationId] = useState("")
  const [verificationCode, setVerificationCode] = useState("")
  const [enrolledFactors, setEnrolledFactors] = useState<any[]>([])
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    checkTwoFactorStatus()

    return () => {
      cleanup2FA()
    }
  }, [user])

  const checkTwoFactorStatus = async () => {
    try {
      setLoading(true)
      setError("")

      // Check if 2FA is available
      const isAvailable = is2FAAvailable()
      setAvailable(isAvailable)

      if (!isAvailable || !user) {
        console.log("2FA not available or user not authenticated")
        setEnabled(false)
        setEnrolledFactors([])
        return
      }

      // Wait a bit for user to be fully loaded
      await new Promise((resolve) => setTimeout(resolve, 1000))

      const enabled = await is2FAEnabled()
      setEnabled(enabled)

      if (enabled) {
        const factors = await getEnrolled2FAFactors()
        setEnrolledFactors(factors)
      } else {
        setEnrolledFactors([])
      }
    } catch (err: any) {
      console.error("Error checking 2FA status:", err)
      setError("Unable to check 2FA status. Please try refreshing the page.")
      setEnabled(false)
      setEnrolledFactors([])
    } finally {
      setLoading(false)
    }
  }

  const handleStartEnrollment = async () => {
    try {
      setEnrolling(true)
      setError("")
      setSuccess("")

      if (!phoneNumber.trim()) {
        setError("Please enter a phone number")
        return
      }

      // Validate phone number format
      const phoneRegex = /^\+[1-9]\d{1,14}$/
      if (!phoneRegex.test(phoneNumber)) {
        setError("Please enter a valid phone number with country code (e.g., +1234567890)")
        return
      }

      if (!user) {
        setError("You must be logged in to enable 2FA")
        return
      }

      const id = await start2FAEnrollment(phoneNumber)
      setVerificationId(id)
      setVerifying(true)
      setSuccess("Verification code sent to your phone")
      toast.success("Verification code sent!")
    } catch (err: any) {
      console.error("Error starting 2FA enrollment:", err)
      setError(err.message || "Failed to start 2FA enrollment")
      toast.error("Failed to send verification code")
    } finally {
      setEnrolling(false)
    }
  }

  const handleCompleteEnrollment = async () => {
    try {
      setEnrolling(true)
      setError("")
      setSuccess("")

      if (!verificationCode.trim()) {
        setError("Please enter the verification code")
        return
      }

      if (verificationCode.length !== 6) {
        setError("Verification code must be 6 digits")
        return
      }

      if (!user) {
        setError("You must be logged in to enable 2FA")
        return
      }

      await complete2FAEnrollment(verificationId, verificationCode, "My Phone")

      setVerifying(false)
      setPhoneNumber("")
      setVerificationCode("")
      setVerificationId("")
      setSuccess("Two-factor authentication enabled successfully!")
      toast.success("2FA enabled successfully!")

      // Refresh status
      await checkTwoFactorStatus()
    } catch (err: any) {
      console.error("Error completing 2FA enrollment:", err)
      setError(err.message || "Failed to complete 2FA enrollment")
      toast.error("Failed to verify code")
    } finally {
      setEnrolling(false)
    }
  }

  const handleDisable2FA = async (factorUid?: string) => {
    try {
      if (
        !confirm("Are you sure you want to disable two-factor authentication? This will make your account less secure.")
      ) {
        return
      }

      setDisabling(true)
      setError("")
      setSuccess("")

      if (!user) {
        setError("You must be logged in to disable 2FA")
        return
      }

      await disable2FA(factorUid)
      setSuccess("Two-factor authentication disabled successfully")
      toast.success("2FA disabled successfully!")

      // Refresh status
      await checkTwoFactorStatus()
    } catch (err: any) {
      console.error("Error disabling 2FA:", err)
      setError(err.message || "Failed to disable 2FA")
      toast.error("Failed to disable 2FA")
    } finally {
      setDisabling(false)
    }
  }

  const handleCancel = () => {
    setVerifying(false)
    setPhoneNumber("")
    setVerificationCode("")
    setVerificationId("")
    setError("")
    setSuccess("")
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Two-Factor Authentication
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            <span>Loading 2FA status...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!available) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Two-Factor Authentication
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertTriangle className="w-4 h-4" />
            <AlertDescription>
              Two-factor authentication is not available. Please ensure you are logged in and try refreshing the page.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="w-5 h-5" />
          Two-Factor Authentication
        </CardTitle>
        <CardDescription>
          Add an extra layer of security to your account by requiring a verification code when you sign in.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Hidden reCAPTCHA container */}
        <div id="recaptcha-container"></div>

        {error && (
          <Alert className="border-red-200 bg-red-50 dark:bg-red-900/20">
            <AlertTriangle className="w-4 h-4" />
            <AlertDescription className="text-red-700 dark:text-red-400">{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="border-green-200 bg-green-50 dark:bg-green-900/20">
            <CheckCircle className="w-4 h-4" />
            <AlertDescription className="text-green-700 dark:text-green-400">{success}</AlertDescription>
          </Alert>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              {enabled ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : (
                <XCircle className="w-5 h-5 text-gray-400" />
              )}
              <span className="font-medium">Two-Factor Authentication</span>
            </div>
            <Badge variant={enabled ? "default" : "secondary"} className={enabled ? "bg-green-100 text-green-800" : ""}>
              {enabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>
        </div>

        {enabled ? (
          <div className="space-y-4">
            <Alert className="border-green-200 bg-green-50 dark:bg-green-900/20">
              <Shield className="w-4 h-4" />
              <AlertDescription className="text-green-700 dark:text-green-400">
                Your account is protected with two-factor authentication. You will need to enter a verification code
                when signing in.
              </AlertDescription>
            </Alert>

            {enrolledFactors.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Enrolled Devices</h4>
                {enrolledFactors.map((factor) => (
                  <div
                    key={factor.uid}
                    className="flex items-center justify-between p-3 border rounded-md bg-gray-50 dark:bg-gray-800"
                  >
                    <div className="flex items-center space-x-3">
                      <Smartphone className="w-5 h-5 text-blue-600" />
                      <div>
                        <div className="font-medium">{factor.displayName || "Phone"}</div>
                        <div className="text-xs text-gray-500">
                          Added on {new Date(factor.enrollmentTime).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDisable2FA(factor.uid)}
                      disabled={disabling}
                    >
                      {disabling ? (
                        <>
                          <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Removing...
                        </>
                      ) : (
                        "Remove"
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {enrolledFactors.length === 0 && (
              <Button variant="destructive" onClick={() => handleDisable2FA()} disabled={disabling} className="w-full">
                {disabling ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Disabling...
                  </>
                ) : (
                  "Disable Two-Factor Authentication"
                )}
              </Button>
            )}
          </div>
        ) : verifying ? (
          <div className="space-y-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">
              Enter the verification code sent to your phone number {phoneNumber}
            </div>

            <div className="space-y-2">
              <Label htmlFor="verificationCode">Verification Code</Label>
              <Input
                id="verificationCode"
                type="text"
                placeholder="Enter 6-digit code"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="text-center text-lg tracking-widest"
                maxLength={6}
              />
            </div>

            <div className="flex space-x-2">
              <Button
                onClick={handleCompleteEnrollment}
                disabled={enrolling || verificationCode.length !== 6}
                className="flex-1"
              >
                {enrolling ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verifying...
                  </>
                ) : (
                  "Verify & Enable"
                )}
              </Button>
              <Button variant="outline" onClick={handleCancel} disabled={enrolling}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">
              Add two-factor authentication to your account by verifying your phone number. You will receive a
              verification code via SMS when signing in.
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input
                id="phoneNumber"
                type="tel"
                placeholder="Enter your phone number (e.g. +1234567890)"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
              <div className="text-xs text-gray-500">Include your country code, e.g. +1 for US, +44 for UK, etc.</div>
            </div>

            <Button onClick={handleStartEnrollment} disabled={enrolling || !phoneNumber.trim()} className="w-full">
              {enrolling ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending Code...
                </>
              ) : (
                <>
                  <Phone className="w-4 h-4 mr-2" />
                  Enable 2FA with SMS
                </>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
