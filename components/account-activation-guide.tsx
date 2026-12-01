"use client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Mail, ArrowLeft, RefreshCw, CheckCircle, Clock, AlertCircle } from "lucide-react"
import { motion } from "framer-motion"

interface AccountActivationGuideProps {
  email: string
  onBack: () => void
  onResendEmail: () => void
  isResending: boolean
}

export default function AccountActivationGuide({
  email,
  onBack,
  onResendEmail,
  isResending,
}: AccountActivationGuideProps) {
  const steps = [
    {
      icon: <Mail className="w-5 h-5" />,
      title: "Check Your Email Inbox",
      description: `Look for an email from Zamzam Invest in your inbox (${email})`,
      status: "pending" as const,
    },
    {
      icon: <CheckCircle className="w-5 h-5" />,
      title: "Click Activation Link",
      description: "Click the 'Activate Account' button in the email",
      status: "pending" as const,
    },
    {
      icon: <Clock className="w-5 h-5" />,
      title: "Account Activated",
      description: "Return to login page and sign in with your credentials",
      status: "pending" as const,
    },
  ]

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-900 dark:to-indigo-900 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-2xl"
      >
        <Card className="backdrop-blur-lg bg-white/80 dark:bg-gray-900/80 border-white/20 shadow-2xl overflow-hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 via-red-500 to-pink-500"
          />

          <CardHeader className="text-center space-y-4">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.5, type: "spring" }}
              className="flex items-center justify-center w-16 h-16 mx-auto mb-4 bg-gradient-to-r from-orange-500 to-red-600 rounded-full"
            >
              <AlertCircle className="w-8 h-8 text-white" />
            </motion.div>

            <CardTitle className="text-3xl font-bold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
              Account Activation Required
            </CardTitle>

            <CardDescription className="text-gray-600 dark:text-gray-400 text-lg">
              Your Zamzam Invest account is pending activation. Follow these simple steps to activate your account.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <Alert className="border-orange-200 bg-orange-50 dark:bg-orange-900/20">
              <Mail className="h-4 w-4" />
              <AlertDescription className="text-orange-700 dark:text-orange-400">
                <strong>Email sent to:</strong> {email}
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Activation Steps:</h3>

              {steps.map((step, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + index * 0.1, duration: 0.5 }}
                  className="flex items-start space-x-4 p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700"
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex-shrink-0">
                    {step.icon}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-1">
                      {index + 1}. {step.title}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{step.description}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 space-y-3">
              <h4 className="font-medium text-blue-900 dark:text-blue-100 flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Can't find the email?
              </h4>
              <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1 ml-6">
                <li>• Check your spam/junk folder</li>
                <li>• Look for emails from "noreply@zamzaminvest.com"</li>
                <li>• Add Zamzam Invest to your email whitelist</li>
                <li>• Wait a few minutes for email delivery</li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button onClick={onBack} variant="outline" className="flex items-center gap-2 flex-1">
                <ArrowLeft className="w-4 h-4" />
                Back to Login
              </Button>

              <Button
                onClick={onResendEmail}
                disabled={isResending}
                className="flex items-center gap-2 flex-1 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
              >
                {isResending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    Resend Email
                  </>
                )}
              </Button>
            </div>

            <div className="text-center pt-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Need help?{" "}
                <a
                  href="https://t.me/zamzaminvestsupport"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-500 dark:text-blue-400 font-medium inline-flex items-center gap-1"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 0C5.374 0 0 5.373 0 12s5.374 12 12 12 12-5.373 12-12S18.626 0 12 0zm5.568 8.16c-.169 1.858-.896 6.728-.896 6.728-.377 2.618-1.415 3.051-2.896 1.899l-2.837-2.135-1.415 1.36c-.896.896-1.415 1.415-2.896.896l.896-2.837L18.314 7.264c.377-.338-.169-.507-.896-.169L8.537 11.2l-2.837-.896c-.896-.169-.896-.896.169-1.415L16.787 6.368c2.618-.896 4.881.507 4.781 1.792z" />
                  </svg>
                  Contact Support
                </a>
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}
