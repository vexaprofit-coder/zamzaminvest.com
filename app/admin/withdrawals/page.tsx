"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import {
  AlertCircle,
  ArrowDownUp,
  CheckCircle,
  CreditCard,
  Download,
  Eye,
  RefreshCw,
  Search,
  XCircle,
  Wallet,
  TrendingUp,
  Clock,
  DollarSign,
  Sparkles,
  Star,
  Copy,
  ExternalLink,
  AlertTriangle,
  Shield,
  Users,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
import { getCollection, getUserDirectory, getUserStats, type UserDirectoryEntry } from "@/lib/firestore-service"
import { auth } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useRouter } from "next/navigation"
import { formatDateTime } from "@/lib/formatting"
import { AdminFilterChip, AdminPageHeader, AdminStatCard, AdminStatusPill } from "@/components/admin/admin-ui"

interface Withdrawal {
  id: string
  userId: string
  amount: number
  finalAmount: number
  networkFee: number
  platformFee: number
  method: string
  status: "pending" | "approved" | "completed" | "rejected" | "processing"
  details: any
  createdAt: any
  processedAt?: any
  processedBy?: string
  notes?: string
  adminNotes?: string
  transactionHash?: string
  userInfo?: {
    name: string
    email: string
    totalWithdrawn: number
    accountAge: number
    riskLevel: "low" | "medium" | "high"
  }
}

