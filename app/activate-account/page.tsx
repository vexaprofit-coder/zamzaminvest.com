"use client"

import { useState, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CheckCircle, XCircle, Loader2, Mail } from "lucide-react"
import Link from "next/link"
import { verifyEmailToken } from "@/lib/unified-email-service"
import { doc, updateDoc, serverTimestamp, collection, query, where, getDocs } from "firebase/firestore"
import { db } from "@/lib/firebase"

export default function ActivateAccountPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [status, setStatus] = useState<"loading" | "success" | "error" | "already_active">("loading")
  const [message, setMessage] = useState("")

  useEffect(() => {
    const activateUserAccount = async () => {
      try {
        const token = searchParams.get("token")
        const email = searchParams.get("email")

        console.log("🔍 Activation attempt:", { token: token?.substring(0, 10) + "...", email })

        if (!token || !email) {
          setStatus("error")
          setMessage("Invalid activation link. Please check your email for the correct link.")
          return
        }

        // Find user by email first
        try {
          // Get user document by email
          const usersRef = collection(db, "users")
          const q = query(usersRef, where("email", "==", decodeURIComponent(email)))
          const querySnapshot = await getDocs(q)

          if (querySnapshot.empty) {
            setStatus("error")
            setMessage("User not found. Please check your email address.")
            return
          }

          const userDoc = querySnapshot.docs[0]
          const userId = userDoc.id
          const userData = userDoc.data()

          // Check if already activated
          if (userData.isActive && userData.accountStatus === "active") {
            setStatus("already_active")
            setMessage("Your account is already activated and ready to use!")
            return
          }

          // Activate the account directly
          await updateDoc(doc(db, "users", userId), {
            isActive: true,
            emailVerified: true,
            accountStatus: "active",
            activatedAt: serverTimestamp(),
            registrationStep: "completed",
            twoFactorRequired: true,
            updatedAt: serverTimestamp(),
          })

          console.log("✅ Account activated successfully")
          setStatus("success")
          setMessage("Account activated successfully! You can now log in and start earning.")
        } catch (error) {
          console.error("❌ Error during direct activation:", error)

          // Try the token verification as fallback
          try {
            const verificationResult = await verifyEmailToken(token, decodeURIComponent(email), "account_activation")

            if (!verificationResult.success) {
              setStatus("error")
              setMessage(verificationResult.message || "Failed to verify your account. Please try again.")
              return
            }

            setStatus("success")
            setMessage("Account activated successfully! You can now log in and start earning.")
          } catch (tokenError) {
            console.error("❌ Token verification also failed:", tokenError)
            setStatus("error")
            setMessage("We encountered an issue activating your account. Please contact support.")
          }
        }
      } catch (error: any) {
        console.error("❌ Activation error:", error)
        setStatus("error")
        setMessage(error.message || "Failed to activate account. Please try again or contact support.")
      }
    }

    activateUserAccount()
  }, [searchParams])

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-900 dark:to-indigo-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-md backdrop-blur-lg bg-white/80 dark:bg-gray-900/80 border-white/20 shadow-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4">
            {status === "loading" && <Loader2 className="w-16 h-16 text-blue-600 animate-spin" />}
            {(status === "success" || status === "already_active") && (
              <CheckCircle className="w-16 h-16 text-green-600" />
            )}
            {status === "error" && <XCircle className="w-16 h-16 text-red-600" />}
          </div>
          <CardTitle className="text-2xl font-bold">
            {status === "loading" && "Activating Account..."}
            {status === "success" && "Account Activated!"}
            {status === "already_active" && "Already Activated!"}
            {status === "error" && "Activation Failed"}
          </CardTitle>
          <CardDescription>
            {status === "loading" && "Please wait while we activate your account"}
            {status === "success" && "Welcome to Zamzam Invest! Your account is now ready."}
            {status === "already_active" && "Your account is ready to use."}
            {status === "error" && "There was a problem activating your account"}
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

          {(status === "success" || status === "already_active") && (
            <div className="space-y-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h3 className="font-semibold text-blue-800 dark:text-blue-200 mb-2">What's Next?</h3>
                <ul className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
                  <li>✅ Log in to your account</li>
                  <li>💰 Choose an investment package</li>
                  <li>📈 Start your first investment</li>
                  <li>👥 Refer friends and earn bonuses</li>
                </ul>
              </div>
              <Button asChild className="w-full">
                <Link href="/login">Continue to Login</Link>
              </Button>
            </div>
          )}

          {status === "error" && (
            <div className="space-y-4">
              <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4">
                <div className="flex items-center space-x-2 text-emerald-800 dark:text-emerald-200">
                  <Mail className="w-5 h-5" />
                  <span className="font-semibold">Need Help?</span>
                </div>
                <p className="text-sm text-emerald-700 dark:text-emerald-300 mt-2">
                  Check your email for a new activation link or contact our support team.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" asChild>
                  <Link href="/register">Try Again</Link>
                </Button>
                <Button asChild>
                  <Link href="/login">Back to Login</Link>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
