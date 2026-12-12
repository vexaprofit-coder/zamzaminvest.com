"use client"

/**
 * Zamzam Invest — user Performance page (2026-12-04, item I).
 * /performance: total invested, total earned, active referrals, referral
 * earnings, current level + progress, the gift ladder (claimable gifts)
 * and the iPhone lucky draw status (8 phones, 8 winners). Numbers from
 * GET /api/user/performance (real Firestore data, server-side).
 *
 * Gift claims: a claim writes a PENDING row to `user_gift_claims` for
 * admin review — no money moves automatically (no working automatic
 * crediting path exists for one-off bonuses).
 */
import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Gift, Lock, Smartphone, TrendingUp, Users, Wallet } from "lucide-react"

import { useAuth } from "@/contexts/auth-context"
import { getFirebaseAuth } from "@/lib/firebase"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { formatCurrency } from "@/lib/formatting"
import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton, StatCardsSkeleton } from "@/components/ui/page-skeletons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/use-toast"
import { LevelCard } from "@/components/level-card"
import { LevelLadder } from "@/components/level-ladder"
import { IPHONE_DRAW } from "@/lib/gifts"
import { IPHONE_18_IMAGE_DATA_URI } from "@/lib/iphone18-image"
import { DrawProgress, type DrawProgressData } from "@/components/draw-progress"

interface GiftState {
  id: string
  referralsRequired: number
  bonusUsdt: number
  badge: string | null
  image: string
  unlocked: boolean
  claimStatus: string | null
}

interface PerformanceData {
  totalInvested: number
  totalEarned: number
  balance: number
  earningWallet: number
  lockedWallet: number
  activeInvestments: number
  totalReferrals: number
  activeReferrals: number
  referralEarnings: { level1: number; level2: number; level3: number; total: number }
  gifts: GiftState[]
  draw: { enteredCount: number; entered: boolean; progress: DrawProgressData }
}

