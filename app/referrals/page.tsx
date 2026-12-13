"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, Copy, Gift, Share2, Smartphone, Users } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton, StatCardsSkeleton } from "@/components/ui/page-skeletons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"
import {
  generateReferralCode,
  getReferralBonusTotals,
  getReferralStats,
  getUserReferralLink,
  getUserReferrals,
  type ReferralBonusTotals,
  type ReferralData,
  type ReferralStats,
} from "@/lib/referral-service"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { formatCurrency, formatDate } from "@/lib/formatting"
import { LevelLadder } from "@/components/level-ladder"
import { getUserInvestments } from "@/lib/investment-service"
import { levelTotalInvested } from "@/lib/levels"
import { getFirebaseAuth } from "@/lib/firebase"
import { DrawProgress, type DrawProgressData } from "@/components/draw-progress"
import { IPHONE_DRAW } from "@/lib/gifts"

export default function ReferralsPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)
  const [referrals, setReferrals] = useState<ReferralData[]>([])
  const [stats, setStats] = useState<ReferralStats | null>(null)
  const [bonusTotals, setBonusTotals] = useState<ReferralBonusTotals | null>(null)
  const [loading, setLoading] = useState(true)
  const [totalInvested, setTotalInvested] = useState(0)
  const [draw, setDraw] = useState<{ entered: boolean; progress: DrawProgressData | null } | null>(null)
  const { t } = useZamzamLanguage()

  // The link comes from the auth user, not Firestore — but older user docs
  // may have no stored referralCode. Fall back to the same code signup
  // generates (first 8 chars of the uid, uppercase) so the link, the code
  // and the Copy/Share buttons are never stuck on empty for a signed-in user.
  const referralCode =
    user?.referralCode ?? (user ? generateReferralCode(user.uid || user.id, user.email || "") : "")
  const referralLink = referralCode ? getUserReferralLink(referralCode) : ""

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    const uid = user.uid || user.id
    let unsubscribe: (() => void) | undefined
    // Safety net: the page must never sit on "Loading referrals…" forever —
    // if the listener has not answered in 12s, render the (possibly empty)
    // state instead.
    const safetyTimer = window.setTimeout(() => setLoading(false), 12000)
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
    getReferralBonusTotals(uid)
      .then(setBonusTotals)
      .catch((error) => console.error("Failed to load referral bonus totals:", error))
    // iPhone draw guide progress (2026-12-12): exact server numbers from
    // the same endpoint as the homepage promo; failure just hides the
    // entered badge and falls back to page data for the progress bars.
    void (async () => {
      try {
        const auth = getFirebaseAuth()
        const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
        const response = await fetch("/api/draw/status", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const result = await response.json().catch(() => null)
        if (response.ok && result) {
          setDraw({ entered: result.entered === true, progress: result.progress ?? null })
        }
      } catch {
        // Guide copy still renders without live progress.
      }
    })()
    // Level ladder (2026-12-04, item I2): the upgrade path lives here too.
    getUserInvestments(uid)
      .then((inv) => setTotalInvested(levelTotalInvested(inv as { amount?: unknown; status?: string }[])))
      .catch((error) => console.error("Failed to load investments:", error))
    return () => {
      window.clearTimeout(safetyTimer)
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

  // (E) Shell-first: rates card + referral-link card render immediately
  // (link comes from the auth user, not Firestore). Stats and the people
  // list show skeletons while the onSnapshot listener / stats fetches
  // answer — the 12s safety timer and listener logic are untouched.
  const isLoading = authLoading || loading

  const shareText = "Join me on Zamzam Invest — invest once in Zamzam Brothers, Dubai, and earn daily for 60 days."

  return (
    <PageShell
      eyebrow="Referrals"
      title={t.referrals.title}
      description={t.referrals.subtitle}
      className="max-w-5xl"
    >
      {/* Referral rates — LOCKED 2026-12-01: % of the referred user's PROFIT, daily. */}
      <Card className="border border-emerald-500/30 bg-emerald-500/10">
        <CardContent className="flex items-start gap-3 p-4 sm:p-5">
          <Gift className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{t.referrals.ratesTitle}</p>
            <p className="mt-1">{t.referrals.ratesText}</p>
          </div>
        </CardContent>
      </Card>

      {/* iPhone draw guide (2026-12-12, owner request; New Year Offer
          threshold 2026-12-13): two ways to enter — $100+ total invested
          (a 100 USDT plan) OR 5 paid referrals. Every eligible customer
          is entered; no cap. */}
      <Card className="border border-[#C9A227]/40 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-[#C9A227]" /> {t.draw.guideTitle}
          </CardTitle>
          <CardDescription>{t.draw.guideText}</CardDescription>
          <p className="mt-2 inline-flex rounded-full bg-[#052E28]/5 px-3 py-1 text-xs font-semibold text-[#765615] dark:bg-[#E8C15A]/15 dark:text-[#E8C15A]">{t.draw.prizeLine}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
              <p className="font-semibold">{t.draw.guideInvestTitle}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.draw.guideInvestText}</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
              <p className="font-semibold">{t.draw.guideReferralTitle}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.draw.guideReferralText}</p>
            </div>
          </div>
          {draw?.entered ? (
            <p className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              <Smartphone className="h-4 w-4" /> {t.draw.entered}
            </p>
          ) : draw?.progress ? (
            <DrawProgress progress={draw.progress} variant="light" />
          ) : stats ? (
            <DrawProgress
              variant="light"
              progress={{
                totalInvested,
                investedRequired: IPHONE_DRAW.investedRequired,
                activeReferrals: stats.activeReferrals,
                activeReferralsRequired: IPHONE_DRAW.activeReferralsRequired,
                entered: false,
              }}
            />
          ) : null}
          <Button asChild variant="outline" className="min-h-11">
            <Link href="/iphone-draw">{t.draw.viewOffer}</Link>
          </Button>
        </CardContent>
      </Card>

      <LevelLadder totalInvested={totalInvested} />

      {isLoading ? (
        <>
          <StatCardsSkeleton count={3} gridClassName="grid gap-3 sm:grid-cols-3" />
          <StatCardsSkeleton count={3} gridClassName="grid gap-3 sm:grid-cols-3" />
        </>
      ) : (
      <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <Users className="h-3.5 w-3.5" /> {t.referrals.totalReferrals}
            </p>
            <p className="mt-2 text-2xl font-semibold">{stats?.totalReferrals ?? referrals.length}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t.referrals.activeReferrals}</p>
            <p className="mt-2 text-2xl font-semibold">{stats?.activeReferrals ?? 0}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.referrals.activeHint}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t.referrals.referralEarnings}</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(stats?.totalEarnings ?? 0)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.referrals.earningsHint}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { level: 1, rate: "5%", count: stats?.level1Count ?? 0, earnings: bonusTotals?.level1 ?? 0 },
          { level: 2, rate: "2%", count: stats?.level2Count ?? 0, earnings: bonusTotals?.level2 ?? 0 },
          { level: 3, rate: "1%", count: stats?.level3Count ?? 0, earnings: bonusTotals?.level3 ?? 0 },
        ].map((row) => (
          <Card key={row.level} className="border border-border/70 bg-card/80">
            <CardContent className="p-4">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                {`${t.referrals.level} ${row.level} · ${row.rate} of profit`}
              </p>
              <p className="mt-2 text-2xl font-semibold">{formatCurrency(row.earnings)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {row.count} referral{row.count === 1 ? "" : "s"}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      </>
      )}

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>{t.referrals.linkTitle}</CardTitle>
          <CardDescription>{t.referrals.linkHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={referralLink} readOnly placeholder="…" className="h-11 font-mono text-xs sm:text-sm" />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={copyLink} disabled={authLoading} className="h-11">
                {copied ? <Check className="mr-2 h-4 w-4 text-emerald-500" /> : <Copy className="mr-2 h-4 w-4" />}
                {copied ? t.referrals.copied : t.referrals.copy}
              </Button>
              <Button type="button" onClick={share} disabled={authLoading} className="h-11 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
                <Share2 className="mr-2 h-4 w-4" />
                {t.referrals.share}
              </Button>
              {/* External share links removed 2026-12-04 (Gamca: no off-site
                  links for now) — Copy + device share remain. */}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {t.referrals.yourCode}:{" "}
            <span className="font-mono font-semibold text-foreground">
              {authLoading ? "…" : referralCode || "—"}
            </span>
          </p>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>{t.referrals.peopleTitle}</CardTitle>
          <CardDescription>{t.referrals.peopleHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <RowsSkeleton count={3} />
          ) : referrals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
              <p className="text-sm text-muted-foreground">{t.referrals.noReferrals}</p>
            </div>
          ) : (
            referrals.map((ref) => (
              <div key={ref.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
                <div>
                  <p className="font-semibold">{ref.referredUserName || ref.referredUserEmail}</p>
                  <p className="text-xs text-muted-foreground">
                    {`Joined ${formatDate(ref.joinDate)} · ${t.referrals.level} ${ref.level}`}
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
                    <p className="mt-1 text-xs text-muted-foreground">{`${t.referrals.bonus} ${formatCurrency(ref.bonusAmount)}`}</p>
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
