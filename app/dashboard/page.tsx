"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowDownRight, ArrowUpRight, Lock, TrendingUp, Wallet } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton, StatCardsSkeleton } from "@/components/ui/page-skeletons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { getUserStats, getTransactionsByUser, type UserStats } from "@/lib/firestore-service"
import { getUserInvestments } from "@/lib/investment-service"
import { levelTotalInvested } from "@/lib/levels"
import { LevelCard } from "@/components/level-card"
import { StatCard, StatusPill } from "@/components/stat-card"
import { calculateZamzamProfit, ZAMZAM_MIN_INVEST } from "@/lib/zamzam-investment-data"
import { formatCurrency, formatDate, toNumber, type DateLike } from "@/lib/formatting"
import { UserAnnouncements } from "@/components/user-announcements"

interface InvestmentItem {
  id: string
  amount?: number
  dailyProfit?: number
  tierName?: string
  status?: string
  createdAt?: DateLike
  lockUntil?: DateLike
}

const daysLeft = (lockUntil: DateLike | undefined) => {
  if (!lockUntil) return null
  const end = new Date(lockUntil as unknown as string | number)
  if (Number.isNaN(end.getTime())) return null
  return Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86_400_000))
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { t } = useZamzamLanguage()
  const [stats, setStats] = useState<UserStats | null>(null)
  const [investments, setInvestments] = useState<InvestmentItem[]>([])
  const [transactions, setTransactions] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    const load = async () => {
      try {
        const uid = user.uid || user.id
        const [s, inv, tx] = await Promise.all([
          getUserStats(uid),
          getUserInvestments(uid),
          getTransactionsByUser(uid),
        ])
        setStats(s)
        setInvestments(inv as InvestmentItem[])
        setTransactions(tx as Record<string, unknown>[])
      } catch (error) {
        console.error("Failed to load dashboard:", error)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user, authLoading, router])

  const activeInvestments = useMemo(
    () => investments.filter((i) => (i.status ?? "active") === "active"),
    [investments],
  )
  const investedTotal = useMemo(
    () => activeInvestments.reduce((sum, i) => sum + toNumber(i.amount), 0),
    [activeInvestments],
  )
  // Levels count active + completed investments (2026-12-04, Task F).
  const levelTotal = useMemo(() => levelTotalInvested(investments), [investments])
  // Sum each investment's own stored daily credit (tier-locked at creation);
  // only fall back to the tier of its amount for docs that lack a stored value.
  const expectedDaily = useMemo(
    () =>
      activeInvestments.reduce(
        (sum, i) =>
          sum +
          (toNumber(i.dailyProfit) > 0
            ? toNumber(i.dailyProfit)
            : calculateZamzamProfit(toNumber(i.amount)).dailyProfit),
        0,
      ),
    [activeInvestments],
  )

  // (E) Shell-first: the PageShell + static chrome render immediately;
  // only the data areas show skeletons while auth / Firestore load.
  // Empty states stay hidden until loading finishes so they never flash
  // for a user who does have investments / activity.
  const isLoading = authLoading || loading

  const balance = toNumber(stats?.balance)
  const earningWallet = toNumber(stats?.earning_wallet)
  const lockedWallet = toNumber(stats?.locked_wallet)
  const totalEarned = toNumber(stats?.totalEarned)

  // (I) Invest click with an empty (or below-minimum) wallet goes DIRECTLY
  // to /deposit — no dead end. Balance covers the $100 minimum → /invest.
  const handleInvestClick = () => {
    router.push(balance < ZAMZAM_MIN_INVEST ? "/deposit" : "/invest")
  }

  return (
    <PageShell
      eyebrow="Zamzam Invest"
      title={t.user.dashboardTitle}
      description={t.user.dashboardSubtitle}
      className="max-w-6xl"
    >
      <UserAnnouncements />
      {isLoading ? (
        <StatCardsSkeleton count={4} />
      ) : (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard primary tone="gold" icon={Wallet} label={t.user.mainWallet} value={formatCurrency(balance)} hint={t.user.availableToInvest} />
        <StatCard tone="emerald" icon={TrendingUp} label={t.user.earningWallet} value={formatCurrency(earningWallet)} hint={t.user.dailyProfitHere} />
        <StatCard tone="amber" icon={Lock} label={t.user.lockedCapital} value={formatCurrency(lockedWallet)} hint={t.user.returnedDay60} />
        <StatCard tone="emerald" icon={TrendingUp} label={t.user.expectedDaily} value={formatCurrency(expectedDaily)} hint={`${t.user.invested} ${formatCurrency(investedTotal)} · ${t.user.totalEarned} ${formatCurrency(totalEarned)}`} />
      </div>
      )}

      {/* Investor level (2026-12-04, Task F). */}
      {isLoading ? <Skeleton className="h-[76px] w-full rounded-2xl" /> : <LevelCard totalInvested={levelTotal} />}

      <div className="flex flex-wrap gap-2">
        <Button onClick={handleInvestClick} disabled={isLoading} className="h-11 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]">
          {t.nav.invest}
        </Button>
        <Button asChild variant="outline" className="h-11">
          <Link href="/deposit">{t.user.depositTitle}</Link>
        </Button>
        <Button asChild variant="outline" className="h-11">
          <Link href="/withdrawals">{t.user.withdrawTitle}</Link>
        </Button>
        <Button asChild variant="outline" className="h-11">
          <Link href="/wallet">{t.user.walletTitle}</Link>
        </Button>
        <Button asChild variant="outline" className="h-11">
          <Link href="/performance">{t.nav.performance}</Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <Card className="border border-border/70 bg-card/85">
          <CardHeader>
            <CardTitle>{t.user.myInvestments}</CardTitle>
            <CardDescription>Fixed 60 days · expected target 60–120% in total by tier · capital back day 60.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <RowsSkeleton count={3} />
            ) : investments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
                <p className="text-sm text-muted-foreground">{t.user.noInvestments}</p>
                <Button onClick={handleInvestClick} className="mt-4 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
                  {t.nav.invest}
                </Button>
              </div>
            ) : (
              investments.slice(0, 6).map((inv) => {
                const amountNum = toNumber(inv.amount)
                const p = calculateZamzamProfit(amountNum)
                const left = daysLeft(inv.lockUntil)
                return (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 to-transparent p-4">
                    <div>
                      <p className="font-semibold">{formatCurrency(amountNum)}{" "}<span className="text-xs font-normal text-muted-foreground">pooled plan</span></p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <StatusPill status={String(inv.status ?? "active")} />
                        <span>{`started ${formatDate(inv.createdAt)}`}{left !== null ? ` · ${left} ${t.user.daysLeft}` : ""}</span>
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(p.dailyProfit)}/day</p>
                      <p className="text-xs text-muted-foreground">{formatCurrency(p.totalProfit)} expected in 60 days</p>
                    </div>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        <Card className="border border-border/70 bg-card/85">
          <CardHeader>
            <CardTitle>{t.user.recentActivity}</CardTitle>
            <CardDescription>{t.user.transactionsHint}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <RowsSkeleton count={4} />
            ) : transactions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.user.noActivity}</p>
            ) : (
              transactions.slice(0, 8).map((tx) => {
                const amountNum = toNumber(tx.amount)
                const isOut = String(tx.type ?? "").includes("withdraw")
                return (
                  <div key={String(tx.id)} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isOut ? "bg-rose-500/15 text-rose-600 dark:text-rose-400" : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"}`}>
                        {isOut ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                      </span>
                      <div>
                        <p className="text-sm font-medium capitalize">{String(tx.type ?? "transaction").replace(/_/g, " ")}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(tx.date ?? tx.createdAt)}</p>
                      </div>
                    </div>
                    <p className={`text-sm font-semibold ${isOut ? "text-rose-500" : "text-emerald-500"}`}>
                      {isOut ? "−" : "+"}{formatCurrency(Math.abs(amountNum))}
                    </p>
                  </div>
                )
              })
            )}
            <Button asChild variant="outline" className="w-full">
              <Link href="/wallet">{t.user.walletTitle}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}
