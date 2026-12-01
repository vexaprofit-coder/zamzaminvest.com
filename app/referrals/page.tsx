"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, Copy, Gift, Share2, Users } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"
import {
  getReferralStats,
  getUserReferralLink,
  getUserReferrals,
  type ReferralData,
  type ReferralStats,
} from "@/lib/referral-service"
import { formatCurrency, formatDate } from "@/lib/formatting"

export default function ReferralsPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)
  const [referrals, setReferrals] = useState<ReferralData[]>([])
  const [stats, setStats] = useState<ReferralStats | null>(null)
  const [loading, setLoading] = useState(true)

  const referralCode = user?.referralCode ?? ""
  const referralLink = referralCode ? getUserReferralLink(referralCode) : ""

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    const uid = user.uid || user.id
    let unsubscribe: (() => void) | undefined
    try {
      unsubscribe = getUserReferrals(uid, (rows) => {
        setReferrals(rows)
        setLoading(false)
      })
    } catch (error) {
      console.error("Failed to subscribe to referrals:", error)
      setLoading(false)
    }
    getReferralStats(uid)
      .then(setStats)
      .catch((error) => console.error("Failed to load referral stats:", error))
    return () => {
      if (typeof unsubscribe === "function") unsubscribe()
    }
  }, [user, authLoading, router])

  const copyLink = async () => {
    if (!referralLink) return
    try {
      await navigator.clipboard.writeText(referralLink)
      setCopied(true)
      toast({ title: "Copied", description: "Your referral link is copied." })
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ title: "Copy failed", description: "Please copy the link manually.", variant: "destructive" })
    }
  }

  const share = async () => {
    if (!referralLink) return
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: "Join Zamzam Invest",
          text: "Join me on Zamzam Invest — invest once in Zamzam Brothers, Dubai, and earn daily for 60 days.",
          url: referralLink,
        })
        return
      } catch {
        // user cancelled share — fall back to copy
      }
    }
    copyLink()
  }

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>Loading referrals…</CardTitle>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <PageShell
      eyebrow="Referrals"
      title="Invite & Earn"
      description="Share your Zamzam Invest referral link. Every signup through your link is tracked here."
      className="max-w-5xl"
    >
      {/* Referral rewards — rates NOT yet confirmed by Zamzam. Do not invent. */}
      <Card className="border border-emerald-500/30 bg-emerald-500/10">
        <CardContent className="flex items-start gap-3 p-4 sm:p-5">
          <Gift className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Referral rewards — coming soon</p>
            <p className="mt-1">
              Referral bonus rates and payout rules are still being finalised by Zamzam. Your link below already
              works and every referral is tracked — rewards will be applied once the rates are confirmed. No rates
              are promised on this page until then.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <Users className="h-3.5 w-3.5" /> Total referrals
            </p>
            <p className="mt-2 text-2xl font-semibold">{stats?.totalReferrals ?? referrals.length}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Active referrals</p>
            <p className="mt-2 text-2xl font-semibold">{stats?.activeReferrals ?? 0}</p>
            <p className="mt-1 text-xs text-muted-foreground">Referred users with an active investment</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Referral earnings</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(stats?.totalEarnings ?? 0)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Paid once rates are confirmed</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>Your referral link</CardTitle>
          <CardDescription>Share this link — anyone who signs up with it is linked to your account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={referralLink} readOnly className="h-11 font-mono text-xs sm:text-sm" />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={copyLink} disabled={!referralLink} className="h-11">
                {copied ? <Check className="mr-2 h-4 w-4 text-emerald-500" /> : <Copy className="mr-2 h-4 w-4" />}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button type="button" onClick={share} disabled={!referralLink} className="h-11 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
                <Share2 className="mr-2 h-4 w-4" />
                Share
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Your code: <span className="font-mono font-semibold text-foreground">{referralCode || "—"}</span>
          </p>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>People you referred</CardTitle>
          <CardDescription>Signups through your link, newest first.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {referrals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
              <p className="text-sm text-muted-foreground">No referrals yet. Share your link to get started.</p>
            </div>
          ) : (
            referrals.map((ref) => (
              <div key={ref.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
                <div>
                  <p className="font-semibold">{ref.referredUserName || ref.referredUserEmail}</p>
                  <p className="text-xs text-muted-foreground">
                    Joined {formatDate(ref.joinDate)} · Level {ref.level}
                  </p>
                </div>
                <div className="text-end">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                      ref.status === "active"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {ref.status}
                  </span>
                  {typeof ref.bonusAmount === "number" && ref.bonusAmount > 0 ? (
                    <p className="mt-1 text-xs text-muted-foreground">Bonus {formatCurrency(ref.bonusAmount)}</p>
                  ) : null}
                </div>
              </div>
            ))
          )}
          <Button asChild variant="outline" className="w-full">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    </PageShell>
  )
}
