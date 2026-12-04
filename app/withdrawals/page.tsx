"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, ArrowUpRight, Clock, Wallet } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton, StatCardsSkeleton } from "@/components/ui/page-skeletons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { getFirebaseAuth } from "@/lib/firebase"
import { getUserStats } from "@/lib/firestore-service"
import {
  createWithdrawalRequest,
  getUserWithdrawals,
  validateWithdrawalEligibility,
  type WithdrawalHistory,
} from "@/lib/withdrawal-service"
import { formatCurrency, formatDate, toNumber } from "@/lib/formatting"

const MIN_WITHDRAWAL = 10
const NETWORK_FEE = 1 // $1 TRC20 network fee (see lib/withdrawal-service.ts)

// Human-readable status labels for the history list. A fresh request is
// "pending" in Firestore (waiting for admin review) — shown as such so it
// reads as a normal history record, not a stuck banner.
const WITHDRAWAL_STATUS_LABELS: Record<WithdrawalHistory["status"], string> = {
  pending: "Pending review",
  processing: "Processing",
  approved: "Approved",
  completed: "Completed",
  rejected: "Rejected",
}

export default function WithdrawalsPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const { t } = useZamzamLanguage()

  const [availableBalance, setAvailableBalance] = useState(0)
  const [amount, setAmount] = useState("")
  const [address, setAddress] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [history, setHistory] = useState<WithdrawalHistory[]>([])

  const amountValue = Number.parseFloat(amount || "0")
  const amountValid = Number.isFinite(amountValue) && amountValue >= MIN_WITHDRAWAL
  const addressValid = address.trim().length >= 16
  const finalAmount = Math.max(0, amountValue - NETWORK_FEE)

  // (E) Shell-first: the withdrawal form is static and renders immediately;
  // only the balance cards and history wait on Firestore (skeletons).
  // While loading the balance is unknown (0), so the "exceeds balance"
  // hint stays hidden and submit stays disabled — a 0 balance must never
  // read as "you have nothing to withdraw".
  const isLoading = authLoading || loading

  const load = async () => {
    if (!user) return
    try {
      const uid = user.uid || user.id
      const [stats, wd] = await Promise.all([getUserStats(uid), getUserWithdrawals(uid)])
      setAvailableBalance(toNumber(stats?.earning_wallet) + toNumber(stats?.balance))
      setHistory(wd)
    } catch (error) {
      console.error("Failed to load withdrawals:", error)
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
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!user) return
    if (!amountValid) {
      toast({ title: "Amount too low", description: `Minimum withdrawal is ${formatCurrency(MIN_WITHDRAWAL)}.`, variant: "destructive" })
      return
    }
    if (!addressValid) {
      toast({ title: "Invalid address", description: "Enter a valid USDT wallet address.", variant: "destructive" })
      return
    }

    setSubmitting(true)
    try {
      const eligibility = await validateWithdrawalEligibility(user.uid || user.id, amountValue)
      if (!eligibility.eligible) {
        toast({ title: "Withdrawal not possible", description: eligibility.message, variant: "destructive" })
        return
      }
      const result = await createWithdrawalRequest(user.uid || user.id, amountValue, "TRC20", {
        address: address.trim(),
      })
      if (!result.success) {
        toast({ title: "Withdrawal failed", description: result.message, variant: "destructive" })
        return
      }
      // Auto-dismisses after 4.5s (see components/ui/use-toast.ts) — no popup is
      // left stuck on screen after submit.
      toast({ title: "Withdrawal requested", description: result.message, duration: 4500 })

      // (h) Withdrawal-requested email — best-effort, never blocks the flow.
      try {
        const auth = getFirebaseAuth()
        const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
        if (token) {
          await fetch("/api/email/transactional", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ template: "withdrawal_requested", amount: amountValue }),
          })
        }
      } catch {
        // email is best-effort
      }

      setAmount("")
      setAddress("")
      // Await the refresh so the new request is already in history exactly
      // once (status "pending" = Pending review) by the time the
      // confirmation toast dismisses, and the balance is up to date.
      await load()
    } catch (error: unknown) {
      toast({
        title: "Withdrawal failed",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageShell
      eyebrow="Wallet"
      title={t.user.withdrawTitle}
      description={t.user.withdrawSubtitle}
      className="max-w-5xl"
    >
      {isLoading ? (
        <StatCardsSkeleton count={3} gridClassName="grid gap-3 sm:grid-cols-3" />
      ) : (
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <Wallet className="h-3.5 w-3.5" /> {t.withdraw.availLabel}
            </p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(availableBalance)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.withdraw.availHint}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t.withdraw.minLabel}</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(MIN_WITHDRAWAL)}</p>
            <p className="mt-1 text-xs text-muted-foreground">USDT</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t.withdraw.feeLabel}</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(NETWORK_FEE)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.withdraw.feeHint}</p>
          </CardContent>
        </Card>
      </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <Card className="overflow-hidden border border-border/70 bg-card/85 shadow-lg">
          <CardHeader className="border-b border-border/60 bg-muted/20">
            <CardTitle className="flex items-center gap-2 text-xl">
              <ArrowUpRight className="h-5 w-5 text-emerald-500" />
              {t.withdraw.formTitle}
            </CardTitle>
            <CardDescription className="text-base">{t.withdraw.formText}</CardDescription>
          </CardHeader>
          <CardContent className="p-5 sm:p-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <Label htmlFor="withdraw-amount" className="text-base font-semibold">
                  {t.withdraw.amountLabel}
                </Label>
                <Input
                  id="withdraw-amount"
                  type="number"
                  min={MIN_WITHDRAWAL}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`Minimum $${MIN_WITHDRAWAL}`}
                  className="mt-2 h-12 text-lg font-semibold"
                />
                <p className="mt-2 text-sm text-muted-foreground">{t.withdraw.amountHint}</p>
                {amount !== "" && !amountValid ? (
                  <p className="mt-2 text-sm text-destructive">Enter at least {formatCurrency(MIN_WITHDRAWAL)}.</p>
                ) : null}
                {amountValid && !isLoading && amountValue > availableBalance ? (
                  <p className="mt-2 text-sm text-destructive">Amount exceeds your available balance.</p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="withdraw-address" className="text-base font-semibold">
                  {t.withdraw.addressLabel}
                </Label>
                <Input
                  id="withdraw-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="T… (your own USDT wallet address)"
                  className="mt-2 h-12 font-mono text-sm"
                />
                <p className="mt-2 text-sm text-muted-foreground">
                  {t.withdraw.addressHint}
                </p>
              </div>

              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <div className="flex items-center justify-between text-base">
                  <span className="text-muted-foreground">{t.withdraw.receiveLabel}</span>
                  <span className="font-semibold">{amountValid ? formatCurrency(finalAmount) : "—"}</span>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                <div className="text-sm text-muted-foreground">
                  <p className="font-semibold text-foreground">{t.withdraw.noteTitle}</p>
                  <p className="mt-1">{t.withdraw.noteText}</p>
                  <p className="mt-1 font-medium text-foreground">{t.withdraw.within24Hours}</p>
                </div>
              </div>

              <Button
                type="submit"
                disabled={!amountValid || !addressValid || amountValue > availableBalance || submitting || isLoading}
                className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] text-base font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
              >
                {submitting ? t.withdraw.submittingBtn : t.withdraw.submitBtn}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border border-border/70 bg-card/85">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-emerald-500" /> {t.withdraw.historyTitle}
            </CardTitle>
            <CardDescription>{t.withdraw.historyText}</CardDescription>
            <p className="mt-1 text-sm font-medium text-foreground">{t.withdraw.within24Hours}</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <RowsSkeleton count={3} />
            ) : history.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.withdraw.emptyHistory}</p>
            ) : (
              history.slice(0, 8).map((wd) => (
                <div key={wd.id} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold">{formatCurrency(toNumber(wd.amount))} USDT</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(wd.createdAt)} · {wd.method} · you receive {formatCurrency(toNumber(wd.finalAmount))}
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
                    {WITHDRAWAL_STATUS_LABELS[wd.status] ?? wd.status}
                  </span>
                </div>
              ))
            )}
            <Button asChild variant="outline" className="w-full">
              <Link href="/wallet">{t.withdraw.backWallet}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}
