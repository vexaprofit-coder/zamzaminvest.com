"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { ShieldX, ArrowLeft, MessageCircle, Clock, AlertTriangle, ExternalLink, Mail, User } from "lucide-react"
import { motion } from "framer-motion"

interface AccountBannedGuideProps {
  email: string
  banReason?: string
  banDate?: string
  bannedBy?: string
  banType?: "temporary" | "permanent" | "suspended"
  banExpiresAt?: string
  onBack: () => void
  onContactSupport?: () => void
}

export default function AccountBannedGuide({
  email,
  banReason = "Violation of terms of service",
  banDate,
  bannedBy = "Admin",
  banType = "suspended",
  banExpiresAt,
  onBack,
  onContactSupport,
}: AccountBannedGuideProps) {
  const [contactingSupport, setContactingSupport] = useState(false)

  const getBanTypeInfo = () => {
    switch (banType) {
      case "temporary":
        return {
          title: "Account Temporarily Suspended",
          color: "bg-emerald-500",
          icon: Clock,
          description: "Your account has been temporarily suspended and will be automatically reactivated.",
        }
      case "permanent":
        return {
          title: "Account Permanently Banned",
          color: "bg-red-500",
          icon: ShieldX,
          description: "Your account has been permanently banned from the platform.",
        }
      default:
        return {
          title: "Account Suspended",
          color: "bg-orange-500",
          icon: AlertTriangle,
          description: "Your account has been suspended pending review.",
        }
    }
  }

  const banInfo = getBanTypeInfo()
  const IconComponent = banInfo.icon

  const handleContactSupport = () => {
    setContactingSupport(true)
    // Telegram support link removed 2026-12-04 (Gamca: no off-site links
    // for now) — email support remains via the mailto button below.
    window.open("mailto:support@zamzaminvest.com", "_blank")
    if (onContactSupport) {
      onContactSupport()
    }
    setTimeout(() => setContactingSupport(false), 2000)
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Not specified"
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    } catch {
      return dateString
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 via-orange-50 to-emerald-50 dark:from-gray-900 dark:via-red-900 dark:to-orange-900 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-2xl"
      >
        <Card className="backdrop-blur-lg bg-white/90 dark:bg-gray-900/90 border-red-200 dark:border-red-800 shadow-2xl overflow-hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className={`absolute top-0 left-0 w-full h-1 ${banInfo.color}`}
          />

          <CardHeader className="text-center space-y-4">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.5, type: "spring" }}
              className={`flex items-center justify-center w-20 h-20 mx-auto mb-4 ${banInfo.color} rounded-full`}
            >
              <IconComponent className="w-10 h-10 text-white" />
            </motion.div>

            <div className="space-y-2">
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">{banInfo.title}</CardTitle>
              <p className="text-gray-600 dark:text-gray-400">{banInfo.description}</p>
            </div>

            <Badge variant="outline" className={`${banInfo.color} text-white border-transparent px-4 py-1`}>
              Status: {banType.charAt(0).toUpperCase() + banType.slice(1)}
            </Badge>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Account Information */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <User className="w-4 h-4" />
                Account Information
              </h3>
              <div className="grid grid-cols-1 gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Email:</span>
                  <span className="font-medium text-gray-900 dark:text-white">{email}</span>
                </div>
                {banDate && (
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Ban Date:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{formatDate(banDate)}</span>
                  </div>
                )}
                {banExpiresAt && banType === "temporary" && (
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Expires:</span>
                    <span className="font-medium text-green-600 dark:text-green-400">{formatDate(banExpiresAt)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Action By:</span>
                  <span className="font-medium text-gray-900 dark:text-white">{bannedBy}</span>
                </div>
              </div>
            </div>

            {/* Ban Reason */}
            <Alert className="border-red-200 bg-red-50 dark:bg-red-900/20">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-700 dark:text-red-400">
                <div className="space-y-2">
                  <p className="font-semibold">Reason for Action:</p>
                  <p className="text-sm bg-white dark:bg-gray-800 p-3 rounded border-l-4 border-red-500">{banReason}</p>
                </div>
              </AlertDescription>
            </Alert>

            {/* Appeal Information */}
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 space-y-3">
              <h3 className="font-semibold text-blue-900 dark:text-blue-100 flex items-center gap-2">
                <MessageCircle className="w-4 h-4" />
                Think This Is A Mistake?
              </h3>
              <p className="text-sm text-blue-800 dark:text-blue-200">
                If you believe this action was taken in error or you'd like to appeal this decision, please contact our
                support team immediately. Our team will review your case within 24-48 hours.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 mt-4">
                <Button
                  onClick={handleContactSupport}
                  disabled={contactingSupport}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {contactingSupport ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Opening Support...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 0C5.374 0 0 5.373 0 12s5.374 12 12 12 12-5.373 12-12S18.626 0 12 0zm5.568 8.16c-.169 1.858-.896 6.728-.896 6.728-.377 2.618-1.415 3.051-2.896 1.899l-2.837-2.135-1.415 1.36c-.896.896-1.415 1.415-2.896.896l.896-2.837L18.314 7.264c.377-.338-.169-.507-.896-.169L8.537 11.2l-2.837-.896c-.896-.169-.896-.896.169-1.415L16.787 6.368c2.618-.896 4.881.507 4.781 1.792z" />
                      </svg>
                      <span>Contact Support on Telegram</span>
                      <ExternalLink className="w-3 h-3" />
                    </div>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => window.open("mailto:support@zamzaminvest.com", "_blank")}
                  className="flex-1 border-blue-200 text-blue-600 hover:bg-blue-50"
                >
                  <Mail className="w-4 h-4 mr-2" />
                  Email Support
                </Button>
              </div>
            </div>

            {/* Additional Information */}
            {banType === "temporary" && banExpiresAt && (
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
                <h3 className="font-semibold text-green-900 dark:text-green-100 flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4" />
                  Automatic Reactivation
                </h3>
                <p className="text-sm text-green-800 dark:text-green-200">
                  Your account will be automatically reactivated on {formatDate(banExpiresAt)}. You'll receive an email
                  notification when your account is restored.
                </p>
              </div>
            )}

            {/* Important Guidelines */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Important Guidelines:</h3>
              <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-2">
                <li className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full mt-2 flex-shrink-0" />
                  <span>
                    Creating new accounts to bypass this restriction is prohibited and will result in permanent ban
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full mt-2 flex-shrink-0" />
                  <span>All account data and balances are preserved during suspension period</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full mt-2 flex-shrink-0" />
                  <span>Appeals are reviewed by senior administrators within 24-48 hours</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full mt-2 flex-shrink-0" />
                  <span>Please review our Terms of Service to avoid future violations</span>
                </li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <Button
                onClick={onBack}
                variant="outline"
                className="flex-1 border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Login
              </Button>

              <Button
                onClick={() => window.open("/terms-of-service", "_blank")}
                variant="outline"
                className="flex-1 border-blue-300 text-blue-700 hover:bg-blue-50"
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                View Terms of Service
              </Button>
            </div>

            {/* Support Information */}
            <div className="text-center pt-4 border-t border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Need immediate assistance? Contact us 24/7 by email:{" "}
                <a
                  href="mailto:support@zamzaminvest.com"
                  className="text-blue-600 hover:text-blue-500 font-medium"
                >
                  support@zamzaminvest.com
                </a>
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
