"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Search, Filter, Download, Mail, Ban, Trash2, UserCheck, Eye, Edit, MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { getAllUsers, getUserStats, type UserStats } from "@/lib/firestore-service"
import { ActivityLogger } from "@/lib/user-activities-service"
import { useAuth } from "@/contexts/auth-context"
import { useRouter } from "next/navigation"
import { getFirebaseAuth } from "@/lib/firebase"
import { isUserOnline, formatLastSeen } from "@/lib/presence"

// Enhanced User type
type User = {
  id: string
  email: string
  firstName?: string
  lastName?: string
  phone?: string
  role: string
  createdAt?: any
  lastLogin?: any
  stats?: UserStats
  displayName?: string
  isActive?: boolean
  isBanned?: boolean
  bannedAt?: any
  bannedReason?: string
  bannedBy?: string
  emailVerified?: boolean
  accountStatus?: "pending_verification" | "pending_activation" | "active" | "suspended" | "banned"
  // Presence (W1): written by POST /api/user/heartbeat.
  lastSeenAt?: any
  lastPage?: string
}

export default function UserManagementPage() {
  const [users, setUsers] = useState<User[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [roleFilter, setRoleFilter] = useState("all")
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isBanDialogOpen, setIsBanDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [banReason, setBanReason] = useState("")
  const [editForm, setEditForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    role: "",
    phone: "",
  })
  const [adjustAmount, setAdjustAmount] = useState("")
  const [adjustReason, setAdjustReason] = useState("")
  const [adjusting, setAdjusting] = useState(false)

  const { user, isAdmin } = useAuth()
  const router = useRouter()

  const getAdminToken = async () => {
    const auth = getFirebaseAuth()
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
    if (!token) {
      throw new Error("Admin authentication required")
    }
    return token
  }

  const adminUserRequest = async (userId: string, method: "PATCH" | "DELETE", body?: Record<string, unknown>) => {
    const token = await getAdminToken()
    const response = await fetch(`/api/admin/users/${userId}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })

    const result = await response.json().catch(() => null)
    if (!response.ok) {
      throw new Error(result?.error || "Admin request failed")
    }

    return result
  }

  // Check if user is admin
  useEffect(() => {
    if (typeof isAdmin === "function" && !isAdmin()) {
      router.push("/admin-login")
    } else if (typeof isAdmin !== "function" && user?.role !== "admin") {
      router.push("/admin-login")
    }
  }, [isAdmin, user, router])

  // Fetch all users
  const fetchUsers = async () => {
    try {
      setLoading(true)
      const fetchedUsers = (await getAllUsers()) as User[]

      // Fetch stats for each user
      const usersWithStats = (await Promise.all(
        fetchedUsers.map(async (user: User) => {
          try {
            const stats = await getUserStats(user.id)
            return { ...user, stats }
          } catch (error) {
            console.error(`Error fetching stats for user ${user.id}:`, error)
            return user
          }
        }),
      )) as User[]

      setUsers(usersWithStats)
      setError(null)
    } catch (error) {
      console.error("Error fetching users:", error)
      setError("Failed to fetch users. Please try again later.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  // Export the currently filtered users as CSV (real data, no mock rows).
  const handleExportUsers = () => {
    const headers = ["Name", "Email", "Phone", "Role", "Status", "Balance", "Profit Wallet", "Join Date"]
    const escapeCell = (value: string) => `"${String(value).replace(/"/g, '""')}"`
    const rows = filteredUsers.map((u) => [
      safeGetUserDisplayName(u),
      safeGetEmail(u),
      u.phone || "",
      safeGetRole(u),
      getUserStatus(u),
      safeFormatCurrency(u.stats?.balance),
      safeFormatCurrency((u.stats as any)?.earning_wallet),
      formatDate(u.createdAt),
    ])
    const csv = [headers.join(","), ...rows.map((row) => row.map(escapeCell).join(","))].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `users_${new Date().toISOString().split("T")[0]}.csv`
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success(`Exported ${filteredUsers.length} user${filteredUsers.length === 1 ? "" : "s"} to CSV`)
  }

  // Bulk email goes to the real email-campaigns page, pre-filtered audience
  // is picked there from live Firestore users.
  const handleBulkEmail = () => {
    router.push("/admin/emails")
  }

  // Safe helper functions
  const safeGetUserDisplayName = (user: User) => {
    if (!user) return "Unknown User"

    if (user.displayName && typeof user.displayName === "string" && user.displayName.trim()) {
      return user.displayName.trim()
    }

    const firstName = user.firstName && typeof user.firstName === "string" ? user.firstName.trim() : ""
    const lastName = user.lastName && typeof user.lastName === "string" ? user.lastName.trim() : ""
    const fullName = `${firstName} ${lastName}`.trim()
    if (fullName) {
      return fullName
    }

    if (user.email && typeof user.email === "string" && user.email.includes("@")) {
      const emailUsername = user.email.split("@")[0]
      if (emailUsername) {
        return emailUsername
      }
    }

    return "Unknown User"
  }

  const safeGetRole = (user: User) => {
    if (user.role && typeof user.role === "string") {
      return user.role
    }
    return "user"
  }

  const safeGetEmail = (user: User) => {
    if (user.email && typeof user.email === "string") {
      return user.email
    }
    return "No email"
  }

  const safeFormatCurrency = (value: any) => {
    if (value === null || value === undefined) return "0.00"
    const numValue = typeof value === "string" ? Number.parseFloat(value) : Number(value)
    if (isNaN(numValue)) return "0.00"
    return numValue.toFixed(2)
  }

  const safeFormatNumber = (value: any) => {
    if (value === null || value === undefined) return 0
    const numValue = typeof value === "string" ? Number.parseInt(value) : Number(value)
    if (isNaN(numValue)) return 0
    return numValue
  }

  // Get user status
  const getUserStatus = (user: User) => {
    if (user.isBanned) return "banned"
    if (user.accountStatus === "suspended") return "suspended"
    if (!user.emailVerified) return "pending_verification"
    if (!user.isActive) return "pending_activation"
    return "active"
  }

  // Get status badge color
  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "active":
        return "default"
      case "pending_verification":
      case "pending_activation":
        return "secondary"
      case "suspended":
        return "outline"
      case "banned":
        return "destructive"
      default:
        return "secondary"
    }
  }

  // Presence (W1): online = lastSeenAt within the last ~5 minutes.
  // Computed from the already-loaded users list — no extra query.
  const onlineCount = users.filter((u) => isUserOnline(u.lastSeenAt)).length

  // Filter users
  const filteredUsers = users.filter((user) => {
    const displayName = safeGetUserDisplayName(user).toLowerCase()
    const email = safeGetEmail(user).toLowerCase()
    const matchesSearch = displayName.includes(searchTerm.toLowerCase()) || email.includes(searchTerm.toLowerCase())

    const userStatus = getUserStatus(user)
    const matchesStatus = statusFilter === "all" || userStatus === statusFilter

    const userRole = safeGetRole(user)
    const matchesRole = roleFilter === "all" || userRole === roleFilter

    return matchesSearch && matchesStatus && matchesRole
  })

  // Action handlers - Fixed to prevent auto-opening
  const handleViewUser = (user: User, event?: React.MouseEvent) => {
    if (event) {
      event.preventDefault()
      event.stopPropagation()
    }
    setSelectedUser(user)
    setIsViewDialogOpen(true)
  }

  const handleEditUser = (user: User, event?: React.MouseEvent) => {
    if (event) {
      event.preventDefault()
      event.stopPropagation()
    }
    setSelectedUser(user)
    setEditForm({
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      email: user.email || "",
      role: safeGetRole(user),
      phone: user.phone || "",
    })
    setIsEditDialogOpen(true)
  }

  const handleBanUserDialog = (user: User, event?: React.MouseEvent) => {
    if (event) {
      event.preventDefault()
      event.stopPropagation()
    }
    setSelectedUser(user)
    setIsBanDialogOpen(true)
  }

  const handleDeleteUserDialog = (user: User, event?: React.MouseEvent) => {
    if (event) {
      event.preventDefault()
      event.stopPropagation()
    }
    setSelectedUser(user)
    setIsDeleteDialogOpen(true)
  }

  // Ban user
  const handleBanUser = async () => {
    if (!selectedUser || !banReason.trim()) {
      toast.error("Please provide a ban reason")
      return
    }

    try {
      await adminUserRequest(selectedUser.id, "PATCH", {
        isBanned: true,
        bannedReason: banReason,
        accountStatus: "banned",
        isActive: false,
      })

      // Log activity
      await ActivityLogger.suspiciousActivity(
        selectedUser.id,
        selectedUser.email,
        `User banned by admin: ${banReason}`,
        { bannedBy: user?.id, reason: banReason },
      )

      // Update local state
      setUsers(
        users.map((u) =>
          u.id === selectedUser.id
            ? { ...u, isBanned: true, bannedReason: banReason, accountStatus: "banned", isActive: false }
            : u,
        ),
      )

      toast.success("User banned successfully")
      setIsBanDialogOpen(false)
      setBanReason("")
    } catch (error) {
      console.error("Error banning user:", error)
      toast.error("Failed to ban user")
    }
  }

  // Unban user
  const handleUnbanUser = async (user: User, event?: React.MouseEvent) => {
    if (event) {
      event.preventDefault()
      event.stopPropagation()
    }

    try {
      await adminUserRequest(user.id, "PATCH", {
        isBanned: false,
        accountStatus: "active",
        isActive: true,
      })

      // Log activity
      await ActivityLogger.profileUpdate(user.id, user.email, ["Account unbanned by admin"])

      // Update local state
      setUsers(
        users.map((u) =>
          u.id === user.id
            ? { ...u, isBanned: false, bannedReason: undefined, accountStatus: "active", isActive: true }
            : u,
        ),
      )

      toast.success("User unbanned successfully")
    } catch (error) {
      console.error("Error unbanning user:", error)
      toast.error("Failed to unban user")
    }
  }

  // Delete user completely
  const handleDeleteUser = async () => {
    if (!selectedUser) return

    try {
      await adminUserRequest(selectedUser.id, "DELETE")

      // Log activity before deletion
      await ActivityLogger.suspiciousActivity(selectedUser.id, selectedUser.email, "User account deleted by admin", {
        deletedBy: user?.id,
      })

      // Update local state
      setUsers(users.filter((u) => u.id !== selectedUser.id))

      toast.success("User deleted completely")
      setIsDeleteDialogOpen(false)
    } catch (error) {
      console.error("Error deleting user:", error)
      toast.error("Failed to delete user")
    }
  }

  const handleAdjustWallet = async (wallet: "balance" | "earning_wallet") => {
    if (!selectedUser) return
    const amount = Number(adjustAmount)
    if (!amount || Number.isNaN(amount)) {
      toast.error("Enter a valid adjustment amount.")
      return
    }

    setAdjusting(true)
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Admin authentication required")

      const response = await fetch("/api/admin/wallet-adjust", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userId: selectedUser.id,
          wallet,
          amount,
          reason: adjustReason || "Admin adjustment",
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data?.error || "Failed to adjust wallet")
      }

      toast.success("Wallet updated successfully.")
      setAdjustAmount("")
      setAdjustReason("")
      setIsViewDialogOpen(false)
      // Refresh the table so the new balances show immediately.
      await fetchUsers().catch(() => undefined)
    } catch (error: any) {
      console.error("Wallet adjustment failed:", error)
      toast.error(error?.message || "Wallet adjustment failed")
    } finally {
      setAdjusting(false)
    }
  }

  const saveEditUser = async () => {
    if (!selectedUser) return

    try {
      const result = await adminUserRequest(selectedUser.id, "PATCH", {
        firstName: editForm.firstName,
        lastName: editForm.lastName,
        email: editForm.email,
        role: editForm.role,
        phone: editForm.phone,
      })

      // Log activity
      await ActivityLogger.profileUpdate(selectedUser.id, selectedUser.email, ["Profile updated by admin"])

      const updatedUser = result?.user || {}
      setUsers(
        users.map((user) =>
          user.id === selectedUser.id
            ? {
                ...user,
                firstName: updatedUser.firstName ?? editForm.firstName,
                lastName: updatedUser.lastName ?? editForm.lastName,
                email: updatedUser.email ?? editForm.email,
                role: updatedUser.role ?? editForm.role,
                phone: updatedUser.phone ?? editForm.phone,
                displayName: updatedUser.displayName ?? `${editForm.firstName} ${editForm.lastName}`.trim(),
              }
            : user,
        ),
      )
      setIsEditDialogOpen(false)
      toast.success("User updated successfully")
    } catch (error: any) {
      console.error("Error updating user:", error)
      toast.error(error?.message || "Failed to update user")
    }
  }

  const formatDate = (timestamp: any) => {
    if (!timestamp) return "N/A"
    try {
      if (timestamp.seconds) {
        return new Date(timestamp.seconds * 1000).toLocaleDateString()
      }
      return new Date(timestamp).toLocaleDateString()
    } catch (error) {
      return "Invalid Date"
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
        <strong className="font-bold">Error!</strong>
        <span className="block sm:inline"> {error}</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">User Management</h1>
          <p className="text-muted-foreground">Manage all users, ban/unban, and track activities</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-green-600 dark:text-green-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
            </span>
            {onlineCount} online now
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleExportUsers} variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={handleBulkEmail} variant="outline" size="sm">
            <Mail className="mr-2 h-4 w-4" />
            Bulk Email
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{users.length}</div>
            <p className="text-sm text-muted-foreground">Total Users</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-green-600">
              {users.filter((u) => getUserStatus(u) === "active").length}
            </div>
            <p className="text-sm text-muted-foreground">Active Users</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-emerald-600">
              {users.filter((u) => ["pending_verification", "pending_activation"].includes(getUserStatus(u))).length}
            </div>
            <p className="text-sm text-muted-foreground">Pending Users</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold text-red-600">
              {users.filter((u) => getUserStatus(u) === "banned").length}
            </div>
            <p className="text-sm text-muted-foreground">Banned Users</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
            <Input
              placeholder="Search users..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        <div className="flex gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <Filter className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="pending_verification">Pending Verification</SelectItem>
              <SelectItem value="pending_activation">Pending Activation</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
              <SelectItem value="banned">Banned</SelectItem>
            </SelectContent>
          </Select>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[150px]">
              <Filter className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="user">User</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-950/70 shadow-xl">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-slate-100 dark:bg-slate-900">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">User</th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Role</th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Presence
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Balance
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Profit Wallet
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Join Date
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white/60 dark:bg-slate-950/60">
              {filteredUsers.map((user) => {
                const displayName = safeGetUserDisplayName(user)
                const userRole = safeGetRole(user)
                const userEmail = safeGetEmail(user)
                const userStatus = getUserStatus(user)

                return (
                  <tr key={user.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-900/70">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-800">
                            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                              {displayName.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{displayName}</div>
                          <div className="text-sm text-slate-500 dark:text-slate-400">{userEmail}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={userRole === "admin" ? "default" : "secondary"}>
                        {userRole.charAt(0).toUpperCase() + userRole.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={getStatusBadgeColor(userStatus)}>
                        {userStatus.replace("_", " ").charAt(0).toUpperCase() + userStatus.replace("_", " ").slice(1)}
                      </Badge>
                      {user.isBanned && user.bannedReason && (
                        <div className="mt-1 text-xs text-red-600 dark:text-red-400">Reason: {user.bannedReason}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {isUserOnline(user.lastSeenAt) ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/40 dark:text-green-300">
                          <span className="h-2 w-2 rounded-full bg-green-500" />
                          Online
                        </span>
                      ) : (
                        <div className="text-sm text-slate-500 dark:text-slate-400">
                          {user.lastSeenAt ? (
                            <span>Last seen {formatLastSeen(user.lastSeenAt)}</span>
                          ) : (
                            <span>—</span>
                          )}
                          {user.lastPage ? (
                            <span className="block max-w-[160px] truncate text-xs text-slate-400 dark:text-slate-500">
                              {user.lastPage}
                            </span>
                          ) : null}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900 dark:text-slate-100">
                      ${safeFormatCurrency(user.stats?.balance)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900 dark:text-slate-100">
                      ${safeFormatCurrency((user.stats as any)?.earning_wallet)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 dark:text-slate-400">{formatDate(user.createdAt)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            className="h-8 w-8 p-0"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                            }}
                          >
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuLabel>User Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={(e) => handleViewUser(user, e)} className="cursor-pointer">
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={(e) => handleEditUser(user, e)} className="cursor-pointer">
                            <Edit className="mr-2 h-4 w-4" />
                            Edit User
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {user.isBanned ? (
                            <DropdownMenuItem
                              onClick={(e) => handleUnbanUser(user, e)}
                              className="text-green-600 cursor-pointer"
                            >
                              <UserCheck className="mr-2 h-4 w-4" />
                              Unban User
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={(e) => handleBanUserDialog(user, e)}
                              className="text-orange-600 cursor-pointer"
                            >
                              <Ban className="mr-2 h-4 w-4" />
                              Ban User
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={(e) => handleDeleteUserDialog(user, e)}
                            className="text-red-600 cursor-pointer"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete User
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ban User Dialog */}
      <Dialog open={isBanDialogOpen} onOpenChange={setIsBanDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ban User</DialogTitle>
            <DialogDescription>Are you sure you want to ban this user? Please provide a reason.</DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-4">
              <div>
                <p>
                  <strong>User:</strong> {safeGetUserDisplayName(selectedUser)}
                </p>
                <p>
                  <strong>Email:</strong> {safeGetEmail(selectedUser)}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium">Ban Reason</label>
                <Input
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Enter reason for banning this user..."
                  className="mt-1"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsBanDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleBanUser}>
              Ban User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete User Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User Permanently</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the user account and remove all their data from
              Firebase.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {selectedUser && (
            <div className="py-4">
              <p>
                <strong>User:</strong> {safeGetUserDisplayName(selectedUser)}
              </p>
              <p>
                <strong>Email:</strong> {safeGetEmail(selectedUser)}
              </p>
              <p className="text-red-600 text-sm mt-2">
                ⚠️ This will delete all user data including stats, transactions, and activities.
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} className="bg-red-600 hover:bg-red-700">
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View User Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-4xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Basic Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Name:</span>
                    <span className="font-medium">{safeGetUserDisplayName(selectedUser)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Email:</span>
                    <span className="font-medium">{safeGetEmail(selectedUser)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Phone:</span>
                    <span className="font-medium">{selectedUser.phone || "N/A"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Role:</span>
                    <Badge variant={safeGetRole(selectedUser) === "admin" ? "default" : "secondary"}>
                      {safeGetRole(selectedUser).charAt(0).toUpperCase() + safeGetRole(selectedUser).slice(1)}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Status:</span>
                    <Badge variant={getStatusBadgeColor(getUserStatus(selectedUser))}>
                      {getUserStatus(selectedUser).replace("_", " ").charAt(0).toUpperCase() +
                        getUserStatus(selectedUser).replace("_", " ").slice(1)}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Join Date:</span>
                    <span className="font-medium">{formatDate(selectedUser.createdAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Last Login:</span>
                    <span className="font-medium">{formatDate(selectedUser.lastLogin)}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Financial Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Balance:</span>
                    <span className="font-medium">${safeFormatCurrency(selectedUser.stats?.balance)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Profit Wallet:</span>
                    <span className="font-medium">${safeFormatCurrency((selectedUser.stats as any)?.earning_wallet)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Locked Wallet:</span>
                    <span className="font-medium">${safeFormatCurrency((selectedUser.stats as any)?.locked_wallet)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Total Earned:</span>
                    <span className="font-medium">${safeFormatCurrency(selectedUser.stats?.totalEarned)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Referrals:</span>
                    <span className="font-medium">{safeFormatNumber(selectedUser.stats?.referralCount)}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Adjust Wallet</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <label className="text-sm font-medium">Amount (+/-)</label>
                    <Input
                      value={adjustAmount}
                      onChange={(event) => setAdjustAmount(event.target.value)}
                      placeholder="e.g. 25 or -10"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Reason</label>
                    <Input
                      value={adjustReason}
                      onChange={(event) => setAdjustReason(event.target.value)}
                      placeholder="Reason for adjustment"
                      className="mt-1"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      onClick={() => handleAdjustWallet("balance")}
                      disabled={adjusting}
                    >
                      Adjust Main Wallet
                    </Button>
                    <Button onClick={() => handleAdjustWallet("earning_wallet")} disabled={adjusting}>
                      Adjust Profit Wallet
                    </Button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-500">
                    Use negative values to reduce balance. Adjustments are logged in transactions.
                  </p>
                </CardContent>
              </Card>

              {selectedUser.isBanned && (
                <Card className="md:col-span-2 border-red-200">
                  <CardHeader>
                    <CardTitle className="text-red-600">Ban Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Banned At:</span>
                      <span className="font-medium">{formatDate(selectedUser.bannedAt)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Reason:</span>
                      <span className="font-medium text-red-600">{selectedUser.bannedReason}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Banned By:</span>
                      <span className="font-medium">{selectedUser.bannedBy || "Admin"}</span>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
          <DialogFooter>
            {selectedUser ? (
              <Button variant="outline" onClick={() => router.push(`/admin/users/${selectedUser.id}`)}>
                Open full profile
              </Button>
            ) : null}
            <Button onClick={() => setIsViewDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Make changes to the user account.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="edit-firstName" className="text-right">
                First Name
              </label>
              <Input
                id="edit-firstName"
                value={editForm.firstName}
                onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="edit-lastName" className="text-right">
                Last Name
              </label>
              <Input
                id="edit-lastName"
                value={editForm.lastName}
                onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="edit-email" className="text-right">
                Email
              </label>
              <Input
                id="edit-email"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="edit-phone" className="text-right">
                Phone
              </label>
              <Input
                id="edit-phone"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <label htmlFor="edit-role" className="text-right">
                Role
              </label>
              <Select value={editForm.role} onValueChange={(value) => setEditForm({ ...editForm, role: value })}>
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveEditUser}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
