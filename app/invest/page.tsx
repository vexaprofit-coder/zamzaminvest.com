"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, Clock, Lock, TrendingUp, Wallet } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton, StatValueSkeleton } from "@/components/ui/page-skeletons"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"
import { getUserStats } from "@/lib/firestore-service"
import { getUserInvestments } from "@/lib/investment-service"
import { getFirebaseAuth } from "@/lib/firebase"
import {
  ZAMZAM_MAX_INVEST,
  ZAMZAM_MIN_INVEST,
  ZAMZAM_POOLED_PLAN,
  calculateZamzamProfit,
  validateZamzamAmount,
} from "@/lib/zamzam-investment-data"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"

const formatUsd = (value: number) =>
  `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** Daily rate as the tier spec writes it: 1.00% / 1.3333% / 1.6667% / 2.00%. */
const formatDailyPct = (rate: number) => {
  const pct = rate * 100
  const trimmed = pct.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")
  const decimals = trimmed.includes(".") ? trimmed.split(".")[1].length : 0
  return `${decimals < 2 ? pct.toFixed(2) : trimmed}%`
}

const formatDate = (value: unknown) => {
  try {
    if (!value) return "—"
    if (typeof value === "object" && value !== null && "seconds" in value) {
      return new Date((value as { seconds: number }).seconds * 1000).toLocaleDateString()
    }
    return new Date(value as string | number).toLocaleDateString()
  } catch {
    return "—"
  }
}

export default function InvestPage() {
  const { user, loading: authLoading } = useAuth()
  const { t } = useZamzamLanguage()
  const router = useRouter()
  const { toast } = useToast()

  const [amount, setAmount] = useState("")
  const [walletBalance, setWalletBalance] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [riskAccepted, setRiskAccepted] = useState(false)
  const [myInvestments, setMyInvestments] = useState<Record<string, unknown>[]>([])

  const amountValue = Number.parseFloat(amount || "0")
  const preview = useMemo(
    () => calculateZamzamProfit(Number.isFinite(amountValue) ? amountValue : 0),
    [amountValue],
  )
  const validation = useMemo(() => validateZamzamAmount(amountValue), [amountValue])
  const amountValid = amount !== "" && validation.ok
  // (I) Invest/Activate with an empty (or too small) wallet goes DIRECTLY to
  // /deposit — no error toast, no dead end. The button stays clickable so the
  // user always has a way forward.
  // (E) Shell-first: the form is fully static (amount + tier preview are
  // computed locally), so it renders immediately. Only the wallet balance
  // and "My pooled investments" wait on Firestore — skeletons there.
  // While loading, the balance is unknown: the insufficient-funds hint
  // stays hidden and Activate stays disabled so a 0 balance never
  // mis-routes the user to /deposit.
  const canActivate = amountValid && riskAccepted && !submitting && !loading

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    const load = async () => {
      try {
        const [stats, investments] = await Promise.all([
          getUserStats(user.uid || user.id),
          getUserInvestments(user.uid || user.id),
        ])
        setWalletBalance(Number(stats?.balance ?? 0))
        setMyInvestments(investments as Record<string, unknown>[])
      } catch (error) {
        console.error("Failed to load invest data:", error)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user, authLoading, router])

  const handleActivate = async () => {
    if (!user) {
      toast({ title: t.invest.loginRequired, variant: "destructive" })
      router.push("/login")
      return
    }
    if (!amountValid) {
      toast({ title: "Amount not valid", description: validation.error ?? "", variant: "destructive" })
      return
    }
    if (!riskAccepted) {
      toast({ title: "Risk acknowledgement required", description: "Please read and accept the risk warning first.", variant: "destructive" })
      return
    }
    if (walletBalance < amountValue) {
      // (I) Empty / too-small wallet: straight to /deposit, no error toast.
      router.push("/deposit")
      return
    }

    setSubmitting(true)
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Authentication required. Please log in again.")

      const response = await fetch("/api/investments/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: ZAMZAM_POOLED_PLAN.id,
          amount: amountValue,
          durationDays: ZAMZAM_POOLED_PLAN.durationDays,
        }),
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || "Failed to create investment")

      toast({
        title: t.invest.success,
        description: `Expected daily profit of ${formatUsd(preview.dailyProfit)} will be credited automatically.`,
      })
      setAmount("")
      setRiskAccepted(false)
      router.push("/dashboard")
    } catch (error: unknown) {
      toast({
        title: "Investment failed",
        description: error instanceof Error ? error.message : "Unable to start investment",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageShell eyebrow="Zamzam Pooled Plan" title={t.invest.title} description={t.invest.subtitle} className="max-w-5xl">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t.invest.walletBalance}</p>
            {loading ? (
              <StatValueSkeleton />
            ) : (
              <p className="mt-2 text-2xl font-semibold">{formatUsd(walletBalance)}</p>
            )}
            <Link href="/deposit" className="mt-1 inline-block text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400">
              {t.invest.needDeposit}
            </Link>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Fixed duration</p>
            <p className="mt-2 text-2xl font-semibold">60 days</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.invest.capitalLocked}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Target return</p>
            <p className="mt-2 text-2xl font-semibold">60–120% in 60 days</p>
            <p className="mt-1 text-xs text-muted-foreground">Expected / target — not a guarantee</p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <Card className="overflow-hidden border border-border/70 bg-card/85 shadow-lg">
          <CardHeader className="border-b border-border/60 bg-muted/20">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-500" />
              {ZAMZAM_POOLED_PLAN.name}
            </CardTitle>
            <CardDescription>
              One pooled investment — the company allocates across Property, Mobile &amp; Electronics Trading, Trading
              and Perfumes. No project picker, no duration picker.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 p-5 sm:p-6">
            <div>
              <Label htmlFor="invest-amount" className="text-sm font-medium">
                {t.invest.amountLabel}
              </Label>
              <Input
                id="invest-amount"
                type="number"
                min={ZAMZAM_MIN_INVEST}
                max={ZAMZAM_MAX_INVEST}
                step="10"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="100 – 1,000,000"
                className="mt-2 h-12 text-lg font-semibold"
              />
              <p className="mt-2 text-xs text-muted-foreground">{t.invest.amountHint}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[100, 500, 1000, 5000, 10000].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => setAmount(String(quick))}
                    className="min-h-11 rounded-full border border-border bg-muted/40 px-4 py-2.5 text-xs font-medium hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400"
                  >
                    {formatUsd(quick)}
                  </button>
                ))}
              </div>
              {amountValid ? (
                <p className="mt-3 rounded-xl border border-[#C9A227]/40 bg-[#f3e8cf]/60 px-3 py-2 text-sm font-semibold dark:bg-amber-400/10">
                  Your tier: {t.tiers.names[preview.tier.id]} — {Math.round(preview.totalProfitRate * 100)}% in 60 days
                  ({formatDailyPct(preview.dailyProfitRate)} / day)
                </p>
              ) : null}
              {amount !== "" && !validation.ok ? (
                <p className="mt-2 text-sm text-destructive">{validation.error}</p>
              ) : null}
              {amountValid && !loading && walletBalance < amountValue ? (
                <p className="mt-2 text-sm text-destructive">{t.invest.insufficient}</p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{t.invest.dailyProfit}</p>
                <p className="mt-2 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {amountValid ? formatUsd(preview.dailyProfit) : "—"}
                </p>
                <p className="text-xs text-muted-foreground">per day</p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{t.invest.totalProfit}</p>
                <p className="mt-2 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {amountValid ? formatUsd(preview.totalProfit) : "—"}
                </p>
                <p className="text-xs text-muted-foreground">{amountValid ? `${t.tiers.names[preview.tier.id]} · ${Math.round(preview.totalProfitRate * 100)}% target` : "—"}</p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{t.invest.totalReturn}</p>
                <p className="mt-2 text-lg font-bold">{amountValid ? formatUsd(preview.totalReturn) : "—"}</p>
                <p className="text-xs text-muted-foreground">day 60</p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">{t.invest.confirmTitle}: </span>
              {t.risk.short}{" "}
              <Link href="/risk-disclosure" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                {t.risk.readMore}
              </Link>
            </p>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
              <Checkbox checked={riskAccepted} onCheckedChange={(v) => setRiskAccepted(v === true)} className="mt-0.5" />
              <span className="text-sm leading-relaxed">{t.invest.confirmText}</span>
            </label>

            <Button
              onClick={handleActivate}
              disabled={!canActivate}
              className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] text-base font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
            >
              {submitting ? t.invest.activating : t.invest.activate}
            </Button>
            {!riskAccepted && amountValid ? (
              <p className="text-center text-xs text-muted-foreground">Accept the risk warning above to activate.</p>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border border-border/70 bg-card/85">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-emerald-500" />
                60-day timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {t.how.timeline.map((point) => (
                <div key={point.day} className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <div>
                    <p className="text-sm font-semibold">{point.day}</p>
                    <p className="text-xs text-muted-foreground">{point.text}</p>
                  </div>
                </div>
              ))}
              <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <div>
                  <p className="text-sm font-semibold">Daily profit</p>
                  <p className="text-xs text-muted-foreground">Credited to your earning wallet every day.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/70 bg-card/85">
            <CardHeader>
              <CardTitle className="text-base">My pooled investments</CardTitle>
              <CardDescription>Your active and past Zamzam pooled investments.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <RowsSkeleton count={3} />
              ) : myInvestments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No investments yet. Activate your first pooled investment above.
                </p>
              ) : (
                myInvestments.slice(0, 5).map((inv) => {
                  const amountNum = Number(inv.amount ?? 0)
                  const p = calculateZamzamProfit(amountNum)
                  // Show the rate STORED on the investment (tier-locked at
                  // creation); only fall back to current tier maths for docs
                  // that lack stored values, so old investments keep their
                  // old rate on screen too.
                  const storedDaily = Number(inv.dailyProfit ?? 0)
                  const storedTotal = Number(inv.totalProfit ?? 0)
                  const daily = storedDaily > 0 ? storedDaily : p.dailyProfit
                  const total = storedTotal > 0 ? storedTotal : p.totalProfit
                  return (
                    <div key={String(inv.id)} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
                      <div>
                        <p className="text-sm font-semibold">{formatUsd(amountNum)}</p>
                        <p className="text-xs text-muted-foreground">
                          {String(inv.status ?? "active")} · {String(inv.tierName ?? p.tier.name)} · started{" "}
                          {formatDate(inv.createdAt)}
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatUsd(daily)}/day
                        </p>
                        <p className="text-xs text-muted-foreground">{formatUsd(total)} in 60 days</p>
                      </div>
                    </div>
                  )
                })
              )}
              <Button asChild variant="outline" className="w-full">
                <Link href="/dashboard">View dashboard</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border border-emerald-500/20 bg-emerald-500/5">
            <CardContent className="flex items-start gap-3 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
              <p className="text-sm leading-relaxed text-muted-foreground">
                Deposit with USDT on the{" "}
                <Link href="/deposit" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">
                  Deposit page
                </Link>{" "}
                — the wallet address and QR code are published there.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  )
}
