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
  Filter,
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

// Enhanced status badge styling with proper color mapping
const getStatusBadgeProps = (status: string) => {
  switch (status?.toLowerCase()) {
    case "completed":
      return {
        variant: "default" as const,
        className: "bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 border-green-200 hover:shadow-lg",
        icon: <CheckCircle className="mr-1 h-3 w-3" />,
      }
    case "pending":
      return {
        variant: "outline" as const,
        className:
          "bg-gradient-to-r from-emerald-100 to-emerald-100 text-emerald-700 border-emerald-200 hover:shadow-lg animate-pulse",
        icon: <Clock className="mr-1 h-3 w-3" />,
      }
    case "processing":
      return {
        variant: "secondary" as const,
        className: "bg-gradient-to-r from-blue-100 to-cyan-100 text-blue-700 border-blue-200 hover:shadow-lg",
        icon: <Shield className="mr-1 h-3 w-3" />,
      }
    case "rejected":
      return {
        variant: "destructive" as const,
        className: "bg-gradient-to-r from-red-100 to-rose-100 text-red-700 border-red-200 hover:shadow-lg",
        icon: <XCircle className="mr-1 h-3 w-3" />,
      }
    default:
      return {
        variant: "outline" as const,
        className: "bg-gray-100 text-gray-700 border-gray-200",
        icon: <AlertCircle className="mr-1 h-3 w-3" />,
      }
  }
}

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
        return "bg-red-100 text-red-800 border-red-200"
      case "medium":
        return "bg-emerald-100 text-emerald-800 border-emerald-200"
      default:
        return "bg-green-100 text-green-800 border-green-200"
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-blue-900 dark:to-purple-900">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-pink-200 to-purple-200 rounded-full opacity-20 animate-float"></div>
        <div className="absolute top-1/2 -left-20 w-60 h-60 bg-gradient-to-br from-blue-200 to-cyan-200 rounded-full opacity-20 animate-float-delayed"></div>
        <div className="absolute bottom-20 right-1/4 w-40 h-40 bg-gradient-to-br from-green-200 to-emerald-200 rounded-full opacity-20 animate-float-slow"></div>
        <div className="absolute top-1/4 left-1/3 w-32 h-32 bg-gradient-to-br from-emerald-200 to-orange-200 rounded-full opacity-20 animate-pulse"></div>
      </div>

      <div className="relative space-y-8 p-6 animate-fade-in-up">
        {/* Header Section */}
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-blue-600 bg-clip-text text-transparent animate-gradient-x">
              💰 Withdrawal Management
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-300 animate-fade-in-up delay-200">
              Manage USDT (TRC20) withdrawals with enhanced security and automation ✨
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={refreshing}
              className="bg-white/80 backdrop-blur-sm border-purple-200 hover:bg-purple-50 hover:border-purple-300 transition-all duration-300 hover:scale-105 hover:shadow-lg"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>
            <Button
              onClick={exportToCSV}
              className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"
            >
              <Download className="mr-2 h-4 w-4" />
              Export Data
            </Button>
          </div>
        </div>

        {/* Enhanced Stats Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 animate-fade-in-up delay-300">
          <Card className="bg-gradient-to-br from-emerald-100 to-teal-100 dark:from-emerald-900/30 dark:to-teal-900/30 border-emerald-200 dark:border-emerald-700 hover:shadow-xl transition-all duration-300 hover:scale-105 group">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                Total Withdrawals
              </CardTitle>
              <div className="p-2 bg-emerald-200 dark:bg-emerald-800 rounded-full group-hover:animate-bounce">
                <Wallet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-emerald-800 dark:text-emerald-200">
                ${stats.totalWithdrawals.toFixed(2)}
              </div>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center mt-1">
                <TrendingUp className="h-3 w-3 mr-1" />
                Avg: ${stats.averageWithdrawal.toFixed(2)}
              </p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-emerald-100 to-orange-100 dark:from-emerald-900/30 dark:to-orange-900/30 border-emerald-200 dark:border-emerald-700 hover:shadow-xl transition-all duration-300 hover:scale-105 group">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Pending Amount</CardTitle>
              <div className="p-2 bg-emerald-200 dark:bg-emerald-800 rounded-full group-hover:animate-pulse">
                <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-emerald-800 dark:text-emerald-200">
                ${stats.totalPendingAmount.toFixed(2)}
              </div>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center mt-1">
                <AlertCircle className="h-3 w-3 mr-1" />
                Awaiting approval
              </p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-blue-100 to-cyan-100 dark:from-blue-900/30 dark:to-cyan-900/30 border-blue-200 dark:border-blue-700 hover:shadow-xl transition-all duration-300 hover:scale-105 group">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-blue-700 dark:text-blue-300">Processing</CardTitle>
              <div className="p-2 bg-blue-200 dark:bg-blue-800 rounded-full group-hover:animate-bounce">
                <Shield className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-800 dark:text-blue-200">{stats.processingWithdrawals}</div>
              <p className="text-xs text-blue-600 dark:text-blue-400 flex items-center mt-1">
                <Star className="h-3 w-3 mr-1" />
                In progress
              </p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-rose-100 to-pink-100 dark:from-rose-900/30 dark:to-pink-900/30 border-rose-200 dark:border-rose-700 hover:shadow-xl transition-all duration-300 hover:scale-105 group">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-rose-700 dark:text-rose-300">Completed</CardTitle>
              <div className="p-2 bg-rose-200 dark:bg-rose-800 rounded-full group-hover:animate-pulse">
                <CheckCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-rose-800 dark:text-rose-200">{stats.completedWithdrawals}</div>
              <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center mt-1">
                <CheckCircle className="h-3 w-3 mr-1" />
                Successfully processed
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Card */}
        <Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-purple-200 dark:border-purple-700 shadow-2xl hover:shadow-3xl transition-all duration-500 animate-fade-in-up delay-500">
          <CardHeader className="bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 text-white rounded-t-lg">
            <CardTitle className="flex items-center text-2xl">
              <Sparkles className="mr-3 h-6 w-6 animate-pulse" />
              Withdrawal Requests
            </CardTitle>
            <CardDescription className="text-purple-100">
              Enhanced withdrawal management with security features and automation ✨
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            {/* Enhanced Filters Section */}
            <div className="flex flex-col gap-4 md:flex-row mb-6 animate-fade-in-up delay-700">
              <div className="flex w-full items-center space-x-2 group">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400 group-hover:text-purple-600 transition-colors" />
                  <Input
                    placeholder="Search by ID, user, email, or transaction hash... 🔍"
                    className="pl-10 bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-700 focus:border-purple-400 focus:ring-purple-400 transition-all duration-300"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-[140px] bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700 hover:bg-blue-100 transition-all duration-300">
                    <Filter className="mr-2 h-4 w-4 text-blue-500" />
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="pending">🟡 Pending</SelectItem>
                    <SelectItem value="processing">🔵 Processing</SelectItem>
                    <SelectItem value="completed">🟢 Completed</SelectItem>
                    <SelectItem value="rejected">🔴 Rejected</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={methodFilter} onValueChange={setMethodFilter}>
                  <SelectTrigger className="w-[140px] bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700 hover:bg-emerald-100 transition-all duration-300">
                    <CreditCard className="mr-2 h-4 w-4 text-emerald-500" />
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
                  className="bg-pink-50 dark:bg-pink-900/20 border-pink-200 dark:border-pink-700 hover:bg-pink-100 hover:scale-110 transition-all duration-300"
                >
                  <ArrowDownUp className="h-4 w-4 text-pink-500" />
                </Button>
              </div>
            </div>

            {/* Enhanced Table Section */}
            {loading ? (
              <div className="flex flex-col justify-center items-center py-16 space-y-4">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-purple-200 border-t-purple-500 rounded-full animate-spin"></div>
                  <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-pink-500 rounded-full animate-spin animate-reverse-spin"></div>
                </div>
                <p className="text-lg text-purple-600 dark:text-purple-400 animate-pulse">Loading withdrawals...</p>
              </div>
            ) : (
              <div className="rounded-xl overflow-hidden border border-purple-200 dark:border-purple-700 animate-fade-in-up delay-1000">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gradient-to-r from-purple-100 to-pink-100 dark:from-purple-900/50 dark:to-pink-900/50 hover:from-purple-200 hover:to-pink-200 transition-all duration-300">
                      <TableHead className="text-purple-700 dark:text-purple-300 font-semibold">ID</TableHead>
                      <TableHead className="text-purple-700 dark:text-purple-300 font-semibold">User</TableHead>
                      <TableHead className="text-purple-700 dark:text-purple-300 font-semibold">Method</TableHead>
                      <TableHead className="text-purple-700 dark:text-purple-300 font-semibold">Amount</TableHead>
                      <TableHead className="text-purple-700 dark:text-purple-300 font-semibold">Status</TableHead>
                      <TableHead className="text-purple-700 dark:text-purple-300 font-semibold">Risk</TableHead>
                      <TableHead className="text-purple-700 dark:text-purple-300 font-semibold">Date</TableHead>
                      <TableHead className="text-right text-purple-700 dark:text-purple-300 font-semibold">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredWithdrawals.map((withdrawal, index) => (
                      <TableRow
                        key={withdrawal.id}
                        className="hover:bg-gradient-to-r hover:from-purple-50 hover:to-pink-50 dark:hover:from-purple-900/20 dark:hover:to-pink-900/20 transition-all duration-300 cursor-pointer group animate-fade-in-up"
                        style={{ animationDelay: `${index * 100}ms` }}
                      >
                        <TableCell className="font-medium text-purple-600 dark:text-purple-400">
                          <div className="flex items-center">
                            <div className="w-2 h-2 bg-purple-400 rounded-full mr-2 group-hover:animate-pulse"></div>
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
                            <div className="font-medium text-gray-900 dark:text-gray-100 group-hover:text-purple-600 transition-colors flex items-center">
                              {withdrawal.userInfo?.email || withdrawal.userInfo?.name}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">{withdrawal.userInfo?.name}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-gradient-to-r from-emerald-100 to-teal-100 text-emerald-700 border-emerald-200 hover:from-emerald-200 hover:to-teal-200 transition-all duration-300">
                            💎 TRC20 USDT
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-bold text-lg text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform duration-300">
                              ${withdrawal.amount.toFixed(2)}
                            </div>
                            <div className="text-xs text-gray-500">
                              Net: ${(withdrawal.finalAmount || withdrawal.amount - 1).toFixed(2)}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const statusProps = getStatusBadgeProps(withdrawal.status)
                            return (
                              <Badge
                                variant={statusProps.variant}
                                className={`transition-all duration-300 hover:scale-110 ${statusProps.className}`}
                              >
                                {statusProps.icon}
                                <span className="capitalize">{withdrawal.status}</span>
                              </Badge>
                            )
                          })()}
                        </TableCell>
                        <TableCell>
                          <Badge className={getRiskBadgeColor(withdrawal.userInfo?.riskLevel || "low")}>
                            {withdrawal.userInfo?.riskLevel?.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-600 dark:text-gray-400">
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
                              className="bg-gradient-to-r from-blue-100 to-purple-100 hover:from-blue-200 hover:to-purple-200 text-blue-700 hover:text-purple-700 border border-blue-200 hover:border-purple-200 transition-all duration-300 hover:scale-105 hover:shadow-lg"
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
                                  className="bg-gradient-to-r from-green-100 to-emerald-100 hover:from-green-200 hover:to-emerald-200 text-green-700 border border-green-200 transition-all duration-300 hover:scale-105"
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
                                  className="bg-gradient-to-r from-red-100 to-rose-100 hover:from-red-200 hover:to-rose-200 text-red-700 border border-red-200 transition-all duration-300 hover:scale-105"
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
                            <div className="w-16 h-16 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full flex items-center justify-center">
                              <Search className="h-8 w-8 text-purple-400" />
                            </div>
                            <p className="text-lg text-gray-500 dark:text-gray-400">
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
          <DialogContent className="sm:max-w-[800px] bg-gradient-to-br from-white to-purple-50 dark:from-gray-800 dark:to-purple-900/20 border-purple-200 dark:border-purple-700">
            <DialogHeader>
              <DialogTitle className="text-2xl bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent flex items-center">
                <Sparkles className="mr-2 h-6 w-6 text-purple-500" />
                Withdrawal Details
              </DialogTitle>
              <DialogDescription className="text-purple-600 dark:text-purple-400">
                Comprehensive withdrawal information with security analysis ✨
              </DialogDescription>
            </DialogHeader>
            {selectedWithdrawal && (
              <div className="space-y-6 animate-fade-in-up max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400">Withdrawal ID</h4>
                    <div className="flex items-center space-x-2">
                      <p className="font-mono text-lg bg-purple-100 dark:bg-purple-900/30 p-2 rounded-lg flex-1">
                        {selectedWithdrawal.id}
                      </p>
                      <Button variant="ghost" size="sm" onClick={() => copyToClipboard(selectedWithdrawal.id || "")}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400">Date & Time</h4>
                    <p className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg">{formatDateTime(selectedWithdrawal.createdAt)}</p>
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400">User Information</h4>
                    <div className="bg-emerald-100 dark:bg-emerald-900/30 p-3 rounded-lg">
                      <p className="font-medium">{selectedWithdrawal.userInfo?.email || selectedWithdrawal.userInfo?.name}</p>
                      <p className="text-sm text-emerald-600 dark:text-emerald-400">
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
                    <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400">Status</h4>
                    <Badge
                      variant={
                        selectedWithdrawal.status === "completed"
                          ? "default"
                          : selectedWithdrawal.status === "pending"
                            ? "outline"
                            : selectedWithdrawal.status === "processing"
                              ? "secondary"
                              : "destructive"
                      }
                      className={`text-lg p-3 ${
                        selectedWithdrawal.status === "completed"
                          ? "bg-gradient-to-r from-green-100 to-emerald-100 text-green-700 border-green-200"
                          : selectedWithdrawal.status === "pending"
                            ? "bg-gradient-to-r from-emerald-100 to-emerald-100 text-emerald-700 border-emerald-200 animate-pulse"
                            : selectedWithdrawal.status === "processing"
                              ? "bg-gradient-to-r from-blue-100 to-cyan-100 text-blue-700 border-blue-200"
                              : "bg-gradient-to-r from-red-100 to-rose-100 text-red-700 border-red-200"
                      }`}
                    >
                      {selectedWithdrawal.status === "completed" && <CheckCircle className="mr-2 h-4 w-4" />}
                      {selectedWithdrawal.status === "pending" && <Clock className="mr-2 h-4 w-4" />}
                      {selectedWithdrawal.status === "processing" && <Shield className="mr-2 h-4 w-4" />}
                      {selectedWithdrawal.status === "rejected" && <XCircle className="mr-2 h-4 w-4" />}
                      <span className="capitalize">{selectedWithdrawal.status}</span>
                    </Badge>
                  </div>
                </div>

                {/* Amount Breakdown */}
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400 flex items-center">
                    <DollarSign className="mr-2 h-4 w-4" />
                    Amount Breakdown
                  </h4>
                  <Card className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-700">
                    <CardContent className="p-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-green-600 dark:text-green-400">Requested Amount</p>
                          <p className="text-2xl font-bold text-green-800 dark:text-green-200">
                            ${selectedWithdrawal.amount.toFixed(2)}
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-green-600 dark:text-green-400">Network Fee</p>
                          <p className="text-lg font-medium text-green-700 dark:text-green-300">
                            -${(selectedWithdrawal.networkFee || 1.0).toFixed(2)}
                          </p>
                        </div>
                        <div className="col-span-2 border-t border-green-200 dark:border-green-700 pt-2">
                          <p className="text-sm text-green-600 dark:text-green-400">Final Amount (User Receives)</p>
                          <p className="text-3xl font-bold text-green-800 dark:text-green-200">
                            ${(selectedWithdrawal.finalAmount || selectedWithdrawal.amount - 1.0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Payment Details */}
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400 flex items-center">
                    <CreditCard className="mr-2 h-4 w-4" />
                    Payment Details
                  </h4>
                  <Card className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border-blue-200 dark:border-blue-700">
                    <CardContent className="p-4">
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-sm font-medium text-blue-700 dark:text-blue-300">Method</span>
                          <Badge className="bg-emerald-200 text-emerald-700">💎 TRC20 USDT</Badge>
                        </div>
                        {Object.entries(selectedWithdrawal.details || {}).map(([key, value]) => (
                          <div
                            key={key}
                            className="flex justify-between py-2 border-b border-blue-200 dark:border-blue-700 last:border-0"
                          >
                            <span className="text-sm capitalize font-medium text-blue-700 dark:text-blue-300">
                              {key.replace(/([A-Z])/g, " $1").replace(/_/g, " ")}
                            </span>
                            <div className="flex items-center space-x-2">
                              <span className="font-mono bg-blue-100 dark:bg-blue-900/30 px-2 py-1 rounded text-blue-800 dark:text-blue-200">
                                {value as string}
                              </span>
                              {key === "address" && (
                                <Button variant="ghost" size="sm" onClick={() => copyToClipboard(value as string)}>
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
                    <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400">Transaction Hash</h4>
                    <div className="flex items-center space-x-2">
                      <p className="font-mono bg-gray-100 dark:bg-gray-900/30 p-2 rounded-lg flex-1">
                        {selectedWithdrawal.transactionHash}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(selectedWithdrawal.transactionHash || "")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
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
                    <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400">Admin Notes</h4>
                    <div className="bg-gradient-to-r from-gray-50 to-blue-50 dark:from-gray-900/20 dark:to-blue-900/20 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                      <p className="text-gray-700 dark:text-gray-300">
                        {selectedWithdrawal.adminNotes || selectedWithdrawal.notes}
                      </p>
                    </div>
                  </div>
                )}

                {/* User History Summary */}
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-purple-600 dark:text-purple-400 flex items-center">
                    <Users className="mr-2 h-4 w-4" />
                    User Summary
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-blue-100 dark:bg-blue-900/30 p-3 rounded-lg text-center">
                      <p className="text-sm text-blue-600 dark:text-blue-400">Total Withdrawn</p>
                      <p className="text-lg font-bold text-blue-800 dark:text-blue-200">
                        ${(selectedWithdrawal.userInfo?.totalWithdrawn || 0).toFixed(2)}
                      </p>
                    </div>
                    <div className="bg-purple-100 dark:bg-purple-900/30 p-3 rounded-lg text-center">
                      <p className="text-sm text-purple-600 dark:text-purple-400">Risk Level</p>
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
                      className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"
                      onClick={() => openApproveDialog(selectedWithdrawal.id || "")}
                    >
                      <CheckCircle className="mr-2 h-5 w-5" />
                      Approve Withdrawal
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1 bg-gradient-to-r from-rose-100 to-pink-100 hover:from-rose-200 hover:to-pink-200 text-rose-700 border-rose-200 hover:border-rose-300 transition-all duration-300 hover:scale-105"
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
          <DialogContent className="sm:max-w-[600px] bg-gradient-to-br from-white to-green-50 dark:from-gray-800 dark:to-green-900/20 border-green-200 dark:border-green-700">
            <DialogHeader>
              <DialogTitle className="text-xl text-green-600 dark:text-green-400 flex items-center">
                <CheckCircle className="mr-2 h-5 w-5" />
                Approve Withdrawal
              </DialogTitle>
              <DialogDescription className="text-green-500 dark:text-green-400">
                Approve this withdrawal request. Transaction hash is optional for record keeping.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 animate-fade-in-up">
              <div className="space-y-2">
                <Label htmlFor="transaction-hash" className="text-green-600 dark:text-green-400 font-medium">
                  Transaction Hash (Optional)
                </Label>
                <Input
                  id="transaction-hash"
                  placeholder="Enter blockchain transaction hash if payment completed..."
                  value={transactionHash}
                  onChange={(e) => setTransactionHash(e.target.value)}
                  className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700 focus:border-green-400 focus:ring-green-400 transition-all duration-300"
                />
                <p className="text-xs text-green-600 dark:text-green-400">
                  Optional: Add transaction hash for record keeping (withdrawal will be marked as completed regardless)
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-notes" className="text-green-600 dark:text-green-400 font-medium">
                  Admin Notes
                </Label>
                <Textarea
                  id="admin-notes"
                  placeholder="Add any notes about this approval..."
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-700 focus:border-green-400 focus:ring-green-400 transition-all duration-300"
                />
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setApproveDialogOpen(false)}
                  className="bg-gray-100 hover:bg-gray-200 transition-all duration-300"
                  disabled={processing}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleApproveWithdrawal}
                  disabled={processing}
                  className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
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
          <DialogContent className="sm:max-w-[500px] bg-gradient-to-br from-white to-rose-50 dark:from-gray-800 dark:to-rose-900/20 border-rose-200 dark:border-rose-700">
            <DialogHeader>
              <DialogTitle className="text-xl text-rose-600 dark:text-rose-400 flex items-center">
                <XCircle className="mr-2 h-5 w-5" />
                Reject Withdrawal
              </DialogTitle>
              <DialogDescription className="text-rose-500 dark:text-rose-400">
                Please provide a detailed reason for rejecting this withdrawal request. The amount will be refunded to
                the user's account.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 animate-fade-in-up">
              <div className="space-y-2">
                <Label htmlFor="rejection-reason" className="text-rose-600 dark:text-rose-400 font-medium">
                  Rejection Reason *
                </Label>
                <Textarea
                  id="rejection-reason"
                  placeholder="Enter detailed reason for rejection..."
                  rows={4}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-700 focus:border-rose-400 focus:ring-rose-400 transition-all duration-300"
                />
              </div>
              <div className="bg-rose-100 dark:bg-rose-900/30 p-3 rounded-lg border border-rose-200 dark:border-rose-700">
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
                  className="bg-gray-100 hover:bg-gray-200 transition-all duration-300"
                  disabled={processing}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleRejectWithdrawal}
                  disabled={!rejectionReason || processing}
                  className="bg-gradient-to-r from-rose-500 to-red-500 hover:from-rose-600 hover:to-red-600 transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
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
    </div>
  )
}
