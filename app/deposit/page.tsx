"use client"

import type React from "react"

import Image from "next/image"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { addDoc, collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { AlertTriangle, Check, CheckCircle, ClipboardPaste, Clock, Copy, Info, Loader2, MessageCircle, RefreshCw, Wallet, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton } from "@/components/ui/page-skeletons"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { db, getFirebaseAuth } from "@/lib/firebase"
import { formatCurrency, formatDate } from "@/lib/formatting"
import { ZAMZAM_DEPOSIT, getZamzamTrc20Wallet, isZamzamTrc20WalletConfigured } from "@/lib/zamzam-config"

/**
 * TRC20 wallet — SINGLE SOURCE OF TRUTH.
 * getZamzamTrc20Wallet(): env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET first, then
 * lib/zamzam-config.ts ZAMZAM_DEPOSIT.trc20WalletAddress. NEVER hard-code an
 * address here. REUSE DECISION (Gamca, 2026-12-01 14:35): the live wallet is
 * the original TRC20 wallet TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS —
 * Gamca's own public wallet. QR: ZAMZAM_DEPOSIT.qrImage
 * (/zamzam-trc20-qr.png), generated + decode-verified 2026-12-01 to encode
 * exactly this address.
 */
const TRC20_WALLET_ADDRESS = getZamzamTrc20Wallet()
const isWalletConfigured = isZamzamTrc20WalletConfigured()


// Deposit inputs must read as typeable fields in both themes (owner
// screenshot 2026-12-13): the base Input is bg-background with a faint
// border, and in dark mode card/background are near-identical, so the
// fields blended into the page. Distinct surface + strong border +
// readable placeholder + gold focus ring, scoped to this page.
const DEPOSIT_INPUT_CLASS =
  "border-2 border-black/30 bg-white text-black shadow-sm placeholder:text-black/50 focus-visible:border-[#C9A227] focus-visible:ring-2 focus-visible:ring-[#E8C15A]/70 focus-visible:ring-offset-0 dark:border-white/40 dark:bg-white/10 dark:text-white dark:placeholder:text-white/60"
// Built-in fallback. The live value comes from Firestore `settings/deposit`
// (Admin Settings page) when the doc exists and the published rules allow
// the read; otherwise this default applies.
const DEFAULT_MIN_DEPOSIT_USDT = 100

interface DepositHistoryItem {
  id: string
  amount: number
  status: string
  method?: string
  transactionId?: string
  txid?: string
  receivedAmount?: number
  approvalSource?: string
  autoVerifyReason?: string
  createdAt?: { seconds: number }
  submittedAt?: { seconds: number }
}

const DEPOSIT_STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  approved: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  completed: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  rejected: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
}

