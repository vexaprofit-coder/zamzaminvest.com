"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowDownRight, ArrowUpRight, Lock, TrendingUp, Wallet } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { InvestmentAssistantChat } from "@/components/investment-assistant-chat"
import { useAuth } from "@/contexts/auth-context"
import { getUserStats, getTransactionsByUser, type UserStats } from "@/lib/firestore-service"
import { getUserInvestments } from "@/lib/investment-service"
import { calculateZamzamProfit } from "@/lib/zamzam-investment-data"
import { formatCurrency, formatDate, toNumber, type DateLike } from "@/lib/formatting"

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

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    )
  }

  const balance = toNumber(stats?.balance)
  const earningWallet = toNumber(stats?.earning_wallet)
  const lockedWallet = toNumber(stats?.locked_wallet)
  const totalEarned = toNumber(stats?.totalEarned)

  return (
    <PageShell
      eyebrow="Zamzam Invest"
      title={`Welcome back, ${user?.firstName || user?.displayName || "Investor"}`}
      description="Your pooled Zamzam investment at a glance — one plan, 60 days, daily profit."
      className="max-w-6xl"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <Wallet className="h-3.5 w-3.5" /> Main wallet
            </p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(balance)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Available to invest or withdraw</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5" /> Earning wallet
            </p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(earningWallet)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Daily profit credited here</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> Locked capital
            </p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(lockedWallet)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Capital locked for 60 days</p>
          </CardContent>
        </Card>
        <Card className="border border-emerald-500/25 bg-emerald-500/5">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5" /> Expected daily profit
            </p>
            <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(expectedDaily)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              On {formatCurrency(investedTotal)} invested · total earned {formatCurrency(totalEarned)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]">
          <Link href="/invest">Invest — pooled plan</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/deposit">Deposit USDT</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/withdrawals">Withdraw</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/wallet">Wallet details</Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <Card className="border border-border/70 bg-card/85">
          <CardHeader>
            <CardTitle>My pooled investments</CardTitle>
            <CardDescription>Fixed 60 days · expected target 15–30% in total by tier · capital back day 60.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {investments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
                <p className="text-sm text-muted-foreground">No investments yet.</p>
                <Button asChild className="mt-4 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
                  <Link href="/invest">Start your first investment</Link>
                </Button>
              </div>
            ) : (
              investments.slice(0, 6).map((inv) => {
                const amountNum = toNumber(inv.amount)
                const p = calculateZamzamProfit(amountNum)
                const left = daysLeft(inv.lockUntil)
                return (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
                    <div>
                      <p className="font-semibold">{formatCurrency(amountNum)} <span className="text-xs font-normal text-muted-foreground">pooled plan</span></p>
                      <p className="text-xs text-muted-foreground">
                        {String(inv.status ?? "active")} · started {formatDate(inv.createdAt)}
                        {left !== null ? ` · ${left} days left` : ""}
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
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest wallet and investment activity.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {transactions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet. Deposit USDT to get started.</p>
            ) : (
              transactions.slice(0, 8).map((tx) => {
                const amountNum = toNumber(tx.amount)
                const isOut = String(tx.type ?? "").includes("withdraw")
                return (
                  <div key={String(tx.id)} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      {isOut ? (
                        <ArrowUpRight className="h-4 w-4 text-rose-500" />
                      ) : (
                        <ArrowDownRight className="h-4 w-4 text-emerald-500" />
                      )}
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
              <Link href="/wallet">View full wallet</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
      <InvestmentAssistantChat />
    </PageShell>
  )
}
