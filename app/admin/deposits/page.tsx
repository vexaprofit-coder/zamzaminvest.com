"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { collection, orderBy, query, onSnapshot } from "firebase/firestore"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { AlertTriangle, CheckCircle, XCircle, Clock, Copy, CreditCard, ExternalLink, User, Calendar, Zap } from "lucide-react"
import { AdminFilterChip, AdminPageHeader, AdminStatCard, AdminStatusPill } from "@/components/admin/admin-ui"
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
      <AdminStatusPill status="approved" label="Auto TRC20" />
    ) : deposit.status === "approved" ? (
      <AdminStatusPill status="manual" label="Manual" />
    ) : needsReview(deposit) ? (
      <AdminStatusPill status="manual_review" label="Needs review" />
    ) : (
      <AdminStatusPill status="pending" label="Pending" />
    )

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <AdminStatusPill status="pending" label="Pending" />
      case "approved":
        return <AdminStatusPill status="completed" label="Completed" />
      case "rejected":
        return <AdminStatusPill status="rejected" label="Rejected" />
      default:
        return <AdminStatusPill status={status} />
    }
  }

  const getDepositLabel = (deposit: Deposit) => {
    return "Wallet Top-up"
  }

  if (loading) {
    return (
      <div className="adm-page space-y-6">
        <div className="rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 px-6 py-14 text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-emerald-500/20 border-t-emerald-500"></div>
          <p className="mt-4 font-medium text-slate-600 dark:text-slate-300">Loading deposits...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        eyebrow="Admin Desk"
        title="Deposit management"
        description="Review USDT (TRC20) wallet top-ups, inspect payment proof, and keep every approval decision documented. Deposits go to the Zamzam TRC20 wallet from lib/zamzam-config.ts (env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET when set)."
        accent="emerald"
        actions={
          <>
            <AdminStatusPill status="pending" label={`${deposits.filter((d) => d.status === "pending").length} Pending`} />
            <AdminStatusPill status="completed" label={`${deposits.filter((d) => d.status === "approved").length} Completed`} />
          </>
        }
      />
      <div className="adm-stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AdminStatCard label="Pending" value={counts.pending} icon={Clock} accent="amber" />
        <AdminStatCard label="Needs manual review" value={counts.review} icon={AlertTriangle} accent="rose" />
        <AdminStatCard label="Auto-approved today" value={counts.autoToday} icon={Zap} accent="cyan" />
        <AdminStatCard label="Auto-approved total" value={counts.auto} icon={CheckCircle} accent="emerald" />
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Deposit filters">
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
          <AdminFilterChip key={key} active={filter === key} onClick={() => setFilter(key)} accent="emerald">
            {label}
            <span className="ms-2 rounded-full bg-black/15 px-2 py-0.5 text-xs font-bold dark:bg-white/20">{count}</span>
          </AdminFilterChip>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6">
        {filtered.map((deposit) => {
          const owner = userDirectory[deposit.userId]
          const processedByUser = deposit.processedBy ? userDirectory[deposit.processedBy] : undefined

          return (
            <Card
              key={deposit.id}
              className={`adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 border-s-4 ${deposit.status === "pending" ? "border-s-amber-500" : deposit.status === "approved" ? "border-s-emerald-500" : "border-s-rose-500"}`}
            >
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <CardTitle className="flex items-center text-lg text-slate-900 dark:text-white">
                    <span className="me-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
                      <CreditCard className="h-5 w-5" aria-hidden />
                    </span>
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
                  <div className="mt-1 text-2xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">{formatCurrency(deposit.amount)} USDT</div>
                  {deposit.receivedAmount !== undefined ? (
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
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
                <div className="space-y-3 rounded-2xl border-2 border-violet-200/80 bg-violet-500/5 p-4 dark:border-violet-500/30">
                  <h4 className="border-b-2 border-violet-200 pb-1.5 font-bold text-violet-700 dark:border-violet-500/30 dark:text-violet-300">Transaction Details</h4>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Transaction ID</p>
                    {deposit.txid || deposit.transactionId ? (
                      <>
                        <p className="break-all rounded-xl bg-violet-500/10 p-2.5 font-mono text-sm text-violet-900 dark:text-violet-100" dir="ltr">
                          {deposit.txid || deposit.transactionId}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button type="button" variant="outline" className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 px-3 text-sm" onClick={() => void copyTxid(String(deposit.txid || deposit.transactionId))}>
                            <Copy className="w-4 h-4 mr-1.5" />
                            {copiedTxid === (deposit.txid || deposit.transactionId) ? "Copied" : "Copy txid"}
                          </Button>
                          <Button type="button" variant="outline" className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 px-3 text-sm" asChild>
                            <a href={`https://tronscan.org/#/transaction/${deposit.txid || deposit.transactionId}`} target="_blank" rel="noreferrer">
                              <ExternalLink className="w-4 h-4 mr-1.5" /> Tronscan
                            </a>
                          </Button>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">Not provided</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Method</p>
                    <p className="text-sm font-medium">{deposit.method || "TRC20"}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Approval source</p>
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
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Received on-chain</p>
                      <p className="text-sm font-medium">
                        {formatCurrency(deposit.receivedAmount)} USDT
                        {deposit.requestedAmount !== undefined && deposit.requestedAmount !== deposit.receivedAmount
                          ? ` (requested ${formatCurrency(deposit.requestedAmount)})`
                          : ""}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Wallet Address</p>
                    <p className="font-mono text-xs break-all text-slate-500 dark:text-slate-400">
                      {deposit.walletAddress || ZAMZAM_TRC20_WALLET}
                    </p>
                  </div>
                </div>

                {/* Dates & Status */}
                <div className="space-y-3 rounded-2xl border-2 border-cyan-200/80 bg-cyan-500/5 p-4 dark:border-cyan-500/30">
                  <h4 className="border-b-2 border-cyan-200 pb-1.5 font-bold text-cyan-700 dark:border-cyan-500/30 dark:text-cyan-300">Timeline</h4>
                  <div className="flex items-center">
                    <Calendar className="me-2 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Submitted</p>
                      <p className="text-sm font-medium">
                        {formatDateTime(pickTimelineDate(deposit.createdAt, deposit.submittedAt))}
                      </p>
                    </div>
                  </div>
                  {deposit.processedAt && (
                    <div className="flex items-center">
                      <Calendar className="me-2 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" />
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Processed</p>
                        <p className="text-sm font-medium">{formatDateTime(deposit.processedAt)}</p>
                      </div>
                    </div>
                  )}
                  {deposit.processedBy && (
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">Processed By</p>
                      <p className="text-sm font-medium">
                        {processedByUser?.email || processedByUser?.displayName || deposit.processedBy}
                      </p>
                    </div>
                  )}
                </div>

                {/* Screenshot (legacy deposits only — new deposits are
                    transaction-ID only, 2026-12-13) */}
                {deposit.screenshot ? (
                  <div className="space-y-3 rounded-2xl border-2 border-sky-200/80 bg-sky-500/5 p-4 dark:border-sky-500/30">
                    <h4 className="border-b-2 border-sky-200 pb-1.5 font-bold text-sky-700 dark:border-sky-500/30 dark:text-sky-300">Transaction Proof</h4>
                    <div>
                      <div
                        className="relative h-32 w-full cursor-pointer overflow-hidden rounded-2xl bg-slate-500/10 transition-opacity hover:opacity-80"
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
                        className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 mt-2 w-full"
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
                <div className="mb-4 rounded-2xl border-2 border-indigo-200/80 bg-indigo-500/5 p-4 dark:border-indigo-500/30">
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Admin Notes</p>
                  <p className="text-sm mt-1">{deposit.notes}</p>
                </div>
              )}

              {/* Action Buttons */}
              {deposit.status === "pending" && (
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button onClick={() => setSelectedDeposit(deposit)} variant="outline" className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 flex-1">
                    Review & Add Notes
                  </Button>
                  <Button
                    onClick={() => processDeposit(deposit.id, "approved")}
                    disabled={processing === deposit.id}
                    className="min-h-11 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-500 hover:to-teal-500 flex-1"
                  >
                    {processing === deposit.id ? "Processing..." : "✅ Quick Approve"}
                  </Button>
                  <Button
                    onClick={() => processDeposit(deposit.id, "rejected")}
                    disabled={processing === deposit.id}
                    className="min-h-11 bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-lg shadow-rose-500/25 hover:from-rose-500 hover:to-red-500 flex-1"
                  >
                    {processing === deposit.id ? "Processing..." : "❌ Reject"}
                  </Button>
                </div>
              )}

              {/* Status Indicators */}
              {deposit.status === "approved" && (
                <div className="flex items-center justify-between rounded-2xl border-2 border-emerald-300/60 bg-emerald-500/10 p-3.5 dark:border-emerald-500/40">
                  <div className="flex items-center font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium">Deposit Completed</span>
                  </div>
                </div>
              )}

              {deposit.status === "rejected" && (
                <div className="rounded-2xl border-2 border-rose-300/60 bg-rose-500/10 p-3.5 dark:border-rose-500/40">
                  <div className="flex items-center font-semibold text-rose-700 dark:text-rose-300">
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
        <Card className="rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardContent className="py-10 text-center">
            <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
              <CreditCard className="h-7 w-7" aria-hidden />
            </span>
            <p className="font-medium">{deposits.length === 0 ? "No deposits found" : "No deposits in this filter"}</p>
            {deposits.length > 0 ? <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Try another filter above.</p> : null}
          </CardContent>
        </Card>
      )}

      {/* Screenshot Modal */}
      {selectedScreenshot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="relative max-w-4xl max-h-full">
            <div className="relative">
              <Image
                src={selectedScreenshot || "/placeholder.svg"}
                alt="Transaction Screenshot"
                width={800}
                height={600}
                className="adm-pop max-h-[80vh] max-w-full rounded-3xl object-contain shadow-2xl"
              />
              <Button
                onClick={() => setSelectedScreenshot(null)}
                variant="outline"
                size="sm"
                className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 absolute end-4 top-4"
              >
                ✕ Close
              </Button>
            </div>
            <div className="text-center mt-4">
              <Button onClick={() => setSelectedScreenshot(null)} variant="outline" className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 px-6">
                Close Screenshot
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {selectedDeposit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <Card className="adm-pop w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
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
                  className="mt-1.5 rounded-xl"
                />
              </div>

              <div className="flex space-x-4">
                <Button
                  onClick={() => processDeposit(selectedDeposit.id, "approved")}
                  disabled={processing === selectedDeposit.id}
                  className="min-h-11 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-500 hover:to-teal-500 flex-1"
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
                  className="min-h-11 bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-lg shadow-rose-500/25 hover:from-rose-500 hover:to-red-500 flex-1"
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
                className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 w-full"
              >
                Cancel
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