export default function WithdrawalsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<Withdrawal | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [methodFilter, setMethodFilter] = useState("all")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")
  const [withdrawalDetailsOpen, setWithdrawalDetailsOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [rejectionReason, setRejectionReason] = useState("")
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false)
  const [approveDialogOpen, setApproveDialogOpen] = useState(false)
  const [withdrawalToProcess, setWithdrawalToProcess] = useState<string | null>(null)
  const [transactionHash, setTransactionHash] = useState("")
  const [adminNotes, setAdminNotes] = useState("")
  const [processing, setProcessing] = useState(false)
  const [stats, setStats] = useState({
    totalWithdrawals: 0,
    pendingWithdrawals: 0,
    completedWithdrawals: 0,
    rejectedWithdrawals: 0,
    processingWithdrawals: 0,
    totalPendingAmount: 0,
    averageWithdrawal: 0,
  })

  // Fetch user info helper with enhanced data
  const fetchUserInfo = async (
    userId: string,
    directory: Record<string, UserDirectoryEntry>,
    allWithdrawals: any[],
  ) => {
    try {
      const userStats = await getUserStats(userId)
      const user = directory[userId]

      // Get user's withdrawal history (from the just-fetched list, not the
      // still-empty component state — the old code read stale state here).
      const userWithdrawals = allWithdrawals.filter((w) => w.userId === userId && w.status === "completed")
      const totalWithdrawn = userWithdrawals.reduce((sum, w) => sum + (Number(w.amount) || 0), 0)

      // Real account age in days, from the user's stats doc (falls back to
      // the directory join date when stats have no timestamp). The old code
      // hard-coded 0 here, which made `accountAge < 3` always true — every
      // withdrawal was labelled HIGH risk.
      const createdRaw = (userStats as any)?.createdAt
      const createdMs = createdRaw?.toDate
        ? createdRaw.toDate().getTime()
        : createdRaw?.seconds
          ? createdRaw.seconds * 1000
          : createdRaw
            ? new Date(createdRaw).getTime()
            : NaN
      const accountAge = Number.isNaN(createdMs) ? 0 : Math.max(0, Math.floor((Date.now() - createdMs) / 86400000))

      // Determine risk level
      let riskLevel: "low" | "medium" | "high" = "low"
      if (totalWithdrawn > 1000 || accountAge < 7) riskLevel = "medium"
      if (totalWithdrawn > 5000 || accountAge < 3) riskLevel = "high"

      const displayName = user?.displayName
      const email = user?.email

      return {
        name: displayName || email || "Unknown User",
        email: email || "No email",
        totalWithdrawn,
        accountAge,
        riskLevel,
      }
    } catch (error) {
      console.error("Error fetching user info:", error)
      return {
        name: "Unknown User",
        email: "No email",
        totalWithdrawn: 0,
        accountAge: 0,
        riskLevel: "low" as const,
      }
    }
  }

  // Fetch data
  const fetchData = async () => {
    try {
      setLoading(true)
      const directory = await getUserDirectory()

      // Fetch withdrawals
      const withdrawalsData = (await getCollection("withdrawals")) as any[]

      // Fetch user info for each withdrawal
      const withdrawalsWithUserInfo = (await Promise.all(
        withdrawalsData.map(async (withdrawal: any) => {
          const userInfo = await fetchUserInfo(withdrawal.userId, directory, withdrawalsData)
          return {
            ...withdrawal,
            userInfo,
          }
        }),
      )) as Withdrawal[]

      setWithdrawals(withdrawalsWithUserInfo)

      // Calculate enhanced stats
      const totalWithdrawals = withdrawalsWithUserInfo
        .filter((w) => w.status === "completed")
        .reduce((sum, w) => sum + w.amount, 0)

      const pendingWithdrawals = withdrawalsWithUserInfo.filter((w) => w.status === "pending")
      const totalPendingAmount = pendingWithdrawals.reduce((sum, w) => sum + w.amount, 0)

      const completedCount = withdrawalsWithUserInfo.filter((w) => w.status === "completed").length
      const rejectedCount = withdrawalsWithUserInfo.filter((w) => w.status === "rejected").length
      const processingCount = withdrawalsWithUserInfo.filter((w) => w.status === "processing").length

      const averageWithdrawal = completedCount > 0 ? totalWithdrawals / completedCount : 0

      setStats({
        totalWithdrawals,
        pendingWithdrawals: totalPendingAmount,
        completedWithdrawals: completedCount,
        rejectedWithdrawals: rejectedCount,
        processingWithdrawals: processingCount,
        totalPendingAmount,
        averageWithdrawal,
      })
    } catch (error) {
      console.error("Error fetching withdrawals:", error)
      toast({
        title: "Error",
        description: "Failed to load withdrawals data",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    // Admin only — the admin layout also gates, this is the page-level check.
    if (!user) {
      router.push("/admin-login")
      return
    }
    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }
    fetchData()
  }, [user, router])

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true)
    fetchData()
  }

  // Filter and sort withdrawals
  const filteredWithdrawals = withdrawals
    .filter((withdrawal) => {
      const matchesSearch =
        withdrawal.id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        withdrawal.userInfo?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        withdrawal.userInfo?.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        withdrawal.transactionHash?.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesStatus = statusFilter === "all" || withdrawal.status === statusFilter
      const matchesMethod = methodFilter === "all" || withdrawal.method === methodFilter

      return matchesSearch && matchesStatus && matchesMethod
    })
    .sort((a, b) => {
      const dateA = new Date(a.createdAt?.seconds ? a.createdAt.seconds * 1000 : a.createdAt || 0).getTime()
      const dateB = new Date(b.createdAt?.seconds ? b.createdAt.seconds * 1000 : b.createdAt || 0).getTime()
      return sortOrder === "asc" ? dateA - dateB : dateB - dateA
    })

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === "asc" ? "desc" : "asc")
  }

  const handleViewWithdrawal = (withdrawal: Withdrawal) => {
    setSelectedWithdrawal(withdrawal)
    setWithdrawalDetailsOpen(true)
  }

  // Enhanced approval process
  const openApproveDialog = (withdrawalId: string) => {
    setWithdrawalToProcess(withdrawalId)
    setTransactionHash("")
    setAdminNotes("")
    setApproveDialogOpen(true)
  }

  const handleApproveWithdrawal = async () => {
    if (!withdrawalToProcess) return
    setProcessing(true)

    try {
      const withdrawal = withdrawals.find((w) => w.id === withdrawalToProcess)
      if (!withdrawal) throw new Error("Withdrawal not found")

      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) {
        throw new Error("Authentication required. Please log in again.")
      }

      const response = await fetch("/api/admin/process-withdrawal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          withdrawalId: withdrawalToProcess,
          action: "completed",
          adminNotes: adminNotes || "Withdrawal approved and completed",
          transactionHash,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.error || "Failed to approve withdrawal")
      }

      toast({
        title: "✅ Success",
        description: "Withdrawal approved and completed successfully",
      })

      setApproveDialogOpen(false)
      setWithdrawalDetailsOpen(false)
      fetchData()
    } catch (error: any) {
      console.error("Error approving withdrawal:", error)
      toast({
        title: "❌ Error",
        description: error.message || "Failed to approve withdrawal",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  const openRejectDialog = (withdrawalId: string) => {
    setWithdrawalToProcess(withdrawalId)
    setRejectionReason("")
    setRejectDialogOpen(true)
  }

  const handleRejectWithdrawal = async () => {
    if (!withdrawalToProcess || !rejectionReason) return
    setProcessing(true)

    try {
      const withdrawal = withdrawals.find((w) => w.id === withdrawalToProcess)
      if (!withdrawal) throw new Error("Withdrawal not found")

      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) {
        throw new Error("Authentication required. Please log in again.")
      }

      const response = await fetch("/api/admin/process-withdrawal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          withdrawalId: withdrawalToProcess,
          action: "rejected",
          adminNotes: rejectionReason,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.error || "Failed to reject withdrawal")
      }

      toast({
        title: "✅ Success",
        description: "Withdrawal rejected and amount refunded",
      })

      setRejectDialogOpen(false)
      setWithdrawalDetailsOpen(false)
      fetchData()
    } catch (error: any) {
      console.error("Error rejecting withdrawal:", error)
      toast({
        title: "❌ Error",
        description: error.message || "Failed to reject withdrawal",
        variant: "destructive",
      })
    } finally {
      setProcessing(false)
    }
  }

  const exportToCSV = () => {
    try {
      const headers = [
        "Withdrawal ID",
        "User",
        "Email",
        "Method",
        "Amount",
        "Final Amount",
        "Network Fee",
        "Status",
        "Date",
        "Transaction Hash",
        "Risk Level",
      ]

      const csvData = filteredWithdrawals.map((w) => [
        w.id || "",
        w.userInfo?.name || "Unknown",
        w.userInfo?.email || "No email",
        w.method,
        w.amount.toString(),
        w.finalAmount?.toString() || w.amount.toString(),
        w.networkFee?.toString() || "1.00",
        w.status,
        formatDateTime(w.createdAt),
        w.transactionHash || "",
        w.userInfo?.riskLevel || "low",
      ])

      const csvContent = [headers.join(","), ...csvData.map((row) => row.join(","))].join("\n")

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.setAttribute("href", url)
      link.setAttribute("download", `withdrawals_${new Date().toISOString().split("T")[0]}.csv`)
      link.style.visibility = "hidden"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      toast({
        title: "📊 Export Complete",
        description: "Withdrawals data exported successfully",
      })
    } catch (error) {
      console.error("Error exporting to CSV:", error)
      toast({
        title: "❌ Export Failed",
        description: "Failed to export withdrawals",
        variant: "destructive",
      })
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast({
      title: "📋 Copied",
      description: "Copied to clipboard",
    })
  }

  const getRiskBadgeColor = (riskLevel: string) => {
    switch (riskLevel) {
      case "high":
        return "bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/40 dark:text-rose-300"
      case "medium":
        return "bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/40 dark:text-amber-300"
      default:
        return "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300"
    }
  }

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        eyebrow="Admin Desk"
        title="💰 Withdrawal Management"
        description="Manage USDT (TRC20) withdrawals with enhanced security and automation ✨"
        accent="fuchsia"
        actions={(
          <>
            <Button variant="outline" onClick={handleRefresh} disabled={refreshing} className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 px-5">
              <RefreshCw className={`me-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>
            <Button onClick={exportToCSV} className="min-h-11 bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 px-5">
              <Download className="me-2 h-4 w-4" />
              Export Data
            </Button>
          </>
        )}
      />

      {/* Enhanced Stats Cards */}
      <div className="adm-stagger grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-4">
        <AdminStatCard
          label="Total Withdrawals"
          value={`$${stats.totalWithdrawals.toFixed(2)}`}
          icon={Wallet}
          accent="fuchsia"
          hint={
            <span className="flex items-center">
              <TrendingUp className="me-1 h-3 w-3" />
              Avg: ${stats.averageWithdrawal.toFixed(2)}
            </span>
          }
        />

        <AdminStatCard
          label="Pending Amount"
          value={`$${stats.totalPendingAmount.toFixed(2)}`}
          icon={Clock}
          accent="amber"
          hint={
            <span className="flex items-center">
              <AlertCircle className="me-1 h-3 w-3" />
              Awaiting approval
            </span>
          }
        />

        <AdminStatCard
          label="Processing"
          value={stats.processingWithdrawals}
          icon={Shield}
          accent="cyan"
          hint={
            <span className="flex items-center">
              <Star className="me-1 h-3 w-3" />
              In progress
            </span>
          }
        />

        <AdminStatCard
          label="Completed"
          value={stats.completedWithdrawals}
          icon={CheckCircle}
          accent="emerald"
          hint={
            <span className="flex items-center">
              <CheckCircle className="me-1 h-3 w-3" />
              Successfully processed
            </span>
          }
        />
      </div>

      {/* Main Content Card */}
      <Card className="rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader>
          <CardTitle className="flex items-center text-2xl text-slate-900 dark:text-white">
            <span className="me-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-lg shadow-fuchsia-500/30">
              <Sparkles className="h-6 w-6" aria-hidden />
            </span>
            Withdrawal Requests
          </CardTitle>
          <CardDescription>
            Enhanced withdrawal management with security features and automation ✨
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          {/* Enhanced Filters Section */}
          <div className="mb-6 space-y-4">
            <div className="flex w-full items-center space-x-2 group">
              <div className="relative flex-1">
                <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fuchsia-500" />
                <Input
                  placeholder="Search by ID, user, email, or transaction hash... 🔍"
                  className="min-h-11 ps-10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5" aria-label="Withdrawal filters">
              {(
                [
                  ["all", "All Statuses"],
                  ["pending", "Pending"],
                  ["processing", "Processing"],
                  ["completed", "Completed"],
                  ["rejected", "Rejected"],
                ] as const
              ).map(([value, label]) => (
                <AdminFilterChip
                  key={value}
                  active={statusFilter === value}
                  onClick={() => setStatusFilter(value)}
                  accent="fuchsia"
                >
                  {label}
                </AdminFilterChip>
              ))}

              <Select value={methodFilter} onValueChange={setMethodFilter}>
                <SelectTrigger className="min-h-11 w-[160px] rounded-full border-2 border-sky-200 bg-sky-500/5 font-semibold text-sky-800 dark:border-sky-500/30 dark:text-sky-200">
                  <CreditCard className="me-2 h-4 w-4 text-sky-500" />
                  <SelectValue placeholder="Method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Methods</SelectItem>
                  <SelectItem value="trc20">💎 TRC20 USDT</SelectItem>
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                size="icon"
                onClick={toggleSortOrder}
                className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 min-h-11 min-w-11 px-0 rounded-full"
                aria-label="Toggle sort order"
              >
                <ArrowDownUp className="h-4 w-4 text-fuchsia-500" />
              </Button>
            </div>
          </div>

          {/* Enhanced Table Section */}
          {loading ? (
            <div className="flex flex-col items-center justify-center space-y-4 py-16">
              <div className="h-14 w-14 animate-spin rounded-full border-4 border-fuchsia-500/20 border-t-fuchsia-500"></div>
              <p className="font-medium text-slate-600 dark:text-slate-300">Loading withdrawals...</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Risk</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredWithdrawals.map((withdrawal) => (
                    <TableRow
                      key={withdrawal.id}
                      className="group cursor-pointer"
                    >
                      <TableCell className="font-mono font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                        <div className="flex items-center">
                          <div className="me-2 h-2 w-2 rounded-full bg-fuchsia-500"></div>
                          <span
                            className="cursor-pointer hover:underline"
                            onClick={() => copyToClipboard(withdrawal.id || "")}
                          >
                            {withdrawal.id?.substring(0, 8)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center font-semibold text-slate-900 dark:text-white">
                            {withdrawal.userInfo?.email || withdrawal.userInfo?.name}
                          </div>
                          <div className="text-sm text-slate-500 dark:text-slate-400">{withdrawal.userInfo?.name}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className="whitespace-nowrap bg-sky-500/10 text-sky-700 ring-1 ring-sky-500/40 hover:bg-sky-500/15 dark:text-sky-300">
                          💎 TRC20 USDT
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="text-lg font-extrabold tracking-tight text-fuchsia-700 dark:text-fuchsia-300">
                            ${withdrawal.amount.toFixed(2)}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Net: ${(withdrawal.finalAmount || withdrawal.amount - 1).toFixed(2)}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <AdminStatusPill status={withdrawal.status} />
                      </TableCell>
                      <TableCell>
                        <Badge className={getRiskBadgeColor(withdrawal.userInfo?.riskLevel || "low")}>
                          {withdrawal.userInfo?.riskLevel?.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-slate-600 dark:text-slate-300">
                        <div className="space-y-1">
                          <div>{formatDateTime(withdrawal.createdAt)}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleViewWithdrawal(withdrawal)
                            }}
                            className="min-h-11 min-w-11 px-0 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 hover:text-indigo-800 dark:text-indigo-300"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {withdrawal.status === "pending" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openApproveDialog(withdrawal.id || "")
                                }}
                                className="min-h-11 min-w-11 px-0 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 hover:text-emerald-800 dark:text-emerald-300"
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openRejectDialog(withdrawal.id || "")
                                }}
                                className="min-h-11 min-w-11 px-0 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 hover:text-rose-800 dark:text-rose-300"
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredWithdrawals.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12">
                        <div className="flex flex-col items-center space-y-4">
                          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-lg shadow-fuchsia-500/30">
                            <Search className="h-8 w-8" aria-hidden />
                          </span>
                          <p className="text-slate-500 dark:text-slate-400">
                            No withdrawals found matching your filters 🔍
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Enhanced Withdrawal Details Dialog */}
      <Dialog open={withdrawalDetailsOpen} onOpenChange={setWithdrawalDetailsOpen}>
        <DialogContent className="adm-pop max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-[800px] rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <DialogHeader>
            <DialogTitle className="flex items-center text-2xl text-slate-900 dark:text-white">
              <span className="me-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-lg shadow-fuchsia-500/30">
                <Sparkles className="h-5 w-5" aria-hidden />
              </span>
              Withdrawal Details
            </DialogTitle>
            <DialogDescription>
              Comprehensive withdrawal information with security analysis ✨
            </DialogDescription>
          </DialogHeader>
          {selectedWithdrawal && (
            <div className="max-h-[70vh] space-y-6 overflow-y-auto pe-1">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">Withdrawal ID</h4>
                  <div className="flex items-center space-x-2">
                    <p className="flex-1 break-all rounded-2xl border-2 border-fuchsia-200/80 bg-fuchsia-500/5 p-3 font-mono text-sm dark:border-fuchsia-500/30" dir="ltr">
                      {selectedWithdrawal.id}
                    </p>
                    <Button variant="ghost" size="sm" className="min-h-11 min-w-11 px-0 bg-fuchsia-500/10 text-fuchsia-700 hover:bg-fuchsia-500/20 dark:text-fuchsia-300" onClick={() => copyToClipboard(selectedWithdrawal.id || "")} aria-label="Copy withdrawal ID">
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">Date & Time</h4>
                  <p className="rounded-2xl border-2 border-sky-200/80 bg-sky-500/5 p-3 dark:border-sky-500/30">{formatDateTime(selectedWithdrawal.createdAt)}</p>
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">User Information</h4>
                  <div className="rounded-2xl border-2 border-violet-200/80 bg-violet-500/5 p-3.5 dark:border-violet-500/30">
                    <p className="break-all font-semibold text-slate-900 dark:text-white">{selectedWithdrawal.userInfo?.email || selectedWithdrawal.userInfo?.name}</p>
                    <p className="text-sm text-violet-700 dark:text-violet-300">
                      {selectedWithdrawal.userInfo?.name}
                    </p>
                    <div className="flex items-center space-x-2 mt-2">
                      <Badge className={getRiskBadgeColor(selectedWithdrawal.userInfo?.riskLevel || "low")}>
                        {selectedWithdrawal.userInfo?.riskLevel?.toUpperCase()} RISK
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">Status</h4>
                  <AdminStatusPill status={selectedWithdrawal.status} />
                </div>
              </div>

              {/* Amount Breakdown */}
              <div className="space-y-3">
                <h4 className="flex items-center text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">
                  <DollarSign className="mr-2 h-4 w-4" />
                  Amount Breakdown
                </h4>
                <Card className="rounded-3xl border-2 border-emerald-300/60 bg-emerald-500/5 shadow-none dark:border-emerald-500/40">
                  <CardContent className="p-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-emerald-700 dark:text-emerald-300">Requested Amount</p>
                        <p className="text-2xl font-bold text-emerald-800 dark:text-emerald-200">
                          ${selectedWithdrawal.amount.toFixed(2)}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-emerald-700 dark:text-emerald-300">Network Fee</p>
                        <p className="text-lg font-medium text-emerald-700 dark:text-emerald-300">
                          -${(selectedWithdrawal.networkFee || 1.0).toFixed(2)}
                        </p>
                      </div>
                      <div className="col-span-2 border-t-2 border-emerald-300/50 pt-2 dark:border-emerald-500/30">
                        <p className="text-sm text-emerald-700 dark:text-emerald-300">Final Amount (User Receives)</p>
                        <p className="text-3xl font-bold text-emerald-800 dark:text-emerald-200">
                          ${(selectedWithdrawal.finalAmount || selectedWithdrawal.amount - 1.0).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Payment Details */}
              <div className="space-y-3">
                <h4 className="flex items-center text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">
                  <CreditCard className="mr-2 h-4 w-4" />
                  Payment Details
                </h4>
                <Card className="rounded-3xl border-2 border-sky-200/80 bg-sky-500/5 shadow-none dark:border-sky-500/30">
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-sky-700 dark:text-sky-300">Method</span>
                        <Badge className="bg-sky-500/10 text-sky-700 ring-1 ring-sky-500/40 hover:bg-sky-500/15 dark:text-sky-300">💎 TRC20 USDT</Badge>
                      </div>
                      {Object.entries(selectedWithdrawal.details || {}).map(([key, value]) => (
                        <div
                          key={key}
                          className="flex justify-between py-2 border-b border-sky-200/80 dark:border-sky-500/30 last:border-0"
                        >
                          <span className="text-sm capitalize font-medium text-sky-700 dark:text-sky-300">
                            {key.replace(/([A-Z])/g, " $1").replace(/_/g, " ")}
                          </span>
                          <div className="flex items-center space-x-2">
                            <span className="break-all rounded-lg bg-sky-500/10 px-2 py-1 font-mono text-xs text-sky-900 dark:text-sky-100" dir="ltr">
                              {value as string}
                            </span>
                            {key === "address" && (
                              <Button variant="ghost" size="sm" className="min-h-11 min-w-11 px-0 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:text-sky-300" onClick={() => copyToClipboard(value as string)} aria-label="Copy address">
                                <Copy className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Transaction Hash */}
              {selectedWithdrawal.transactionHash && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">Transaction Hash</h4>
                  <div className="flex items-center space-x-2">
                    <p className="flex-1 break-all rounded-2xl border-2 border-slate-200 bg-slate-500/5 p-3 font-mono text-xs dark:border-slate-700" dir="ltr">
                      {selectedWithdrawal.transactionHash}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="min-h-11 min-w-11 px-0 bg-slate-500/10 text-slate-700 hover:bg-slate-500/20 dark:text-slate-200"
                      onClick={() => copyToClipboard(selectedWithdrawal.transactionHash || "")}
                      aria-label="Copy transaction hash"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="min-h-11 min-w-11 px-0 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      aria-label="View transaction on Tronscan"
                      onClick={() =>
                        window.open(
                          `https://tronscan.org/#/transaction/${selectedWithdrawal.transactionHash}`,
                          "_blank",
                        )
                      }
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Admin Notes */}
              {(selectedWithdrawal.notes || selectedWithdrawal.adminNotes) && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">Admin Notes</h4>
                  <div className="rounded-2xl border-2 border-indigo-200/80 bg-indigo-500/5 p-4 dark:border-indigo-500/30">
                    <p className="text-slate-700 dark:text-slate-200">
                      {selectedWithdrawal.adminNotes || selectedWithdrawal.notes}
                    </p>
                  </div>
                </div>
              )}

              {/* User History Summary */}
              <div className="space-y-3">
                <h4 className="flex items-center text-xs font-bold uppercase tracking-[0.14em] text-fuchsia-700 dark:text-fuchsia-300">
                  <Users className="mr-2 h-4 w-4" />
                  User Summary
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl border-2 border-sky-200/80 bg-sky-500/5 p-3.5 text-center dark:border-sky-500/30">
                    <p className="text-sm font-semibold text-sky-700 dark:text-sky-300">Total Withdrawn</p>
                    <p className="text-lg font-extrabold text-sky-800 dark:text-sky-200">
                      ${(selectedWithdrawal.userInfo?.totalWithdrawn || 0).toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-2xl border-2 border-fuchsia-200/80 bg-fuchsia-500/5 p-3.5 text-center dark:border-fuchsia-500/30">
                    <p className="text-sm font-semibold text-fuchsia-700 dark:text-fuchsia-300">Risk Level</p>
                    <Badge className={getRiskBadgeColor(selectedWithdrawal.userInfo?.riskLevel || "low")}>
                      {selectedWithdrawal.userInfo?.riskLevel?.toUpperCase()}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              {selectedWithdrawal.status === "pending" && (
                <div className="flex space-x-4 pt-4">
                  <Button
                    className="min-h-11 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-500 hover:to-teal-500 flex-1"
                    onClick={() => openApproveDialog(selectedWithdrawal.id || "")}
                  >
                    <CheckCircle className="mr-2 h-5 w-5" />
                    Approve Withdrawal
                  </Button>
                  <Button
                    className="min-h-11 bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-lg shadow-rose-500/25 hover:from-rose-500 hover:to-red-500 flex-1"
                    onClick={() => openRejectDialog(selectedWithdrawal.id || "")}
                  >
                    <XCircle className="mr-2 h-5 w-5" />
                    Reject Withdrawal
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Enhanced Approve Withdrawal Dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent className="adm-pop max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-[600px] rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 border-emerald-300/60 dark:border-emerald-500/40">
          <DialogHeader>
            <DialogTitle className="flex items-center text-xl text-slate-900 dark:text-white">
              <span className="me-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
                <CheckCircle className="h-5 w-5" aria-hidden />
              </span>
              Approve Withdrawal
            </DialogTitle>
            <DialogDescription>
              Approve this withdrawal request. Transaction hash is optional for record keeping.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="transaction-hash" className="font-bold text-emerald-700 dark:text-emerald-300">
                Transaction Hash (Optional)
              </Label>
              <Input
                id="transaction-hash"
                placeholder="Enter blockchain transaction hash if payment completed..."
                value={transactionHash}
                onChange={(e) => setTransactionHash(e.target.value)}
                className="min-h-11 rounded-xl"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Optional: Add transaction hash for record keeping (withdrawal will be marked as completed regardless)
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-notes" className="font-bold text-emerald-700 dark:text-emerald-300">
                Admin Notes
              </Label>
              <Textarea
                id="admin-notes"
                placeholder="Add any notes about this approval..."
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="min-h-11 rounded-xl"
              />
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setApproveDialogOpen(false)}
                className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 px-5"
                disabled={processing}
              >
                Cancel
              </Button>
              <Button
                onClick={handleApproveWithdrawal}
                disabled={processing}
                className="min-h-11 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-500 hover:to-teal-500 px-5"
              >
                {processing ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Approve & Complete
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Enhanced Reject Withdrawal Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="adm-pop max-h-[92vh] overflow-y-auto rounded-3xl sm:max-w-[500px] rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 border-rose-300/60 dark:border-rose-500/40">
          <DialogHeader>
            <DialogTitle className="flex items-center text-xl text-slate-900 dark:text-white">
              <span className="me-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30">
                <XCircle className="h-5 w-5" aria-hidden />
              </span>
              Reject Withdrawal
            </DialogTitle>
            <DialogDescription>
              Please provide a detailed reason for rejecting this withdrawal request. The amount will be refunded to
              the user's account.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rejection-reason" className="font-bold text-rose-700 dark:text-rose-300">
                Rejection Reason *
              </Label>
              <Textarea
                id="rejection-reason"
                placeholder="Enter detailed reason for rejection..."
                rows={4}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div className="rounded-2xl border-2 border-rose-300/60 bg-rose-500/10 p-3.5 dark:border-rose-500/40">
              <div className="flex items-center">
                <AlertTriangle className="h-4 w-4 text-rose-600 mr-2" />
                <p className="text-sm text-rose-700 dark:text-rose-300">
                  The withdrawal amount will be automatically refunded to the user's account balance.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setRejectDialogOpen(false)}
                className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 px-5"
                disabled={processing}
              >
                Cancel
              </Button>
              <Button
                onClick={handleRejectWithdrawal}
                disabled={!rejectionReason || processing}
                className="min-h-11 bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-lg shadow-rose-500/25 hover:from-rose-500 hover:to-red-500 px-5"
              >
                {processing ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <XCircle className="mr-2 h-4 w-4" />
                    Reject & Refund
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
