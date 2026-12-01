"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Copy, Share2, Check } from "lucide-react"
import { getUserReferralLink } from "@/lib/referral-service"

interface ReferralLinkDisplayProps {
  referralCode: string
  className?: string
}

export function ReferralLinkDisplay({ referralCode, className }: ReferralLinkDisplayProps) {
  const [copied, setCopied] = useState(false)
  const [referralLink, setReferralLink] = useState("")

  useEffect(() => {
    // Always use the actual database referral code
    const link = getUserReferralLink(referralCode)
    setReferralLink(link)
  }, [referralCode])

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(referralLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error("Failed to copy:", error)
    }
  }

  const shareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join Zamzam Invest!",
          text: "Join me on Zamzam Invest and check out the pooled investment plan.",
          url: referralLink,
        })
      } catch (error) {
        console.error("Failed to share:", error)
        copyToClipboard()
      }
    } else {
      copyToClipboard()
    }
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Share2 className="h-5 w-5" />
          Your Referral Link
        </CardTitle>
        <CardDescription>
          Share this link with friends. Referral rewards are not active yet \u2014 rates will be announced once confirmed by Zamzam.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input value={referralLink} readOnly className="font-mono text-sm" />
          <Button variant="outline" size="icon" onClick={copyToClipboard} className="shrink-0">
            {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>

        <div className="flex gap-2">
          <Button onClick={shareLink} className="flex-1">
            <Share2 className="h-4 w-4 mr-2" />
            Share Link
          </Button>
          <Button variant="outline" onClick={copyToClipboard} className="flex-1">
            {copied ? "Copied!" : "Copy Link"}
          </Button>
        </div>

        <div className="text-sm text-muted-foreground">
          <p>
            <strong>Your referral code:</strong> {referralCode}
          </p>
          <p>Earn 5% bonus from your referral&apos;s first approved deposit.</p>
        </div>
      </CardContent>
    </Card>
  )
}
