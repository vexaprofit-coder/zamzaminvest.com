"use client"

import type React from "react"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { addDoc, collection, getDocs, query, where } from "firebase/firestore"
import { AlertTriangle, CheckCircle, Clock, Copy, Info, RefreshCw, ShieldCheck, Upload, Wallet, X, XCircle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PageShell } from "@/components/ui/page-shell"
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
const MIN_DEPOSIT_USDT = 10

interface DepositHistoryItem {
  id: string
  amount: number
  status: string
  method?: string
  transactionId?: string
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
  const { user } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const { t } = useZamzamLanguage()
  const [history, setHistory] = useState<DepositHistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyRefreshing, setHistoryRefreshing] = useState(false)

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
  const amountIsValid = Number.isFinite(depositAmount) && depositAmount >= MIN_DEPOSIT_USDT
  const formReady = amountIsValid && !!screenshot && isWalletConfigured

  const logActivity = async (activityType: string, metadata?: Record<string, unknown>, totalAmount?: number) => {
    if (!user) return

    try {
      await fetch("/api/log-activity", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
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

  useEffect(() => {
    if (!user) {
      router.push("/login")
    }
  }, [user, router])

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
        description: `Minimum deposit amount is ${formatCurrency(MIN_DEPOSIT_USDT)}.`,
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

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-foreground">Please log in to make a deposit</h2>
          <Button onClick={() => router.push("/login")} className="mt-4">
            Go to Login
          </Button>
        </div>
      </div>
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
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Minimum top-up</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(MIN_DEPOSIT_USDT)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Minimum wallet top-up</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Network</p>
            <p className="mt-2 text-2xl font-semibold">TRC20</p>
            <p className="mt-1 text-xs text-muted-foreground">Send USDT only on Tron (TRC20)</p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/80">
          <CardContent className="p-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">To start investing</p>
            <p className="mt-2 text-2xl font-semibold">{formatCurrency(ZAMZAM_PROGRAMME.minInvestUsdt)} USDT</p>
            <p className="mt-1 text-xs text-muted-foreground">Minimum for the pooled plan (60 days)</p>
          </CardContent>
        </Card>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden border border-border/70 bg-card/85 shadow-lg">
            <CardHeader className="border-b border-border/60 bg-muted/20">
              <CardTitle>1. Send USDT to this TRC20 wallet</CardTitle>
              <CardDescription>Keep the QR code and wallet address at the top so payment is easy to send from any wallet.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
                <div className="rounded-[24px] border border-border/70 bg-background/70 p-4 text-center">
                  <p className="text-sm font-medium text-foreground">TRC20 QR code</p>
                  <div className="mt-4 inline-flex rounded-[20px] border border-border/70 bg-white p-3">
                    <Image
                      src={ZAMZAM_DEPOSIT.qrImage}
                      alt="Zamzam Invest TRC20 wallet QR code"
                      width={176}
                      height={176}
                      className="rounded-lg"
                    />
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">Scan from Binance, Trust Wallet, or any TRC20 wallet.</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium">TRC20 wallet address</Label>
                    <div className="mt-2 flex gap-2">
                      <Input
                        value={TRC20_WALLET_ADDRESS}
                        readOnly
                        className="h-11 font-mono text-[11px] sm:text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={copyToClipboard}
                        disabled={!isWalletConfigured}
                        className="h-11 px-4"
                      >
                        {copied ? <CheckCircle className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                    {!isWalletConfigured ? (
                      <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                        Wallet address misconfigured — please contact support before sending.
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <Label htmlFor="amount" className="text-sm font-medium">
                      Amount to send in USDT
                    </Label>
                    <Input
                      id="amount"
                      type="number"
                      min={MIN_DEPOSIT_USDT}
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder={`Minimum $${MIN_DEPOSIT_USDT}`}
                      disabled={!isWalletConfigured}
                      className="mt-2 h-11 text-sm"
                    />
                    {amount && !amountIsValid ? (
                      <p className="mt-2 text-sm text-destructive">Enter at least {formatCurrency(MIN_DEPOSIT_USDT)} to continue.</p>
                    ) : null}
                  </div>

                  <div>
                    <Label className="text-sm font-medium">Quick amounts</Label>
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {QUICK_AMOUNTS.map((quickAmount) => (
                        <Button
                          key={quickAmount}
                          type="button"
                          variant="outline"
                          onClick={() => setAmount(String(quickAmount))}
                          disabled={!isWalletConfigured}
                          className="h-11 text-xs"
                        >
                          {formatCurrency(quickAmount)}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-border/70 bg-muted/30 p-3">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Send</p>
                      <p className="mt-2 text-base font-semibold">{amountIsValid ? formatCurrency(depositAmount) : "$0.00"}</p>
                    </div>
                    <div className="rounded-2xl border border-border/70 bg-muted/30 p-3">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Network</p>
                      <p className="mt-2 text-base font-semibold">TRC20</p>
                    </div>
                    <div className="rounded-2xl border border-border/70 bg-muted/30 p-3">
                      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Use</p>
                      <p className="mt-2 text-base font-semibold">Wallet Top-up</p>
                    </div>
                  </div>

                  <div className="rounded-[24px] border border-emerald-500/20 bg-emerald-500/10 p-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                      <div className="space-y-1 text-sm text-muted-foreground">
                        <p className="font-medium text-foreground">Before you send</p>
                        <p>Use only USDT on TRC20. Wrong networks can result in permanent loss.</p>
                        <p>After payment, upload one clear screenshot from your wallet confirmation page.</p>
                        <p>Only send to the official wallet shown on this page — never to an address sent by chat or social media.</p>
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
              <CardTitle>2. Upload proof and submit</CardTitle>
              <CardDescription>Transaction hash is optional. The screenshot is required.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div>
                <Label htmlFor="transactionId" className="text-sm font-medium">
                  Transaction hash / ID <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="transactionId"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="Paste your transaction hash if available"
                  disabled={!isWalletConfigured}
                  className="mt-2 h-11 font-mono text-sm"
                />
                <div className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>If your wallet gives a transaction hash, you can paste it here. Otherwise just upload the screenshot.</p>
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-sm font-medium">Transaction screenshot</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleScreenshotSelect}
                  disabled={uploadingScreenshot || !isWalletConfigured}
                />

                {!screenshot ? (
                  <div className="rounded-[24px] border border-border/70 bg-muted/20 p-5">
                    <div className="flex flex-col gap-3">
                      <p className="text-sm text-muted-foreground">
                        Upload a screenshot showing the amount, network, and successful transfer status.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full sm:w-auto"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingScreenshot || !isWalletConfigured}
                      >
                        <Upload className="mr-2 h-4 w-4" />
                        {uploadingScreenshot ? "Uploading screenshot..." : "Choose Screenshot"}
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
                            <p className="font-medium text-foreground">Screenshot attached</p>
                            <p className="mt-1 text-sm text-muted-foreground">Review it below or replace it before submitting.</p>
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
                      className="w-full"
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Upload a different screenshot
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border border-border/70 bg-card/85 shadow-lg">
            <CardHeader className="border-b border-border/60 bg-muted/20">
              <CardTitle>Deposit summary</CardTitle>
              <CardDescription>Final check before the request goes to admin.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Amount</span>
                  <span className="font-semibold">{amountIsValid ? `${formatCurrency(depositAmount)} USDT` : "Pending"}</span>
                </div>
              </div>
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Network</span>
                  <span className="font-semibold">TRC20</span>
                </div>
              </div>
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-muted-foreground">Transaction hash</span>
                  <span className="max-w-[180px] truncate font-mono text-xs sm:max-w-[240px]">
                    {transactionId.trim() || "Optional"}
                  </span>
                </div>
              </div>

              <div className="rounded-[24px] border border-blue-500/20 bg-blue-500/10 p-4">
                <div className="flex items-start gap-3">
                  <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground">After submission</p>
                    <p>Admin reviews the screenshot and credits the amount to your main wallet after approval.</p>
                    <p>You can then open the Invest page and start the pooled plan from your wallet balance.</p>
                  </div>
                </div>
              </div>

              <Button type="submit" disabled={!formReady || loading} className="h-11 w-full">
                {loading ? "Submitting deposit..." : "Submit Deposit Request"}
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
            <p className="text-sm text-muted-foreground">{t.common.loading}</p>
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
