"use client"

/**
 * Zamzam Invest — user Analytics page (2026-12-12).
 * /analytics: the signed-in user's own deposits, investments, credited
 * earnings, referral earnings, withdrawals, balances and net position.
 * All numbers come from GET /api/user/analytics (real Firestore records,
 * server-side, own data only). Past credited profit is actual; future
 * profit stays an expected target, never guaranteed.
 */
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  Briefcase,
  PiggyBank,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { useAuth } from "@/contexts/auth-context"
import { getFirebaseAuth } from "@/lib/firebase"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { formatCurrency, formatDate } from "@/lib/formatting"
import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton, StatCardsSkeleton } from "@/components/ui/page-skeletons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { UserAnalytics } from "@/lib/user-analytics"

interface AnalyticsResponse extends UserAnalytics {
  level: number
  amountToNextLevel: number
}

export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { t } = useZamzamLanguage()
  const [data, setData] = useState<AnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Not signed in")
      const response = await fetch("/api/user/analytics", {
        headers: { Authorization: `Bearer ${token}` },
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || "Failed to load analytics")
      setData(result)
    } catch (error) {
      console.error("Failed to load analytics:", error)
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace("/login")
      return
    }
    void load()
  }, [user, authLoading, router, load])

  const isLoading = authLoading || loading
  const isEmpty =
    data !== null &&
    data.totalDeposited === 0 &&
    data.totalInvestedAllTime === 0 &&
    data.balances.total === 0

  const statCards = data
    ? [
        { icon: ArrowDownToLine, label: t.analytics.totalDeposited, value: data.totalDeposited, hint: null },
        {
          icon: Briefcase,
          label: t.analytics.totalInvested,
          value: data.totalInvestedAllTime,
          hint: t.analytics.totalInvestedHint,
        },
        {
          icon: TrendingUp,
          label: t.analytics.totalEarnings,
          value: data.totalProfitCredited,
          hint: t.analytics.totalEarningsHint,
        },
        { icon: Users, label: t.analytics.referralEarnings, value: data.referralEarnings, hint: null },
        { icon: ArrowUpFromLine, label: t.analytics.totalWithdrawn, value: data.totalWithdrawn, hint: null },
        {
          icon: PiggyBank,
          label: t.analytics.netPosition,
          value: data.netPosition,
          hint: t.analytics.netPositionHint,
        },
      ]
    : []

  return (
    <PageShell eyebrow="Zamzam Invest" title={t.analytics.title} description={t.analytics.subtitle} className="max-w-6xl">
      {isLoading ? (
        <>
          <StatCardsSkeleton count={6} />
          <RowsSkeleton count={3} />
        </>
      ) : failed || !data ? (
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="flex flex-col items-start gap-3 p-6">
            <p className="text-sm text-muted-foreground">{t.analytics.loadError}</p>
            <Button type="button" className="min-h-11" onClick={() => void load()}>
              {t.analytics.retry}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="min-h-8 px-3 text-sm">
              {data.level > 0
                ? t.analytics.level.replace("{level}", String(data.level))
                : t.analytics.noLevel}
            </Badge>
          </div>

          {isEmpty ? (
            <Card className="border border-border/70 bg-card/80">
              <CardContent className="flex flex-col items-start gap-3 p-6">
                <p className="font-semibold">{t.analytics.emptyTitle}</p>
                <p className="text-sm text-muted-foreground">{t.analytics.emptyText}</p>
                <Button asChild className="min-h-11">
                  <Link href="/deposit">{t.analytics.depositCta}</Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {statCards.map((card) => (
              <Card key={card.label} className="border border-border/70 bg-card/80">
                <CardContent className="p-4">
                  <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                    <card.icon className="h-3.5 w-3.5" aria-hidden /> {card.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold">{formatCurrency(card.value)}</p>
                  {card.hint ? <p className="mt-1 text-xs text-muted-foreground">{card.hint}</p> : null}
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border border-border/70 bg-card/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wallet className="h-4 w-4" aria-hidden /> {t.analytics.balances}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3">
              {[
                { label: t.analytics.walletBalance, value: data.balances.wallet },
                { label: t.analytics.earningWallet, value: data.balances.earning },
                { label: t.analytics.lockedWallet, value: data.balances.locked },
              ].map((row) => (
                <div key={row.label} className="rounded-xl bg-muted/40 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{row.label}</p>
                  <p className="mt-1 text-xl font-semibold">{formatCurrency(row.value)}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border border-border/70 bg-card/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4" aria-hidden /> {t.analytics.earningsOverTime}
              </CardTitle>
              <CardDescription>{t.analytics.cumulativeEarnings}</CardDescription>
            </CardHeader>
            <CardContent>
              {data.earningsSeries.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.analytics.noEarningsYet}</p>
              ) : (
                <div dir="ltr" className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.earningsSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v: string) => v.slice(5)} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => `$${v}`} width={56} />
                      <Tooltip
                        formatter={(value, name) => [
                          formatCurrency(Number(value ?? 0)),
                          name === "cumulative" ? t.analytics.cumulativeEarnings : t.analytics.dailyEarnings,
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey="cumulative"
                        stroke="#C9A227"
                        fill="#E8C15A"
                        fillOpacity={0.25}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border border-border/70 bg-card/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Briefcase className="h-4 w-4" aria-hidden /> {t.analytics.activeInvestments}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {data.activeInvestments.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.analytics.noActiveInvestments}</p>
              ) : (
                data.activeInvestments.map((inv, index) => (
                  <div
                    key={`${inv.startedAt ?? "inv"}-${index}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-muted/40 p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {formatCurrency(inv.amount)}
                        {inv.tierName ? <span className="text-muted-foreground"> · {inv.tierName}</span> : null}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t.analytics.dayOf
                          .replace("{day}", String(inv.day))
                          .replace("{total}", String(inv.durationDays))}
                        {inv.capitalBackAt
                          ? ` · ${t.analytics.capitalBack}: ${formatDate(inv.capitalBackAt)}`
                          : ""}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="font-semibold text-[#765615] dark:text-[#E8C15A]">
                        {formatCurrency(inv.earnedSoFar)}
                      </p>
                      <p className="text-xs text-muted-foreground">{t.analytics.earnedSoFar}</p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border border-border/70 bg-card/80">
            <CardHeader>
              <CardTitle className="text-base">{t.analytics.history}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: t.analytics.depositsApproved, value: data.counts.depositsApproved },
                { label: t.analytics.depositsPending, value: data.counts.depositsPending },
                { label: t.analytics.withdrawalsCompleted, value: data.counts.withdrawalsCompleted },
                { label: t.analytics.withdrawalsPending, value: data.counts.withdrawalsPending },
              ].map((row) => (
                <div key={row.label} className="rounded-xl bg-muted/40 p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{row.label}</p>
                  <p className="mt-1 text-xl font-semibold">{row.value}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground">{t.analytics.expectedNote}</p>
        </div>
      )}
    </PageShell>
  )
}