const DepositPage = () => {
  const [amount, setAmount] = useState("")
  const [transactionId, setTransactionId] = useState("")
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const { t } = useZamzamLanguage()
  const [history, setHistory] = useState<DepositHistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyRefreshing, setHistoryRefreshing] = useState(false)
  // Live minimum deposit (Admin Settings → settings/deposit). Falls back to
  // the built-in 100 USDT when the doc is missing or unreadable.
  const [minDepositUsdt, setMinDepositUsdt] = useState(DEFAULT_MIN_DEPOSIT_USDT)
  // TRC20 auto-approval (2026-12-13): per-pending-deposit txid input,
  // verifying spinner and result message.
  const [verifyTxids, setVerifyTxids] = useState<Record<string, string>>({})
  const [verifyingId, setVerifyingId] = useState<string | null>(null)
  const [verifyMessages, setVerifyMessages] = useState<Record<string, { ok: boolean; text: string }>>({})
  const [submittedBanner, setSubmittedBanner] = useState<{ ok: boolean; text: string } | null>(null)
  // Just-submitted deposit row: highlighted briefly after the page
  // scrolls down to the history section (owner request 2026-12-14).
  const [highlightDepositId, setHighlightDepositId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getDoc(doc(db, "settings", "deposit"))
      .then((snap) => {
        if (cancelled || !snap.exists()) return
        const value = Number((snap.data() as Record<string, unknown>).minDepositUsdt)
        if (Number.isFinite(value) && value >= DEFAULT_MIN_DEPOSIT_USDT && value <= 1_000_000) {
          setMinDepositUsdt(Math.floor(value))
        }
      })
      .catch(() => {
        // Rules not published yet or doc missing — keep the default.
      })
    return () => {
      cancelled = true
    }
  }, [])

  const loadHistory = async () => {
    if (!user) return
    try {
      const snapshot = await getDocs(
        query(collection(db, "deposits"), where("userId", "==", user.uid || user.id)),
      )
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DepositHistoryItem, "id">) }))
      rows.sort((a, b) => (b.createdAt?.seconds ?? b.submittedAt?.seconds ?? 0) - (a.createdAt?.seconds ?? a.submittedAt?.seconds ?? 0))
      setHistory(rows)
    } catch (error) {
      console.error("Failed to load deposit history:", error)
    } finally {
      setHistoryLoading(false)
      setHistoryRefreshing(false)
    }
  }

  useEffect(() => {
    if (!user) return
    loadHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const depositAmount = Number.parseFloat(amount || "0")
  const amountIsValid = Number.isFinite(depositAmount) && depositAmount >= minDepositUsdt
  // Transaction ID is required (owner decision 2026-12-13): no deposit
  // submission without a valid 64-hex txid. Existing pending deposits
  // without one keep the history verify UI below.
  const txidIsValid = /^[0-9a-fA-F]{64}$/.test(transactionId.trim())
  const formReady = amountIsValid && txidIsValid && isWalletConfigured

  const logActivity = async (activityType: string, metadata?: Record<string, unknown>, totalAmount?: number) => {
    if (!user) return

    try {
      // /api/log-activity now requires a Bearer ID token (security audit,
      // 2026-12-04) — without it the call 401s and is silently skipped.
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      await fetch("/api/log-activity", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          userId: user.uid || user.id,
          userEmail: user.email,
          activityType,
          metadata,
          amount: totalAmount,
        }),
      })
    } catch (error) {
      console.error("Failed to log activity:", error)
    }
  }

  // (M2) Wait for auth state to resolve before redirecting: on a direct
  // /deposit load `user` is null while Firebase is still resolving, and
  // redirecting/rendering the logged-out screen immediately flashes it.
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
    }
  }, [user, authLoading, router])

  const copyToClipboard = async () => {
    if (!isWalletConfigured) return
    try {
      await navigator.clipboard.writeText(TRC20_WALLET_ADDRESS)
      setCopied(true)
      toast({ title: t.deposit.copiedToast, duration: 2000 })
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ title: t.deposit.copyFailedToast, variant: "destructive" })
    }
  }

  const pasteTransactionId = async () => {
    try {
      const text = await navigator.clipboard.readText()
      const match = text.match(/[0-9a-fA-F]{64}/)
      if (match) {
        setTransactionId(match[0])
      } else {
        toast({ title: t.deposit.pasteTxFailed, variant: "destructive" })
      }
    } catch {
      toast({ title: t.deposit.pasteTxFailed, variant: "destructive" })
    }
  }

  // Ask the server to verify a pending deposit's TRC20 transaction on
  // chain and auto-approve it. Every non-approved outcome keeps the
  // deposit pending for admin manual review.
  const verifyTrc20 = async (depositId: string, txid: string): Promise<{ status: string; reason: string }> => {
    const auth = getFirebaseAuth()
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
    const res = await fetch("/api/deposits/verify-trc20", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ depositId, txid }),
    })
    const data = await res.json().catch(() => ({}))
    return { status: String(data?.status || ""), reason: String(data?.reason || "") }
  }

  const verifyStatusText = (status: string, reason: string): string =>
    status === "approved"
      ? t.deposit.autoApproved
      : status === "not_found_yet"
        ? t.deposit.autoNotFound
        : status === "already_used"
          ? t.deposit.autoAlreadyUsed
          : status === "tx_failed"
            ? t.deposit.autoTxFailed
            : status === "invalid_txid"
              ? t.deposit.autoInvalidTxid
              : status === "manual_review"
                ? reason.includes("mismatch") || reason.includes("below_minimum")
                  ? t.deposit.autoMismatch
                  : t.deposit.autoManualReview
                : t.deposit.autoRetry

  const handleVerifyTrc20 = async (deposit: DepositHistoryItem) => {
    const txid = (verifyTxids[deposit.id] ?? deposit.txid ?? deposit.transactionId ?? "").trim()
    if (!/^[0-9a-fA-F]{64}$/.test(txid)) {
      setVerifyMessages((prev) => ({ ...prev, [deposit.id]: { ok: false, text: t.deposit.autoInvalidTxid } }))
      return
    }
    setVerifyingId(deposit.id)
    setVerifyMessages((prev) => ({ ...prev, [deposit.id]: { ok: true, text: t.deposit.autoVerifying } }))
    try {
      const { status, reason } = await verifyTrc20(deposit.id, txid)
      const text = verifyStatusText(status, reason)
      setVerifyMessages((prev) => ({ ...prev, [deposit.id]: { ok: status === "approved", text } }))
      if (status === "approved") {
        toast({ title: t.deposit.autoApproved, duration: 5000 })
      }
      void loadHistory()
    } catch {
      setVerifyMessages((prev) => ({ ...prev, [deposit.id]: { ok: false, text: t.deposit.autoRetry } }))
    } finally {
      setVerifyingId(null)
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)

    if (!isWalletConfigured) {
      toast({ title: t.deposit.walletMisconfigured, variant: "destructive" })
      setLoading(false)
      return
    }

    if (!user) {
      toast({
        title: "Login required",
        description: "Please log in to submit a deposit.",
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    if (!amountIsValid) {
      toast({
        title: t.deposit.amountTooLow.replace("{min}", formatCurrency(minDepositUsdt)),
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    const txid = transactionId.trim()
    if (!/^[0-9a-fA-F]{64}$/.test(txid)) {
      toast({
        title: t.deposit.txLabel,
        description: t.deposit.autoInvalidTxid,
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    try {
      const depositRef = await addDoc(collection(db, "deposits"), {
        userId: user.uid || user.id,
        userEmail: user.email,
        amount: depositAmount,
        transactionId: txid,
        reference: txid,
        status: "pending",
        method: "TRC20",
        walletAddress: TRC20_WALLET_ADDRESS,
        createdAt: new Date(),
        submittedAt: new Date(),
        type: "wallet_topup",
      })

      await logActivity(
        "deposit",
        {
          method: "TRC20",
          transactionId: txid,
          type: "wallet_topup",
        },
        depositAmount,
      )

      // Transaction ID is required at creation: verify on-chain
      // immediately so a correct payment auto-approves in one step.
      let verifyStatus = ""
      try {
        const result = await verifyTrc20(depositRef.id, txid)
        verifyStatus = result.status
        const text = verifyStatusText(result.status, result.reason)
        setVerifyMessages((prev) => ({ ...prev, [depositRef.id]: { ok: result.status === "approved", text } }))
        setSubmittedBanner({ ok: result.status === "approved", text })
        toast({ title: text, duration: 6000 })
      } catch {
        setVerifyMessages((prev) => ({ ...prev, [depositRef.id]: { ok: false, text: t.deposit.autoRetry } }))
        setSubmittedBanner({ ok: false, text: t.deposit.autoRetry })
        toast({ title: t.deposit.autoRetry, duration: 6000 })
      }

      // (c) Deposit-received email — best-effort, never blocks the flow.
      // Skipped when auto-approved: the server already sent the
      // deposit-approved email.
      if (verifyStatus !== "approved") {
        try {
          const auth = getFirebaseAuth()
          const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
          if (token) {
            await fetch("/api/email/transactional", {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ template: "deposit_received", amount: depositAmount }),
            })
          }
        } catch {
          // email is best-effort
        }
      }

      setAmount("")
      setTransactionId("")

      // Land the user on their new deposit in the history below —
      // whatever the outcome (auto-approved, retry, manual review) —
      // instead of redirecting away (owner request 2026-12-14). Await
      // the refresh first so the new row is rendered before scrolling.
      await loadHistory()
      setHighlightDepositId(depositRef.id)
      window.requestAnimationFrame(() => {
        document
          .getElementById("deposit-history")
          ?.scrollIntoView({ behavior: "smooth", block: "start" })
      })
      window.setTimeout(() => setHighlightDepositId(null), 5000)
    } catch (error) {
      console.error("Error creating deposit:", error)
      toast({ title: t.deposit.submitFailedToast, variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  // While auth is resolving (or the silent redirect to /login is pending),
  // show the page shell with skeletons — never the logged-out screen, so a
  // direct /deposit load never flashes "Please log in to make a deposit".
  if (authLoading || !user) {
    return (
      <PageShell
        eyebrow="Wallet Funding"
        title={t.user.depositTitle}
        description={t.user.depositSubtitle}
        className="max-w-6xl"
      >
        <RowsSkeleton count={3} />
      </PageShell>
    )
  }

  return (
    <PageShell
      eyebrow="Wallet Funding"
      title={t.user.depositTitle}
      description={t.user.depositSubtitle}
      className="max-w-6xl"
    >
      {/* One obvious path: send -> transaction ID -> submit. */}
      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Deposit steps">
        {[
          { label: t.deposit.flowSend, done: amountIsValid },
          { label: t.deposit.flowTx, done: txidIsValid },
          { label: t.deposit.flowSubmit, done: formReady },
        ].map((step, i) => (
          <li
            key={step.label}
            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 px-2 py-2 text-center text-xs font-semibold sm:text-sm ${
              step.done
                ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-border bg-card/80 text-muted-foreground"
            }`}
          >
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${step.done ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"}`}>
              {step.done ? <Check className="h-3 w-3" /> : i + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </li>
        ))}
      </ol>

      {submittedBanner ? (
        <div
          role="status"
          className={`mb-6 flex items-start gap-3 rounded-2xl border-2 p-4 text-sm font-medium ${
            submittedBanner.ok
              ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
              : "border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200"
          }`}
        >
          {submittedBanner.ok ? <CheckCircle className="mt-0.5 h-5 w-5 shrink-0" /> : <Clock className="mt-0.5 h-5 w-5 shrink-0" />}
          <p>{submittedBanner.text}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden border border-border/70 bg-card/85 shadow-lg">
            <CardHeader className="border-b border-border/60 bg-muted/20">
              <CardTitle className="text-xl">{t.deposit.step1Title}</CardTitle>
              <CardDescription className="text-base">{t.deposit.step1Text}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
                <div className="rounded-[24px] border border-border/70 bg-background/70 p-4 text-center">
                  <p className="text-base font-semibold text-foreground">{t.deposit.qrLabel}</p>
                  <div className="mt-4 inline-flex rounded-[20px] border border-border/70 bg-white p-3">
                    <Image
                      src={ZAMZAM_DEPOSIT.qrImage}
                      alt="Zamzam Invest TRC20 wallet QR code"
                      width={200}
                      height={200}
                      className="rounded-lg"
                    />
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{t.deposit.qrHint}</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label className="text-base font-semibold">{t.deposit.addressLabel}</Label>
                    <div className="mt-2 flex gap-2">
                      <Input
                        value={TRC20_WALLET_ADDRESS}
                        readOnly
                        dir="ltr"
                        className={`h-12 text-left font-mono text-[11px] sm:text-xs ${DEPOSIT_INPUT_CLASS}`}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={copyToClipboard}
                        disabled={!isWalletConfigured}
                        className="h-12 min-w-24 px-4 text-sm font-semibold"
                      >
                        {copied ? <CheckCircle className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                        <span className="ms-1.5">{copied ? t.deposit.copiedBtn : t.deposit.copyBtn}</span>
                      </Button>
                    </div>
                    {!isWalletConfigured ? (
                      <p className="mt-2 text-sm font-medium text-destructive">{t.deposit.walletMisconfigured}</p>
                    ) : null}
                  </div>

                  <div>
                    <Label htmlFor="amount" className="text-base font-semibold">
                      {t.deposit.amountLabel}
                    </Label>
                    <div className="relative mt-2">
                      <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-lg font-semibold text-muted-foreground">$</span>
                    <Input
                      id="amount"
                      type="number"
                      inputMode="decimal"
                      min={minDepositUsdt}
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder={`Minimum $${minDepositUsdt}`}
                      disabled={!isWalletConfigured}
                      aria-invalid={amount !== "" && !amountIsValid}
                      className={`h-12 ps-8 text-lg font-semibold ${DEPOSIT_INPUT_CLASS}`}
                    />
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{t.deposit.amountHint}</p>
                    {amount && !amountIsValid ? (
                      <p className="mt-2 text-sm font-medium text-destructive">
                        {t.deposit.amountTooLow.replace("{min}", formatCurrency(minDepositUsdt))}
                      </p>
                    ) : null}
                  </div>

                  <div className="rounded-[24px] border border-emerald-500/20 bg-emerald-500/10 p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                      <div className="space-y-1 text-sm text-muted-foreground">
                        <p className="font-semibold text-foreground">{t.deposit.warnTitle}</p>
                        <p>{t.deposit.warn1}</p>
                        <p>{t.deposit.warn2}</p>
                        <p>{t.deposit.warn3}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="overflow-hidden border border-border/70 bg-card/85 shadow-lg">
            <CardHeader className="border-b border-border/60 bg-muted/20">
              <CardTitle className="text-xl">{t.deposit.step2Title}</CardTitle>
              <CardDescription className="text-base">{t.deposit.step2Text}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div>
                <Label htmlFor="transactionId" className="text-base font-semibold">
                  {t.deposit.txLabel}
                </Label>
                <div className="mt-2 flex gap-2">
                <Input
                  id="transactionId"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder={t.deposit.autoTxPlaceholder}
                  dir="ltr"
                  required
                  aria-invalid={transactionId.trim() !== "" && !txidIsValid}
                  disabled={!isWalletConfigured}
                  className={`h-12 flex-1 font-mono text-sm ${DEPOSIT_INPUT_CLASS}`}
                />
                <Button type="button" variant="outline" onClick={() => void pasteTransactionId()} className="h-12 shrink-0 px-4 text-sm font-semibold">
                  <ClipboardPaste className="h-4 w-4" />
                  <span className="ms-1.5">{t.deposit.pasteTxBtn}</span>
                </Button>
                </div>
                <div className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{t.deposit.txHint}</p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                  {txidIsValid ? (
                    <p className="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle className="h-4 w-4" /> {t.deposit.txValid}
                    </p>
                  ) : transactionId.trim() !== "" ? (
                    <p className="font-medium text-destructive">{t.deposit.autoInvalidTxid}</p>
                  ) : (
                    <span />
                  )}
                  <span className="shrink-0 font-mono text-xs text-muted-foreground" dir="ltr">
                    {transactionId.trim().length}/64
                  </span>
                </div>
              </div>

            </CardContent>
          </Card>

          <Card className="overflow-hidden border border-border/70 bg-card/85 shadow-lg">
            <CardHeader className="border-b border-border/60 bg-muted/20">
              <CardTitle className="text-xl">{t.deposit.step3Title}</CardTitle>
              <CardDescription className="text-base">{t.deposit.step3Text}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="divide-y divide-border/60 rounded-2xl border border-border/70 bg-muted/30">
                <div className="flex items-center justify-between gap-3 p-4">
                  <span className="text-base text-muted-foreground">{t.deposit.summaryAmount}</span>
                  <span className="flex items-center gap-1.5 text-lg font-semibold">
                    {amountIsValid ? <CheckCircle className="h-4 w-4 text-emerald-500" /> : null}
                    {amountIsValid ? `${formatCurrency(depositAmount)} USDT` : t.deposit.summaryPending}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 p-4">
                  <span className="text-base text-muted-foreground">{t.deposit.summaryNetwork}</span>
                  <span className="text-lg font-semibold">TRC20</span>
                </div>
                <div className="flex items-center justify-between gap-3 p-4">
                  <span className="text-base text-muted-foreground">{t.deposit.summaryTx}</span>
                  <span className="flex min-w-0 items-center gap-1.5">
                    {txidIsValid ? <CheckCircle className="h-4 w-4 shrink-0 text-emerald-500" /> : null}
                    <span className="max-w-[160px] truncate font-mono text-xs sm:max-w-[220px]" dir="ltr">
                      {transactionId.trim() || t.deposit.summaryPending}
                    </span>
                  </span>
                </div>
              </div>

              <div className="rounded-[24px] border border-blue-500/20 bg-blue-500/10 p-4">
                <div className="flex items-start gap-3">
                  <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <p className="font-semibold text-foreground">{t.deposit.afterTitle}</p>
                    <p>{t.deposit.afterText}</p>
                  </div>
                </div>
              </div>

              <Button type="submit" disabled={!formReady || loading} className="h-14 w-full text-lg font-bold shadow-md">
                {loading ? <Loader2 className="me-2 h-5 w-5 animate-spin" /> : null}
                {loading ? t.deposit.submittingBtn : t.deposit.submitBtn}
              </Button>
              <p className="text-center text-sm text-muted-foreground" role="status">
                {!amountIsValid
                  ? t.deposit.needAmount.replace("{min}", formatCurrency(minDepositUsdt))
                  : !txidIsValid
                    ? t.deposit.needTx
                    : t.deposit.readyToSubmit}
              </p>
              <p className="flex items-start justify-center gap-1.5 text-center text-sm text-muted-foreground">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{t.deposit.supportHint}</span>
              </p>
              {!isWalletConfigured ? (
                <p className="text-center text-sm font-medium text-destructive">{t.deposit.walletMisconfigured}</p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </form>

      {/* Deposit history — past deposits with their approval status. */}
      <Card id="deposit-history" className="mt-6 scroll-mt-24 border border-border/70 bg-card/85">
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle>{t.user.depositHistory}</CardTitle>
            <CardDescription>{t.user.depositHistoryHint}</CardDescription>
          </div>
          <Button
            variant="ghost"
            className="h-11 shrink-0 px-3"
            disabled={historyRefreshing}
            onClick={() => {
              setHistoryRefreshing(true)
              void loadHistory()
            }}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${historyRefreshing ? "animate-spin" : ""}`} />
            {t.user.refresh}
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {historyLoading ? (
            <RowsSkeleton count={3} />
          ) : history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
              <Wallet className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 font-medium">{t.user.noDeposits}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t.deposit.emptyHistoryHint}</p>
            </div>
          ) : (
            history.slice(0, 8).map((d) => {
              const status = String(d.status || "pending").toLowerCase()
              const statusLabel =
                status === "approved"
                  ? t.user.statusApproved
                  : status === "completed"
                    ? t.user.statusCompleted
                    : status === "rejected"
                      ? t.user.statusRejected
                      : t.user.statusPending
              const StatusIcon = status === "rejected" ? XCircle : status === "pending" ? Clock : CheckCircle
              return (
                <div
                  key={d.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-muted/20 p-4 transition-shadow duration-700 ${
                    highlightDepositId === d.id
                      ? "border-[#C9A227] shadow-[0_0_0_3px_rgba(201,162,39,0.45)]"
                      : "border-border/60"
                  }`}
                >
                  <div>
                    <p className="font-semibold">{formatCurrency(Number(d.amount || 0))} USDT</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(d.createdAt ?? d.submittedAt)} · {d.method || "TRC20"}
                      {d.transactionId ? (
                        <>
                          {" · "}
                          <span dir="ltr" className="font-mono">{String(d.transactionId).slice(0, 18)}…</span>
                        </>
                      ) : null}
                    </p>
                    {d.receivedAmount !== undefined && Number(d.receivedAmount) !== Number(d.amount) ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {t.deposit.receivedLabel}: {formatCurrency(Number(d.receivedAmount))} USDT
                      </p>
                    ) : null}
                  </div>
                  <span className="flex flex-wrap items-center gap-1.5">
                    {(status === "approved" || status === "completed") && d.approvalSource ? (
                      <span className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground">
                        {d.approvalSource === "auto_trc20" ? t.deposit.sourceAuto : t.deposit.sourceManual}
                      </span>
                    ) : null}
                    <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${DEPOSIT_STATUS_STYLE[status] || DEPOSIT_STATUS_STYLE.pending}`}>
                      <StatusIcon className="h-3.5 w-3.5" />
                      {statusLabel}
                    </span>
                  </span>
                  {status === "pending" ? (
                    <div className="w-full space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                      <p className="text-sm font-semibold">{t.deposit.autoVerifyTitle}</p>
                      <p className="text-xs text-muted-foreground">{t.deposit.autoVerifyHint}</p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          value={verifyTxids[d.id] ?? d.txid ?? d.transactionId ?? ""}
                          onChange={(e) => setVerifyTxids((prev) => ({ ...prev, [d.id]: e.target.value }))}
                          placeholder={t.deposit.autoTxPlaceholder}
                          className={`h-11 flex-1 font-mono text-xs ${DEPOSIT_INPUT_CLASS}`}
                          dir="ltr"
                        />
                        <Button
                          type="button"
                          onClick={() => void handleVerifyTrc20(d)}
                          disabled={verifyingId === d.id}
                          className="h-11 shrink-0 px-4 text-sm font-semibold"
                        >
                          {verifyingId === d.id ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : null}
                          {verifyingId === d.id
                            ? t.deposit.autoVerifying
                            : d.txid || d.transactionId
                              ? t.deposit.autoVerifyAgainBtn
                              : t.deposit.autoVerifyBtn}
                        </Button>
                      </div>
                      {verifyMessages[d.id] ? (
                        <p className={`text-sm ${verifyMessages[d.id].ok ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                          {verifyMessages[d.id].text}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}

export default DepositPage
