"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { useRouter } from "next/navigation"
import { PageShell } from "@/components/ui/page-shell"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { collection, orderBy, query, onSnapshot } from "firebase/firestore"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { AlertTriangle, CheckCircle, XCircle, Clock, Copy, CreditCard, ExternalLink, User, Calendar, Zap } from "lucide-react"
import Image from "next/image"
import { formatCurrency, formatDateTime, pickTimelineDate } from "@/lib/formatting"
import { getUserDirectory, type UserDirectoryEntry } from "@/lib/firestore-service"
import { getZamzamTrc20Wallet } from "@/lib/zamzam-config"

/**
 * TRC20 deposit wallet — single source of truth, getZamzamTrc20Wallet()
 * (lib/zamzam-config.ts ZAMZAM_DEPOSIT + env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET).
 * LIVE wallet reused per Gamca 2026-12-01 14:35: TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS
 * (Gamca's own public wallet). Never hard-code an address here.
 */
const ZAMZAM_TRC20_WALLET = getZamzamTrc20Wallet()

interface Deposit {
  id: string
  userId: string
  userEmail?: string
  amount: number
  status: "pending" | "approved" | "rejected"
  createdAt?: any
  submittedAt?: any
  processedAt?: any
  processedBy?: string
  notes?: string
  packageActivated?: boolean
  packageName?: string
  type?: string
  method?: string
  reference?: string
  walletAddress?: string
  transactionId?: string
  screenshot?: string
  // TRC20 auto-approval (2026-12-13)
  txid?: string
  receivedAmount?: number
  creditedAmount?: number
  requestedAmount?: number
  approvalSource?: "manual" | "auto_trc20"
  autoVerifyFlag?: string
  autoVerifyReason?: string
  fromAddress?: string
}

