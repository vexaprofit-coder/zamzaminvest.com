"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Loader2, Calendar } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import { getFirebaseAuth } from "@/lib/firebase"

interface FixDepositDatesButtonProps {
  userId: string
  onComplete?: (result: any) => void
  variant?: "default" | "outline" | "secondary" | "ghost" | "link" | "destructive"
  size?: "default" | "sm" | "lg" | "icon"
}

export function FixDepositDatesButton({
  userId,
  onComplete,
  variant = "default",
  size = "default",
}: FixDepositDatesButtonProps) {
  const [fixing, setFixing] = useState(false)
  const { toast } = useToast()

  const handleFix = async () => {
    if (!userId) return

    try {
      setFixing(true)

      // /api/fix-user-deposit-dates now requires an admin Bearer ID token
      // (security audit, 2026-12-04) — without it the call 401s.
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      const response = await fetch("/api/fix-user-deposit-dates", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to fix deposit dates")
      }

      toast({
        title: "Fix Complete",
        description: `Fixed ${data.fixed} deposits for user ${userId.substring(0, 6)}...`,
      })

      if (onComplete) {
        onComplete(data)
      }
    } catch (error: any) {
      console.error("Error fixing deposit dates:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to fix deposit dates",
        variant: "destructive",
      })
    } finally {
      setFixing(false)
    }
  }

  return (
    <Button onClick={handleFix} disabled={fixing} variant={variant} size={size}>
      {fixing ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Fixing...
        </>
      ) : (
        <>
          <Calendar className="mr-2 h-4 w-4" />
          Fix Deposit Dates
        </>
      )}
    </Button>
  )
}