export default function PerformancePage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { t } = useZamzamLanguage()
  const { toast } = useToast()
  const [data, setData] = useState<PerformanceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState<string | null>(null)

  const load = async () => {
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Not signed in")
      const response = await fetch("/api/user/performance", {
        headers: { Authorization: `Bearer ${token}` },
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || "Failed to load performance")
      setData(result)
    } catch (error) {
      console.error("Failed to load performance:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router])

  const claimGift = async (giftId: string) => {
    setClaiming(giftId)
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Not signed in")
      const response = await fetch("/api/user/gifts/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ giftId }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || t.performance.claimFailed)
      toast({ title: t.performance.claimRecorded })
      await load()
    } catch (error: any) {
      toast({ title: t.performance.claimFailed, description: error?.message || "", variant: "destructive" })
    } finally {
      setClaiming(null)
    }
  }

  const isLoading = authLoading || loading

  return (
    <PageShell
      eyebrow="Zamzam Invest"
      title={t.performance.title}
      description={t.performance.subtitle}
      className="max-w-6xl"
    >
      {isLoading || !data ? (
        <>
          <StatCardsSkeleton count={4} />
          <RowsSkeleton count={3} />
        </>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border border-border/70 bg-card/80">
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  <Wallet className="h-3.5 w-3.5" /> {t.performance.totalInvested}
                </p>
                <p className="mt-2 text-2xl font-semibold">{formatCurrency(data.totalInvested)}</p>
              </CardContent>
            </Card>
            <Card className="border border-border/70 bg-card/80">
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  <TrendingUp className="h-3.5 w-3.5" /> {t.performance.totalEarned}
                </p>
                <p className="mt-2 text-2xl font-semibold">{formatCurrency(data.totalEarned)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {`${data.activeInvestments} ${t.performance.activeInvestments.toLowerCase()}`}
                </p>
              </CardContent>
            </Card>
            <Card className="border border-border/70 bg-card/80">
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  <Users className="h-3.5 w-3.5" /> {t.performance.activeReferrals}
                </p>
                <p className="mt-2 text-2xl font-semibold">{data.activeReferrals}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {`${data.totalReferrals} ${t.referrals.totalReferrals.toLowerCase()}`}
                </p>
              </CardContent>
            </Card>
            <Card className="border border-border/70 bg-card/80">
              <CardContent className="p-4">
                <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  <Gift className="h-3.5 w-3.5" /> {t.performance.referralEarnings}
                </p>
                <p className="mt-2 text-2xl font-semibold">{formatCurrency(data.referralEarnings.total)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {`5% / 2% / 1% — ${formatCurrency(data.referralEarnings.level1)} / ${formatCurrency(data.referralEarnings.level2)} / ${formatCurrency(data.referralEarnings.level3)}`}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <LevelCard totalInvested={data.totalInvested} />
            <Card className="overflow-hidden border border-[#C9A227]/40 bg-gradient-to-br from-[#052E28] to-[#0B2E26] text-white">
              <CardContent className="flex flex-wrap items-center gap-4 p-5">
                <div className="flex shrink-0 gap-2">
                  <Image
                    src={IPHONE_DRAW.image}
                    alt="iPhone 17 Pro Max"
                    width={160}
                    height={160}
                    className="h-24 w-24 rounded-2xl object-cover"
                  />
                  {/* Plain img: owner photo embedded as data URI until binary upload. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={IPHONE_18_IMAGE_DATA_URI}
                    alt="iPhone 18 Pro Max colours"
                    width={447}
                    height={447}
                    className="h-24 w-24 rounded-2xl object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{t.draw.title}</p>
                  <p className="mt-1 text-sm text-white/75">{t.draw.description}</p>
                  <p className="mt-2 inline-flex rounded-full bg-[#E8C15A]/15 px-3 py-1 text-xs font-semibold text-[#E8C15A]">{t.draw.prizeLine}</p>
                  <p className="mt-2 text-sm font-semibold">
                    {t.draw.enteredCount.replace("{count}", String(data.draw.enteredCount))}
                  </p>
                  {data.draw.entered ? (
                    <Badge className="mt-2 bg-emerald-400/20 text-emerald-300 hover:bg-emerald-400/20">
                      <Smartphone className="mr-1 h-3.5 w-3.5" /> {t.draw.entered}
                    </Badge>
                  ) : (
                    <>
                      <p className="mt-2 text-sm text-white/75">{t.draw.notEntered}</p>
                      <DrawProgress progress={data.draw.progress} />
                    </>
                  )}
                  <p className="mt-1 text-xs text-white/60">{t.draw.drawDateTba}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <LevelLadder totalInvested={data.totalInvested} />

          <Card className="border border-border/70 bg-card/85">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-[#C9A227]" /> {t.performance.giftLadderTitle}
              </CardTitle>
              <CardDescription>{t.performance.giftLadderDescription}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {data.gifts.map((gift) => {
                const claimed = gift.claimStatus !== null
                const toGo = Math.max(0, gift.referralsRequired - data.activeReferrals)
                return (
                  <div key={gift.id} className="flex gap-4 rounded-2xl border border-border/60 bg-muted/20 p-4">
                    <Image
                      src={gift.image}
                      alt=""
                      width={120}
                      height={120}
                      className="h-20 w-20 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {`${gift.referralsRequired} ${t.performance.activeReferralCount} → ${formatCurrency(gift.bonusUsdt)} USDT`}
                      </p>
                      {gift.badge === "gold-performer" ? (
                        <p className="text-sm text-muted-foreground">+ {t.performance.goldPerformerBadge}</p>
                      ) : null}
                      <p className="mt-1 text-sm text-muted-foreground">
                        {gift.unlocked
                          ? claimed
                            ? t.performance.claimedPending
                            : t.performance.unlocked
                          : `${toGo} ${t.performance.referralsToGo}`}
                      </p>
                      <Button
                        className="mt-3"
                        size="sm"
                        disabled={!gift.unlocked || claimed || claiming === gift.id}
                        onClick={() => claimGift(gift.id)}
                      >
                        {claiming === gift.id ? (
                          t.performance.claiming
                        ) : claimed ? (
                          <>
                            <Lock className="mr-1 h-3.5 w-3.5" /> {t.performance.claimedPending}
                          </>
                        ) : gift.unlocked ? (
                          t.performance.claim
                        ) : (
                          <>
                            <Lock className="mr-1 h-3.5 w-3.5" /> {t.performance.locked}
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/referrals">{t.performance.viewReferrals}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/invest">{t.nav.invest}</Link>
            </Button>
          </div>
        </>
      )}
    </PageShell>
  )
}
