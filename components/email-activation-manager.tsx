"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Mail, CheckCircle, Clock, AlertTriangle, RefreshCw, Send, User } from "lucide-react"
import { getActivationStatus, requestEmailChange } from "@/lib/email-activation-service"
import { getCurrentUser } from "@/lib/auth"
import { useToast } from "@/components/ui/use-toast"

interface EmailActivationManagerProps {
  userId?: string
  onActivationComplete?: () => void
}

export default function EmailActivationManager({ userId, onActivationComplete }: EmailActivationManagerProps) {
  // (Q2) loading starts TRUE: the old code started false with status null,
  // so the first paint rendered the full card with status undefined —
  // "Account Status: Inactive", "Email Status: Unverified", Resend button
  // disabled — before the fetch landed and settled on "Verified & Active".
  // The card must never render a status it has not loaded yet.
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [status, setStatus] = useState<{
    isActive: boolean
    emailVerified: boolean
    pendingActivation: boolean
    lastEmailSent?: Date
    emailCount: number
  } | null>(null)
  const [newEmail, setNewEmail] = useState("")
  const [showEmailChange, setShowEmailChange] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const { toast } = useToast()

  const currentUser = getCurrentUser()
  const effectiveUserId = userId || currentUser?.id

  useEffect(() => {
    if (effectiveUserId) {
      loadActivationStatus()
    } else {
      // No signed-in user yet (parent redirects to /login) — stop the
      // skeleton instead of spinning forever.
      setLoading(false)
      setLoadError(true)
    }
  }, [effectiveUserId])

  const loadActivationStatus = async () => {
    if (!effectiveUserId) return

    try {
      setLoading(true)
      setLoadError(false)
      const activationStatus = await getActivationStatus(effectiveUserId)
      setStatus(activationStatus)
    } catch (error: any) {
      console.error("Error loading activation status:", error)
      toast({
        title: "Error",
        description: "Failed to load activation status. Please refresh the page.",
        variant: "destructive",
      })

      // (Q2) NEVER fabricate a status on error: the old code set
      // { isActive: false, emailVerified: false, … } here, which rendered
      // "Inactive / Unverified" as if it were the real status. Show the
      // error state with a retry instead; status stays null.
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  const handleResendActivation = async () => {
    if (!effectiveUserId || !currentUser?.email) return

    try {
      setLoading(true)
      // Resend verification via the server route (Resend mail) — NOT via
      // Firebase's built-in mail, whose console refuses template updates
      // for this project and still mails from noreply@vexa-a7d64.firebaseapp.com.
      const { auth } = await import("@/lib/firebase")
      const idToken = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!idToken) throw new Error("Session expired. Please log in again.")

      const res = await fetch("/api/auth/send-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || "Failed to send verification email")

      toast({
        title: "Email Sent",
        description: data?.message || "Activation email has been sent. Please check your inbox.",
      })

      await loadActivationStatus()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to send activation email",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleEmailChange = async () => {
    if (!effectiveUserId || !newEmail || !currentPassword) return

    try {
      setLoading(true)
      await requestEmailChange(effectiveUserId, newEmail, currentPassword)

      toast({
        title: "Verification Email Sent",
        description: `Please check ${newEmail} and click the verification link to complete the email change.`,
      })

      setShowEmailChange(false)
      setNewEmail("")
      setCurrentPassword("")
      await loadActivationStatus()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to request email change",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = () => {
    if (!status) return null

    if (status.emailVerified && status.isActive) {
      return (
        <Badge variant="default" className="bg-green-100 text-green-800 border-green-200">
          <CheckCircle className="w-3 h-3 mr-1" />
          Verified & Active
        </Badge>
      )
    } else if (status.emailVerified) {
      return (
        <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200">
          <CheckCircle className="w-3 h-3 mr-1" />
          Email Verified
        </Badge>
      )
    } else if (status.pendingActivation) {
      return (
        <Badge variant="outline" className="bg-emerald-100 text-emerald-800 border-emerald-200">
          <Clock className="w-3 h-3 mr-1" />
          Pending Verification
        </Badge>
      )
    } else {
      return (
        <Badge variant="destructive" className="bg-red-100 text-red-800 border-red-200">
          <AlertTriangle className="w-3 h-3 mr-1" />
          Not Verified
        </Badge>
      )
    }
  }

  const canResendEmail = () => {
    if (!status) return false

    // Allow resend if no email sent yet or if last email was sent more than 5 minutes ago
    if (!status.lastEmailSent) return true

    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000)
    return status.lastEmailSent < fiveMinutesAgo && status.emailCount < 3
  }

  // (Q2) Until the real status is known, show a skeleton — never the
  // status grid with a null status (which reads as Inactive/Unverified).
  if (loading && !status) {
    return (
      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <Skeleton className="h-6 w-44" />
          <Skeleton className="mt-2 h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton className="h-[62px] w-full rounded-lg" />
            <Skeleton className="h-[62px] w-full rounded-lg" />
            <Skeleton className="h-[62px] w-full rounded-lg" />
          </div>
          <Skeleton className="h-4 w-64" />
        </CardContent>
      </Card>
    )
  }

  if (loadError && !status) {
    return (
      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Mail className="w-5 h-5" />
            <span>Email Verification</span>
          </CardTitle>
          <CardDescription>Manage your email verification and activation status</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>Could not load your email verification status. Please try again.</AlertDescription>
          </Alert>
          <Button onClick={loadActivationStatus} disabled={loading} variant="outline">
            {loading ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
            Try again
          </Button>
        </CardContent>
      </Card>
    )
  }

  // Safety net: the status card below must never render with a null status.
  if (!status) return null

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center space-x-2">
                <Mail className="w-5 h-5" />
                <span>Email Verification</span>
              </CardTitle>
              <CardDescription>Manage your email verification and activation status</CardDescription>
            </div>
            {getStatusBadge()}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Current Status */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className={`w-3 h-3 rounded-full ${status?.isActive ? "bg-green-500" : "bg-red-500"}`} />
              <div>
                <p className="text-sm font-medium">Account Status</p>
                <p className="text-xs text-gray-600 dark:text-gray-400">{status?.isActive ? "Active" : "Inactive"}</p>
              </div>
            </div>

            <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className={`w-3 h-3 rounded-full ${status?.emailVerified ? "bg-green-500" : "bg-emerald-500"}`} />
              <div>
                <p className="text-sm font-medium">Email Status</p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  {status?.emailVerified ? "Verified" : "Unverified"}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className={`w-3 h-3 rounded-full ${status?.pendingActivation ? "bg-blue-500" : "bg-gray-400"}`} />
              <div>
                <p className="text-sm font-medium">Pending Actions</p>
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  {status?.pendingActivation ? "Check Email" : "None"}
                </p>
              </div>
            </div>
          </div>

          {/* Email Information */}
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <User className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium">Current Email:</span>
              <span className="text-sm text-gray-600 dark:text-gray-400">{currentUser?.email}</span>
            </div>

            {status?.lastEmailSent && (
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-gray-500" />
                <span className="text-sm font-medium">Last Email Sent:</span>
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {status.lastEmailSent.toLocaleString()}
                </span>
              </div>
            )}

            {status && status.emailCount > 0 && (
              <div className="flex items-center space-x-2">
                <Send className="w-4 h-4 text-gray-500" />
                <span className="text-sm font-medium">Emails Sent Today:</span>
                <span className="text-sm text-gray-600 dark:text-gray-400">{status.emailCount}/3</span>
              </div>
            )}
          </div>

          {/* Actions */}
          {!status?.emailVerified && (
            <div className="space-y-4">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Your email address is not verified. Please verify your email to access all features.
                </AlertDescription>
              </Alert>

              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  onClick={handleResendActivation}
                  disabled={loading || !canResendEmail()}
                  variant="default"
                  className="flex-1"
                >
                  {loading ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                  Resend Verification Email
                </Button>
              </div>

              {!canResendEmail() && (
                <p className="text-xs text-gray-500 text-center">
                  Please wait before requesting another email or you've reached the daily limit.
                </p>
              )}
            </div>
          )}

          {status?.emailVerified && (
            <Alert className="border-green-200 bg-green-50 dark:bg-green-900/20">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-700 dark:text-green-400">
                Your email address is verified and your account is active!
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Email Change Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Mail className="w-5 h-5" />
            <span>Change Email Address</span>
          </CardTitle>
          <CardDescription>Update your email address with verification</CardDescription>
        </CardHeader>
        <CardContent>
          {!showEmailChange ? (
            <Button onClick={() => setShowEmailChange(true)} variant="outline" className="w-full">
              <Mail className="w-4 h-4 mr-2" />
              Change Email Address
            </Button>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="newEmail">New Email Address</Label>
                <Input
                  id="newEmail"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Enter new email address"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="currentPassword">Current Password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                />
              </div>

              <div className="flex space-x-3">
                <Button
                  onClick={handleEmailChange}
                  disabled={loading || !newEmail || !currentPassword}
                  className="flex-1"
                >
                  {loading ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                  Send Verification
                </Button>

                <Button
                  onClick={() => {
                    setShowEmailChange(false)
                    setNewEmail("")
                    setCurrentPassword("")
                  }}
                  variant="outline"
                >
                  Cancel
                </Button>
              </div>

              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  A verification email will be sent to your new email address. You'll need to verify it to complete the
                  change.
                </AlertDescription>
              </Alert>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