export default function AdminDepositsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const [deposits, setDeposits] = useState<Deposit[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)
  const [selectedDeposit, setSelectedDeposit] = useState<Deposit | null>(null)
  const [notes, setNotes] = useState("")
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null)
  const [userDirectory, setUserDirectory] = useState<Record<string, UserDirectoryEntry>>({})
  const [filter, setFilter] = useState<"all" | "pending" | "review" | "auto" | "manual" | "rejected">("all")
  const [copiedTxid, setCopiedTxid] = useState<string | null>(null)

  useEffect(() => {
    if (!user) {
      router.push("/admin-login")
      return
    }

    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }

    getUserDirectory().then(setUserDirectory).catch(() => undefined)

    const firestore = getFirebaseFirestore()
    if (!firestore) {
      setLoading(false)
      return
    }

    // Set up real-time listener for deposits
    const depositsQuery = query(collection(firestore, "deposits"), orderBy("createdAt", "desc"))

    const unsubscribe = onSnapshot(depositsQuery, (snapshot) => {
      const depositsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Deposit[]

      setDeposits(depositsData)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [user, router])

  const processDeposit = async (depositId: string, status: "approved" | "rejected") => {
    if (status === "rejected" && !notes.trim()) {
      toast({
        title: "Reason required",
        description: "Add a short rejection note before rejecting a deposit.",
        variant: "destructive",
      })
      return
    }

    setProcessing(depositId)

    try {
      console.log("🔄 Processing deposit:", depositId, "with status:", status)

      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      const res = await fetch("/api/process-deposit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ depositId, status, notes: notes.trim() }),
      })

      const responseText = await res.text()
      let data: any = {}
      if (responseText) {
        try {
          data = JSON.parse(responseText)
        } catch {
          data = { error: responseText }
        }
      }
      if (!res.ok) {
        throw new Error(data?.error || "Failed to process deposit")
      }

      toast({
        title: "Success!",
        description: `Deposit ${status} successfully`,
        duration: 5000,
      })

      setSelectedDeposit(null)
      setNotes("")
    } catch (error: any) {
      console.error("❌ Error processing deposit:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to process deposit",
        variant: "destructive",
        duration: 8000,
      })
    } finally {
      setProcessing(null)
    }
  }

  const needsReview = (d: Deposit) => d.status === "pending" && d.autoVerifyFlag === "manual_review"
  const isAuto = (d: Deposit) => d.status === "approved" && d.approvalSource === "auto_trc20"
  const isManual = (d: Deposit) => d.status === "approved" && d.approvalSource !== "auto_trc20"
  const toMillis = (v: any): number => {
    if (!v) return 0
    if (typeof v?.toMillis === "function") return v.toMillis()
    if (typeof v?.seconds === "number") return v.seconds * 1000
    const n = new Date(v).getTime()
    return Number.isFinite(n) ? n : 0
  }
  const startOfToday = new Date().setHours(0, 0, 0, 0)
  const counts = {
    all: deposits.length,
    pending: deposits.filter((d) => d.status === "pending").length,
    review: deposits.filter(needsReview).length,
    auto: deposits.filter(isAuto).length,
    manual: deposits.filter(isManual).length,
    rejected: deposits.filter((d) => d.status === "rejected").length,
    autoToday: deposits.filter((d) => isAuto(d) && toMillis(d.processedAt) >= startOfToday).length,
  }
  const filtered =
    filter === "all"
      ? deposits
      : filter === "pending"
        ? deposits.filter((d) => d.status === "pending")
        : filter === "review"
          ? deposits.filter(needsReview)
          : filter === "auto"
            ? deposits.filter(isAuto)
            : filter === "manual"
              ? deposits.filter(isManual)
              : deposits.filter((d) => d.status === "rejected")
  const copyTxid = async (txid: string) => {
    try {
      await navigator.clipboard.writeText(txid)
      setCopiedTxid(txid)
      window.setTimeout(() => setCopiedTxid(null), 2000)
    } catch {
      toast({ title: "Copy failed", variant: "destructive" })
    }
  }
  const getSourceBadge = (deposit: Deposit) =>
    isAuto(deposit) ? (
      <Badge className="border-emerald-600 bg-emerald-600 text-white">
        <Zap className="w-3 h-3 mr-1" /> Auto TRC20
      </Badge>
    ) : deposit.status === "approved" ? (
      <Badge variant="outline">Manual</Badge>
    ) : needsReview(deposit) ? (
      <Badge className="border-amber-500 bg-amber-500 text-white">
        <AlertTriangle className="w-3 h-3 mr-1" /> Needs review
      </Badge>
    ) : (
      <Badge variant="outline" className="text-amber-600 border-amber-600">Pending</Badge>
    )

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="text-emerald-600 border-emerald-600">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        )
      case "approved":
        return (
          <Badge variant="outline" className="text-green-600 border-green-600">
            <CheckCircle className="w-3 h-3 mr-1" />
            Completed
          </Badge>
        )
      case "rejected":
        return (
          <Badge variant="outline" className="text-red-600 border-red-600">
            <XCircle className="w-3 h-3 mr-1" />
            Rejected
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getDepositLabel = (deposit: Deposit) => {
    return "Wallet Top-up"
  }

  if (loading) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4">Loading deposits...</p>
        </div>
      </div>
    )
  }

  return (
    <PageShell
      eyebrow="Admin Desk"
      title="Deposit management"
      description="Review USDT (TRC20) wallet top-ups, inspect payment proof, and keep every approval decision documented. Deposits go to the Zamzam TRC20 wallet from lib/zamzam-config.ts (env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET when set)."
      actions={
        <>
          <Badge variant="outline" className="text-emerald-600 border-emerald-600">
            {deposits.filter((d) => d.status === "pending").length} Pending
          </Badge>
          <Badge variant="outline" className="text-green-600 border-green-600">
            {deposits.filter((d) => d.status === "approved").length} Completed
          </Badge>
        </>
      }
      className="max-w-6xl"
    >
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Pending", value: counts.pending },
          { label: "Needs manual review", value: counts.review },
          { label: "Auto-approved today", value: counts.autoToday },
          { label: "Auto-approved total", value: counts.auto },
        ].map((stat) => (
          <Card key={stat.label} className={stat.label === "Needs manual review" && stat.value > 0 ? "border-amber-500/60 bg-amber-500/10" : ""}>
            <CardContent className="p-4">
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-3xl font-bold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Deposit filters">
        {(
          [
            ["all", "All", counts.all],
            ["pending", "Pending", counts.pending],
            ["review", "Needs manual review", counts.review],
            ["auto", "Auto-approved", counts.auto],
            ["manual", "Manually approved", counts.manual],
            ["rejected", "Rejected", counts.rejected],
          ] as const
        ).map(([key, label, count]) => (
          <Button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            variant={filter === key ? "default" : "outline"}
            onClick={() => setFilter(key)}
            className="h-11 px-4 text-sm font-semibold"
          >
            {label}
            <span className="ms-2 rounded-full bg-black/15 px-2 py-0.5 text-xs font-bold dark:bg-white/20">{count}</span>
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6">
        {filtered.map((deposit) => {
          const owner = userDirectory[deposit.userId]
          const processedByUser = deposit.processedBy ? userDirectory[deposit.processedBy] : undefined

          return (
            <Card key={deposit.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <CardTitle className="flex items-center text-lg">
                    <CreditCard className="w-5 h-5 mr-2" />
                    {getDepositLabel(deposit)}
                  </CardTitle>
                  <CardDescription className="flex items-center mt-1">
                    <User className="w-4 h-4 mr-1" />
                    {deposit.userEmail || owner?.email || owner?.displayName || deposit.userId}
                  </CardDescription>
                </div>
                <div className="text-right">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {getSourceBadge(deposit)}
                    {getStatusBadge(deposit.status)}
                  </div>
                  <div className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(deposit.amount)} USDT</div>
                  {deposit.receivedAmount !== undefined ? (
                    <p className="text-xs text-muted-foreground">
                      Received {formatCurrency(deposit.receivedAmount)} · Requested{" "}
                      {formatCurrency(deposit.requestedAmount ?? deposit.amount)}
                    </p>
                  ) : null}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {needsReview(deposit) ? (
                <div className="mb-4 flex items-start gap-3 rounded-xl border-2 border-amber-500/60 bg-amber-500/10 p-4">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="font-semibold text-amber-800 dark:text-amber-200">Needs manual review — auto-verify could not approve this deposit</p>
                    <p className="mt-0.5 text-sm text-amber-800 dark:text-amber-200">
                      Reason: {deposit.autoVerifyReason || "not recorded"}
                      {deposit.receivedAmount !== undefined
                        ? ` · Received on-chain ${formatCurrency(deposit.receivedAmount)} USDT vs requested ${formatCurrency(deposit.requestedAmount ?? deposit.amount)} USDT`
                        : ""}
                    </p>
                  </div>
                </div>
              ) : null}
              {/* User & Transaction Details in Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                {/* Transaction Info */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-foreground border-b pb-1">Transaction Details</h4>
                  <div>
                    <p className="text-xs text-muted-foreground">Transaction ID</p>
                    {deposit.txid || deposit.transactionId ? (
                      <>
                        <p className="font-mono text-sm break-all bg-muted/50 p-2 rounded" dir="ltr">
                          {deposit.txid || deposit.transactionId}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button type="button" variant="outline" className="h-11 px-3 text-sm" onClick={() => void copyTxid(String(deposit.txid || deposit.transactionId))}>
                            <Copy className="w-4 h-4 mr-1.5" />
                            {copiedTxid === (deposit.txid || deposit.transactionId) ? "Copied" : "Copy txid"}
                          </Button>
                          <Button type="button" variant="outline" className="h-11 px-3 text-sm" asChild>
                            <a href={`https://tronscan.org/#/transaction/${deposit.txid || deposit.transactionId}`} target="_blank" rel="noreferrer">
                              <ExternalLink className="w-4 h-4 mr-1.5" /> Tronscan
                            </a>
                          </Button>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">Not provided</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Method</p>
                    <p className="text-sm font-medium">{deposit.method || "TRC20"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Approval source</p>
                    <p className="text-sm font-medium">
                      {deposit.approvalSource === "auto_trc20"
                        ? "Auto (TRC20 verified)"
                        : deposit.status === "approved"
                          ? "Manual (admin)"
                          : "—"}
                    </p>
                  </div>
                  {deposit.receivedAmount !== undefined && (
                    <div>
                      <p className="text-xs text-muted-foreground">Received on-chain</p>
                      <p className="text-sm font-medium">
                        {formatCurrency(deposit.receivedAmount)} USDT
                        {deposit.requestedAmount !== undefined && deposit.requestedAmount !== deposit.receivedAmount
                          ? ` (requested ${formatCurrency(deposit.requestedAmount)})`
                          : ""}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Wallet Address</p>
                    <p className="font-mono text-xs break-all text-muted-foreground">
                      {deposit.walletAddress || ZAMZAM_TRC20_WALLET}
                    </p>
                  </div>
                </div>

                {/* Dates & Status */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-foreground border-b pb-1">Timeline</h4>
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-2 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Submitted</p>
                      <p className="text-sm font-medium">
                        {formatDateTime(pickTimelineDate(deposit.createdAt, deposit.submittedAt))}
                      </p>
                    </div>
                  </div>
                  {deposit.processedAt && (
                    <div className="flex items-center">
                      <Calendar className="w-4 h-4 mr-2 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Processed</p>
                        <p className="text-sm font-medium">{formatDateTime(deposit.processedAt)}</p>
                      </div>
                    </div>
                  )}
                  {deposit.processedBy && (
                    <div>
                      <p className="text-xs text-muted-foreground">Processed By</p>
                      <p className="text-sm font-medium">
                        {processedByUser?.email || processedByUser?.displayName || deposit.processedBy}
                      </p>
                    </div>
                  )}
                </div>

                {/* Screenshot (legacy deposits only — new deposits are
                    transaction-ID only, 2026-12-13) */}
                {deposit.screenshot ? (
                  <div className="space-y-3">
                    <h4 className="font-semibold text-foreground border-b pb-1">Transaction Proof</h4>
                    <div>
                      <div
                        className="relative w-full h-32 bg-muted rounded-lg overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => setSelectedScreenshot(deposit.screenshot || null)}
                      >
                        <Image
                          src={deposit.screenshot || "/placeholder.svg"}
                          alt="Transaction Screenshot"
                          fill
                          className="object-cover"
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full mt-2 h-11 bg-transparent"
                        onClick={() => setSelectedScreenshot(deposit.screenshot || null)}
                      >
                        View Full Screenshot
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Admin Notes */}
              {deposit.notes && (
                <div className="mb-4 p-3 bg-muted/50 rounded-lg">
                  <p className="text-sm text-muted-foreground font-medium">Admin Notes</p>
                  <p className="text-sm mt-1">{deposit.notes}</p>
                </div>
              )}

              {/* Action Buttons */}
              {deposit.status === "pending" && (
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button onClick={() => setSelectedDeposit(deposit)} variant="outline" className="flex-1 h-11">
                    Review & Add Notes
                  </Button>
                  <Button
                    onClick={() => processDeposit(deposit.id, "approved")}
                    disabled={processing === deposit.id}
                    className="flex-1 h-11 bg-green-600 hover:bg-green-700"
                  >
                    {processing === deposit.id ? "Processing..." : "✅ Quick Approve"}
                  </Button>
                  <Button
                    onClick={() => processDeposit(deposit.id, "rejected")}
                    disabled={processing === deposit.id}
                    variant="destructive"
                    className="flex-1 h-11"
                  >
                    {processing === deposit.id ? "Processing..." : "❌ Reject"}
                  </Button>
                </div>
              )}

              {/* Status Indicators */}
              {deposit.status === "approved" && (
                <div className="flex items-center justify-between bg-emerald-500/10 p-3 rounded-lg">
                  <div className="flex items-center text-green-600">
                    <CheckCircle className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium">Deposit Completed</span>
                  </div>
                </div>
              )}

              {deposit.status === "rejected" && (
                <div className="bg-rose-500/10 p-3 rounded-lg">
                  <div className="flex items-center text-red-600">
                    <XCircle className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium">Deposit Rejected</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <Card>
          <CardContent className="text-center py-8">
            <CreditCard className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="font-medium">{deposits.length === 0 ? "No deposits found" : "No deposits in this filter"}</p>
            {deposits.length > 0 ? <p className="mt-1 text-sm text-muted-foreground">Try another filter above.</p> : null}
          </CardContent>
        </Card>
      )}

      {/* Screenshot Modal */}
      {selectedScreenshot && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="relative max-w-4xl max-h-full">
            <div className="relative">
              <Image
                src={selectedScreenshot || "/placeholder.svg"}
                alt="Transaction Screenshot"
                width={800}
                height={600}
                className="max-w-full max-h-[80vh] object-contain rounded-lg"
              />
              <Button
                onClick={() => setSelectedScreenshot(null)}
                variant="outline"
                size="sm"
                className="absolute top-4 right-4 bg-white"
              >
                ✕ Close
              </Button>
            </div>
            <div className="text-center mt-4">
              <Button onClick={() => setSelectedScreenshot(null)} variant="outline" className="bg-white">
                Close Screenshot
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {selectedDeposit && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Review Deposit</CardTitle>
              <CardDescription>
                {getDepositLabel(selectedDeposit)} - {formatCurrency(selectedDeposit.amount)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Admin Notes</label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add notes about this deposit..."
                  className="mt-1"
                />
              </div>

              <div className="flex space-x-4">
                <Button
                  onClick={() => processDeposit(selectedDeposit.id, "approved")}
                  disabled={processing === selectedDeposit.id}
                  className="flex-1 h-11 bg-green-600 hover:bg-green-700"
                >
                  {processing === selectedDeposit.id ? (
                    <>Processing...</>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Approve
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => processDeposit(selectedDeposit.id, "rejected")}
                  disabled={processing === selectedDeposit.id}
                  variant="destructive"
                  className="flex-1"
                >
                  {processing === selectedDeposit.id ? (
                    <>Processing...</>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 mr-2" />
                      Reject
                    </>
                  )}
                </Button>
              </div>

              <Button
                onClick={() => {
                  setSelectedDeposit(null)
                  setNotes("")
                }}
                variant="outline"
                className="w-full"
              >
                Cancel
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </PageShell>
  )
}
