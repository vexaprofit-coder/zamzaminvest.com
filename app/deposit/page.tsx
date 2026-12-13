"use client"

import type React from "react"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { addDoc, collection, doc, getDoc, getDocs, query, where } from "firebase/firestore"
import { AlertTriangle, CheckCircle, Clock, Copy, Info, RefreshCw, ShieldCheck, Upload, Wallet, X, XCircle } from "lucide-react"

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
import { uploadFile } from "@/lib/storage-service"
import { ZAMZAM_DEPOSIT, ZAMZAM_PROGRAMME, getZamzamTrc20Wallet, isZamzamTrc20WalletConfigured } from "@/lib/zamzam-config"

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

const QUICK_AMOUNTS = [100, 250, 500, 1000, 5000, 10000]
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
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false)
  const [copied, setCopied] = useState(false)
  const [screenshot, setScreenshot] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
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
  const formReady = amountIsValid && !!screenshot && isWalletConfigured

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
      toast({
        title: "Copied",
        description: "TRC20 address copied to clipboard.",
        duration: 2000,
      })
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({
        title: "Copy failed",
        description: "Please copy the address manually.",
        variant: "destructive",
      })
    }
  }

  const handleScreenshotSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description: "Please upload an image file.",
        variant: "destructive",
      })
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Screenshot size must be 10MB or less.",
        variant: "destructive",
      })
      return
    }

    try {
      setUploadingScreenshot(true)
      const uploadedUrl = await uploadFile(file, "deposit-screenshots")
      setScreenshot(uploadedUrl)
      toast({
        title: "Screenshot uploaded",
        description: "Your payment proof is ready to submit.",
      })
    } catch (error) {
      console.error("Failed to upload screenshot:", error)
      toast({
        title: "Upload failed",
        description: "Could not upload the screenshot. Please try again.",
        variant: "destructive",
      })
    } finally {
      setUploadingScreenshot(false)
    }
  }


  // Ask the server to verify a pending deposit's TRC20 transaction on
  // chain and auto-approve it. Every non-approved outcome keeps the
  // deposit pending for admin manual review.
  const handleVerifyTrc20 = async (deposit: DepositHistoryItem) => {
    const txid = (verifyTxids[deposit.id] ?? deposit.txid ?? deposit.transactionId ?? "").trim()
    if (!/^[0-9a-fA-F]{64}$/.test(txid)) {
      setVerifyMessages((prev) => ({ ...prev, [deposit.id]: { ok: false, text: t.deposit.autoInvalidTxid } }))
      return
    }
    setVerifyingId(deposit.id)
    setVerifyMessages((prev) => ({ ...prev, [deposit.id]: { ok: true, text: t.deposit.autoVerifying } }))
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      const res = await fetch("/api/deposits/verify-trc20", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ depositId: deposit.id, txid }),
      })
      const data = await res.json().catch(() => ({}))
      const status = String(data?.status || "")
      const text =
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
                    ? String(data?.reason || "").includes("mismatch") || String(data?.reason || "").includes("below_minimum")
                      ? t.deposit.autoMismatch
                      : t.deposit.autoManualReview
                    : t.deposit.autoRetry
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
      toast({
        title: "Wallet not configured",
        description: "The Zamzam Invest TRC20 wallet address is misconfigured. Please contact support.",
        variant: "destructive",
      })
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
        title: "Amount too low",
        description: `Minimum deposit amount is ${formatCurrency(minDepositUsdt)}.`,
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    if (!screenshot) {
      toast({
        title: "Screenshot required",
        description: "Please upload your transaction screenshot.",
        variant: "destructive",
      })
      setLoading(false)
      return
    }

    try {
      await addDoc(collection(db, "deposits"), {
        userId: user.uid || user.id,
        userEmail: user.email,
        amount: depositAmount,
        transactionId: transactionId.trim(),
        reference: transactionId.trim(),
        screenshot,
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
          transactionId: transactionId.trim() || null,
          type: "wallet_topup",
        },
        depositAmount,
      )

      toast({
        title: "Deposit submitted",
        description: "Your deposit proof has been sent for admin approval.",
        duration: 5000,
      })

      // (c) Deposit-received email — best-effort, never blocks the flow.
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

      setAmount("")
      setTransactionId("")
      setScreenshot(null)
      void loadHistory()

      window.setTimeout(() => {
        router.push("/dashboard")
      }, 1800)
    } catch (error) {
      console.error("Error creating deposit:", error)
      toast({
        title: "Submission failed",
        description: "Please try again in a moment.",
        variant: "destructive",
      })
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
      <div className="grid gap-3 md:grid-cols-3">
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t.deposit.minLabel}</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(minDepositUsdt)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.deposit.minHint}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t.deposit.networkLabel}</p>
            <p className="mt-2 text-2xl font-semibold">TRC20</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.deposit.networkHint}</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{t.deposit.investMinLabel}</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(ZAMZAM_PROGRAMME.minInvestUsdt)} USDT</p>
            <p className="mt-1 text-xs text-muted-foreground">{t.deposit.investMinHint}</p>
          </CardContent>
        </Card>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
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
                        className="h-12 font-mono text-[11px] sm:text-xs"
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
                      <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                        Wallet address misconfigured — please contact support before sending.
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <Label htmlFor="amount" className="text-base font-semibold">
                      {t.deposit.amountLabel}
                    </Label>
                    <Input
                      id="amount"
                      type="number"
                      min={minDepositUsdt}
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder={`Minimum $${minDepositUsdt}`}
                      disabled={!isWalletConfigured}
                      className="mt-2 h-12 text-lg font-semibold"
                    />
                    <p className="mt-2 text-sm text-muted-foreground">{t.deposit.amountHint}</p>
                    {amount && !amountIsValid ? (
                      <p className="mt-2 text-sm text-destructive">Enter at least {formatCurrency(minDepositUsdt)} to continue.</p>
                    ) : null}
                  </div>

                  <div>
                    <Label className="text-base font-semibold">{t.deposit.quickLabel}</Label>
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {QUICK_AMOUNTS.map((quickAmount) => (
                        <Button
                          key={quickAmount}
                          type="button"
                          variant="outline"
                          onClick={() => setAmount(String(quickAmount))}
                          disabled={!isWalletConfigured}
                          className="h-11 text-sm font-semibold"
                        >
                          {formatCurrency(quickAmount)}
                        </Button>
                      ))}
                    </div>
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
                <Input
                  id="transactionId"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="Paste your transaction hash if available"
                  disabled={!isWalletConfigured}
                  className="mt-2 h-12 font-mono text-sm"
                />
                <div className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{t.deposit.txHint}</p>
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-base font-semibold">{t.deposit.shotLabel}</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleScreenshotSelect}
                  disabled={uploadingScreenshot || !isWalletConfigured}
                />

                {!screenshot ? (
                  <div className="rounded-[24px] border-2 border-dashed border-border/70 bg-muted/20 p-5">
                    <div className="flex flex-col gap-3">
                      <p className="text-base text-muted-foreground">
                        {t.deposit.shotHint}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-12 w-full text-base font-semibold sm:w-auto"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingScreenshot || !isWalletConfigured}
                      >
                        <Upload className="mr-2 h-5 w-5" />
                        {uploadingScreenshot ? "Uploading screenshot..." : t.deposit.chooseShot}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                          <div>
                            <p className="font-semibold text-foreground">{t.deposit.shotAttached}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{t.deposit.shotAttachedHint}</p>
                          </div>
                        </div>
                        <Button type="button" variant="ghost" size="icon" onClick={() => setScreenshot(null)}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="overflow-hidden rounded-[24px] border border-border/70 bg-background/80">
                      <Image
                        src={screenshot}
                        alt="Transaction screenshot"
                        width={800}
                        height={540}
                        className="h-auto w-full object-contain"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={!isWalletConfigured}
                      className="h-12 w-full text-base font-semibold"
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      {t.deposit.replaceShot}
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border border-border/70 bg-card/85 shadow-lg">
            <CardHeader className="border-b border-border/60 bg-muted/20">
              <CardTitle className="text-xl">{t.deposit.step3Title}</CardTitle>
              <CardDescription className="text-base">{t.deposit.step3Text}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-base text-muted-foreground">{t.deposit.summaryAmount}</span>
                  <span className="text-lg font-semibold">{amountIsValid ? `${formatCurrency(depositAmount)} USDT` : t.deposit.summaryPending}</span>
                </div>
              </div>
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-base text-muted-foreground">{t.deposit.summaryNetwork}</span>
                  <span className="text-lg font-semibold">TRC20</span>
                </div>
              </div>
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-base text-muted-foreground">{t.deposit.summaryTx}</span>
                  <span className="max-w-[180px] truncate font-mono text-xs sm:max-w-[240px]">
                    {transactionId.trim() || t.deposit.summaryOptional}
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

              <Button type="submit" disabled={!formReady || loading} className="h-12 w-full text-base font-semibold">
                {loading ? t.deposit.submittingBtn : t.deposit.submitBtn}
              </Button>
              {!isWalletConfigured ? (
                <p className="text-center text-xs text-muted-foreground">
                  The deposit wallet is misconfigured — please contact support before sending.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </form>

      {/* Deposit history — past deposits with their approval status. */}
      <Card className="mt-6 border border-border/70 bg-card/85">
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle>{t.user.depositHistory}</CardTitle>
            <CardDescription>{t.user.depositHistoryHint}</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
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
              <p className="text-sm text-muted-foreground">{t.user.noDeposits}</p>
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
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
                  <div>
                    <p className="font-semibold">{formatCurrency(Number(d.amount || 0))} USDT</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(d.createdAt ?? d.submittedAt)} · {d.method || "TRC20"}
                      {d.transactionId ? ` · ${String(d.transactionId).slice(0, 18)}…` : ""}
                    </p>
                  </div>
                  <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${DEPOSIT_STATUS_STYLE[status] || DEPOSIT_STATUS_STYLE.pending}`}>
                    <StatusIcon className="h-3.5 w-3.5" />
                    {statusLabel}
                  </span>
                  {status === "pending" ? (
                    <div className="w-full space-y-2 border-t border-border/50 pt-3">
                      <p className="text-sm font-semibold">{t.deposit.autoVerifyTitle}</p>
                      <p className="text-xs text-muted-foreground">{t.deposit.autoVerifyHint}</p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          value={verifyTxids[d.id] ?? d.txid ?? d.transactionId ?? ""}
                          onChange={(e) => setVerifyTxids((prev) => ({ ...prev, [d.id]: e.target.value }))}
                          placeholder={t.deposit.autoTxPlaceholder}
                          className="h-11 flex-1 font-mono text-xs"
                          dir="ltr"
                        />
                        <Button
                          type="button"
                          onClick={() => void handleVerifyTrc20(d)}
                          disabled={verifyingId === d.id}
                          className="h-11 shrink-0 px-4 text-sm font-semibold"
                        >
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
