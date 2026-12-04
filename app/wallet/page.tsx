"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowDownRight, ArrowUpRight, Clock, Lock, RefreshCw, TrendingUp, Wallet } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton, StatCardsSkeleton } from "@/components/ui/page-skeletons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { getUserStats, getTransactionsByUser, type UserStats } from "@/lib/firestore-service"
import { getUserWithdrawals, type WithdrawalHistory } from "@/lib/withdrawal-service"
import { getUserInvestments } from "@/lib/investment-service"
import { calculateZamzamProfit } from "@/lib/zamzam-investment-data"
import { formatCurrency, formatDate, toNumber } from "@/lib/formatting"

type TxFilter = "all" | "deposits" | "profit" | "investments" | "withdrawals"

const txMatchesFilter = (tx: Record<string, unknown>, filter: TxFilter): boolean => {
  if (filter === "all") return true
  const type = String(tx.type ?? "").toLowerCase()
  if (filter === "deposits") return type.includes("deposit") || type.includes("topup") || type.includes("top_up")
  if (filter === "profit") return type.includes("profit") || type.includes("earning") || type.includes("bonus") || type.includes("credit")
  if (filter === "investments") return type.includes("invest")
  if (filter === "withdrawals") return type.includes("withdraw")
  return true
}

export default function WalletPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { t } = useZamzamLanguage()
  const [stats, setStats] = useState<UserStats | null>(null)
  const [transactions, setTransactions] = useState<Record<string, unknown>[]>([])
  const [withdrawals, setWithdrawals] = useState<WithdrawalHistory[]>([])
  const [investedTotal, setInvestedTotal] = useState(0)
  const [expectedDaily, setExpectedDaily] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [txFilter, setTxFilter] = useState<TxFilter>("all")

  const filteredTransactions = transactions.filter((tx) => txMatchesFilter(tx, txFilter))

  const load = async () => {
    if (!user) return
    const uid = user.uid || user.id
    try {
      const [s, tx, wd, inv] = await Promise.all([
        getUserStats(uid),
        getTransactionsByUser(uid),
        getUserWithdrawals(uid),
        getUserInvestments(uid),
      ])
      setStats(s)
      setTransactions(tx as Record<string, unknown>[])
      setWithdrawals(wd)
      const activeInv = (inv as Record<string, unknown>[]).filter(
        (i) => (i.status ?? "active") === "active",
      )
      setInvestedTotal(activeInv.reduce((sum, i) => sum + toNumber(i.amount), 0))
      // Each investment's own stored daily credit (tier-locked at creation);
      // fall back to the tier of its amount for docs without a stored value.
      setExpectedDaily(
        activeInv.reduce(
          (sum, i) =>
            sum +
            (toNumber(i.dailyProfit) > 0
              ? toNumber(i.dailyProfit)
              : calculateZamzamProfit(toNumber(i.amount)).dailyProfit),
          0,
        ),
      )
    } catch (error) {
      console.error("Failed to load wallet:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router])

  // (E) Shell-first: PageShell + action buttons render immediately; only
  // the data areas show skeletons while auth / Firestore load. The 4
  // queries already run in parallel (Promise.all in load()).
  const isLoading = authLoading || loading

  const balance = toNumber(stats?.balance)
  const earningWallet = toNumber(stats?.earning_wallet)
  const lockedWallet = toNumber(stats?.locked_wallet)
  const totalEarned = toNumber(stats?.totalEarned)

  return (
    <PageShell
      eyebrow="Wallet"
      title={t.user.walletTitle}
      description={t.user.walletSubtitle}
      className="max-w-6xl"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]">
          <Link href="/deposit">{t.nav.deposit} USDT</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/withdrawals">{t.user.withdrawTitle}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/invest">{t.nav.invest}</Link>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={refreshing}
          onClick={() => {
            setRefreshing(true)
            load()
          }}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          {t.user.refresh}
        </Button>
      </div>

      {isLoading ? (
        <StatCardsSkeleton count={4} />
      ) : (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <Wallet className="h-3.5 w-3.5" /> {t.user.mainWallet}
            </p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(balance)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.user.availableToInvest}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5" /> {t.user.earningWallet}
            </p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(earningWallet)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.user.dailyProfitHere} · {t.user.totalEarned} {formatCurrency(totalEarned)}</p>
            <p className="mt-1 text-xs font-medium text-foreground">{t.withdraw.within24Hours}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <Lock className="h-3.5 w-3.5" /> {t.user.lockedCapital}
            </p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(lockedWallet)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.user.returnedDay60}</p>
          </CardContent>
        </Card>
        <Card className="border border-emerald-500/25 bg-emerald-500/5">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5" /> {t.user.expectedDaily}
            </p>
            <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(expectedDaily)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.user.invested} {formatCurrency(investedTotal)}</p>
          </CardContent>
        </Card>
      </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <Card className="border border-border/70 bg-card/85">
          <CardHeader>
            <CardTitle>{t.user.transactions}</CardTitle>
            <CardDescription>{t.user.transactionsHint}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.user.transactions}>
              {(
                [
                  { key: "all", label: t.user.filterAll },
                  { key: "deposits", label: t.user.filterDeposits },
                  { key: "profit", label: t.user.filterProfit },
                  { key: "investments", label: t.user.filterInvestments },
                  { key: "withdrawals", label: t.user.filterWithdrawals },
                ] as { key: TxFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setTxFilter(f.key)}
                  aria-pressed={txFilter === f.key}
                  className={`min-h-11 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors ${
                    txFilter === f.key
                      ? "bg-[#E8C15A] text-black dark:bg-[#0B2E26] dark:text-[#E8C15A]"
                      : "border border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {isLoading ? (
              <RowsSkeleton count={4} />
            ) : filteredTransactions.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.user.noTransactions}</p>
            ) : (
              filteredTransactions.slice(0, 12).map((tx) => {
                const amountNum = toNumber(tx.amount)
                const isOut = String(tx.type ?? "").includes("withdraw") || String(tx.type ?? "").includes("invest")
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
                        <p className="text-xs text-muted-foreground">
                          {formatDate(tx.date ?? tx.createdAt)} · {String(tx.status ?? "")}
                        </p>
                      </div>
                    </div>
                    <p className={`text-sm font-semibold ${isOut ? "text-rose-500" : "text-emerald-500"}`}>
                      {isOut ? "−" : "+"}{formatCurrency(Math.abs(amountNum))}
                    </p>
                  </div>
                )
              })
            )}
          </CardContent>
        </Card>

        <Card className="border border-border/70 bg-card/85">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-500" /> {t.user.withdrawals}
            </CardTitle>
            <CardDescription>{t.user.withdrawalsHint}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <RowsSkeleton count={3} />
            ) : withdrawals.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.user.noWithdrawals}</p>
            ) : (
              withdrawals.slice(0, 8).map((wd) => (
                <div key={wd.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold">{formatCurrency(toNumber(wd.amount))} USDT</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(wd.createdAt)} · {wd.method} · fee {formatCurrency(toNumber(wd.networkFee))}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                      wd.status === "completed"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : wd.status === "rejected"
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {wd.status}
                  </span>
                </div>
              ))
            )}
            <Button asChild variant="outline" className="w-full">
              <Link href="/withdrawals">New withdrawal request</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}
