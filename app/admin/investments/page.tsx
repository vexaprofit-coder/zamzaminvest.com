"use client"

import { useEffect, useMemo, useState } from "react"
import { collection, getDocs, limit, onSnapshot, orderBy, query } from "firebase/firestore"
import { RefreshCw, Search, TrendingUp, Wallet } from "lucide-react"
import { useRouter } from "next/navigation"

import { useAuth } from "@/contexts/auth-context"
import { getFirebaseFirestore } from "@/lib/firebase"
import { getUserDirectory, type UserDirectoryEntry } from "@/lib/firestore-service"
import { formatCurrency, formatDate, toNumber } from "@/lib/formatting"
import { calculateZamzamProfit, ZAMZAM_DURATION_DAYS } from "@/lib/zamzam-investment-data"
import { ZAMZAM_RISK_WARNING } from "@/lib/zamzam-config"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { AdminFilterChip, AdminPageHeader, AdminStatCard, AdminStatusPill } from "@/components/admin/admin-ui"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface InvestmentDoc {
  id: string
  userId?: string
  productName?: string
  productId?: string
  amount?: number
  dailyProfit?: number
  tierId?: string
  tierName?: string
  durationDays?: number
  lockUntil?: any
  principalReturnAt?: any
  status?: string
  createdAt?: any
}

interface DailyCredit {
  id: string
  userId?: string
  investmentId?: string
  amount?: number
  createdAt?: any
  date?: any
}

/** Days elapsed since investment start, capped at 60. */
const daysElapsed = (createdAt: any): number => {
  try {
    const start = createdAt?.toDate?.() || (createdAt?.seconds ? new Date(createdAt.seconds * 1000) : new Date(createdAt))
    if (Number.isNaN(start.getTime())) return 0
    return Math.max(0, Math.min(ZAMZAM_DURATION_DAYS, Math.floor((Date.now() - start.getTime()) / 86400000)))
  } catch {
    return 0
  }
}

/** Admin-facing status label: completed = matured (60 days done). */
const displayStatus = (status: string) =>
  status === "completed" ? "matured" : status === "released" ? "principal returned" : status

export default function AdminInvestmentsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [investments, setInvestments] = useState<InvestmentDoc[]>([])
  const [users, setUsers] = useState<Record<string, UserDirectoryEntry>>({})
  const [dailyCredits, setDailyCredits] = useState<DailyCredit[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [refreshingUsers, setRefreshingUsers] = useState(false)

  const loadUsers = async () => {
    try {
      setRefreshingUsers(true)
      setUsers(await getUserDirectory())
    } finally {
      setRefreshingUsers(false)
    }
  }

  useEffect(() => {
    if (!user) {
      router.push("/admin-login")
      return
    }

    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }

    const firestore = getFirebaseFirestore()
    if (!firestore) {
      setLoading(false)
      return
    }

    loadUsers()

    const investmentsQuery = query(collection(firestore, "investments"), orderBy("createdAt", "desc"))
    const unsubscribe = onSnapshot(investmentsQuery, (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })) as InvestmentDoc[]
      setInvestments(items)
      setLoading(false)
    })

    // Daily credit log: transactions recorded by the daily-earnings job.
    getDocs(query(collection(firestore, "transactions"), orderBy("createdAt", "desc"), limit(100)))
      .then((snap) => {
        const credits = snap.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as DailyCredit & { type?: string })
          .filter((tx) => ["daily_profit", "daily_credit", "profit_credit"].includes(String(tx.type || "")))
          .slice(0, 50)
        setDailyCredits(credits)
      })
      .catch(() => undefined)

    return () => unsubscribe()
  }, [router, user])

  const filteredInvestments = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return investments.filter((investment) => {
      const currentStatus = String(investment.status || "unknown").toLowerCase()
      if (statusFilter !== "all" && currentStatus !== statusFilter) {
        return false
      }

      if (!term) return true

      const lookup = users[investment.userId || ""]
      return [
        investment.id,
        investment.userId,
        investment.productName,
        investment.productId,
        lookup?.displayName,
        lookup?.email,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    })
  }, [investments, searchTerm, statusFilter, users])

  const stats = useMemo(() => {
    const active = investments.filter((item) => item.status === "active")
    const matured = investments.filter((item) => item.status === "completed")
    const released = investments.filter((item) => item.status === "released")

    return {
      active: active.length,
      completed: matured.length,
      released: released.length,
      totalValue: investments.reduce((sum, item) => sum + toNumber(item.amount), 0),
      // Expected daily profit: each investment's stored daily credit
      // (tier-locked at creation), falling back to the tier of its amount.
      activeDailyProfit: active.reduce(
        (sum, item) =>
          sum +
          (toNumber(item.dailyProfit) > 0
            ? toNumber(item.dailyProfit)
            : calculateZamzamProfit(toNumber(item.amount)).dailyProfit),
        0,
      ),
    }
  }, [investments])

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        eyebrow="Portfolio Monitor"
        title="Investment management"
        description="Track pooled-plan positions, day X/60 progress, and daily profit credits across user accounts. One plan only: 100–1,000,000 USDT, fixed 60 days, 60–120% expected / target total return by tier."
        accent="violet"
        actions={
          <Button
            variant="outline"
            onClick={loadUsers}
            disabled={refreshingUsers}
            className="min-h-11 rounded-xl border-2 border-violet-300/80 bg-white/70 font-semibold text-violet-700 hover:bg-violet-500/10 hover:text-violet-800 dark:border-violet-500/40 dark:bg-slate-900/60 dark:text-violet-300"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshingUsers ? "animate-spin" : ""}`} />
            Refresh users
          </Button>
        }
      />
      <Card className="rounded-3xl border-2 border-amber-300/80 bg-amber-500/10 shadow-none backdrop-blur dark:border-amber-500/40">
        <CardContent className="pt-4 text-sm font-medium text-amber-900 dark:text-amber-100">{ZAMZAM_RISK_WARNING.en}</CardContent>
      </Card>
      <div className="adm-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {(
          [
            { label: "Active plans", value: stats.active, icon: TrendingUp, accent: "emerald" },
            { label: "Matured (60 days)", value: stats.completed, icon: Wallet, accent: "cyan" },
            { label: "Principal returned", value: stats.released, icon: Wallet, accent: "violet" },
            { label: "Total invested (pooled)", value: formatCurrency(stats.totalValue), icon: Wallet, accent: "indigo" },
            { label: "Daily profit live (expected)", value: formatCurrency(stats.activeDailyProfit), icon: TrendingUp, accent: "fuchsia" },
          ] as const
        ).map((item) => (
          <AdminStatCard key={item.label} label={item.label} value={item.value} icon={item.icon} accent={item.accent} />
        ))}
      </div>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader>
          <CardTitle className="text-lg font-bold text-slate-900 dark:text-white">Filters</CardTitle>
          <CardDescription>Find positions by user, product, or lifecycle state.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-violet-500" />
            <Input
              className="min-h-11 rounded-xl pl-11"
              placeholder="Search by user, email, product, or investment ID"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="min-h-11 rounded-xl border-2">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="completed">Matured</SelectItem>
              <SelectItem value="released">Principal returned</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            {(
              [
                { value: "all", label: "All statuses", accent: "violet" },
                { value: "active", label: "Active", accent: "emerald" },
                { value: "completed", label: "Matured", accent: "cyan" },
                { value: "released", label: "Principal returned", accent: "violet" },
                { value: "cancelled", label: "Cancelled", accent: "rose" },
              ] as const
            ).map((chip) => (
              <AdminFilterChip
                key={chip.value}
                active={statusFilter === chip.value}
                onClick={() => setStatusFilter(chip.value)}
                accent={chip.accent}
              >
                {chip.label}
              </AdminFilterChip>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader>
          <CardTitle className="text-lg font-bold text-slate-900 dark:text-white">All investments</CardTitle>
          <CardDescription>Live Firestore feed with richer user context for admin review.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="rounded-2xl border-2 border-dashed border-violet-300/70 bg-violet-500/5 p-6 text-center text-sm font-medium text-slate-500 dark:border-violet-500/30 dark:text-slate-400">Loading investments...</p>
          ) : filteredInvestments.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-500/5 p-6 text-center text-sm font-medium text-slate-500 dark:border-slate-700 dark:text-slate-400">No investments matched the current filters.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Daily Profit (expected)</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Lock Until</TableHead>
                  <TableHead>Principal Return</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvestments.map((investment) => {
                  const lookup = users[investment.userId || ""]
                  const currentStatus = String(investment.status || "unknown")
                  const day = daysElapsed(investment.createdAt)
                  const expectedDaily =
                    toNumber(investment.dailyProfit) > 0
                      ? toNumber(investment.dailyProfit)
                      : calculateZamzamProfit(toNumber(investment.amount)).dailyProfit
                  const tierLabel =
                    investment.tierName ||
                    calculateZamzamProfit(toNumber(investment.amount)).tier.name

                  return (
                    <TableRow key={investment.id}>
                      <TableCell>
                        <div className="font-semibold text-slate-900 dark:text-white">{lookup?.email || lookup?.displayName || investment.userId || "-"}</div>
                        <div className="text-xs text-muted-foreground">{lookup?.displayName || investment.userId}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-violet-700 dark:text-violet-300">Zamzam Invest — Pooled Plan</div>
                        <div className="text-xs text-muted-foreground">{investment.productId || investment.id}</div>
                      </TableCell>
                      <TableCell className="font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(toNumber(investment.amount))}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="rounded-full border-violet-300/80 bg-violet-500/10 px-2.5 py-1 font-bold capitalize text-violet-700 dark:border-violet-500/40 dark:text-violet-300"
                        >
                          {tierLabel}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold tabular-nums text-fuchsia-700 dark:text-fuchsia-300">{formatCurrency(expectedDaily)}</TableCell>
                      <TableCell>
                        <div className="font-semibold tabular-nums">
                          Day {day}/{ZAMZAM_DURATION_DAYS}
                        </div>
                        <div className="mt-1.5 h-2 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
                            style={{ width: `${Math.round((day / ZAMZAM_DURATION_DAYS) * 100)}%` }}
                          />
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">Capital locked 60 days</div>
                      </TableCell>
                      <TableCell>{formatDate(investment.lockUntil)}</TableCell>
                      <TableCell>{formatDate(investment.principalReturnAt)}</TableCell>
                      <TableCell>
<AdminStatusPill status={currentStatus} label={displayStatus(currentStatus)} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader>
          <CardTitle className="text-lg font-bold text-slate-900 dark:text-white">Daily credit log</CardTitle>
          <CardDescription>
            Recent daily-profit credits recorded in transactions (latest 50). Expected daily credit = amount × tier rate / 60 (60–120% over 60 days by tier).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dailyCredits.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-500/5 p-6 text-center text-sm font-medium text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No daily-profit credit transactions recorded yet. The daily-earnings job writes one credit per active investment per day.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Investment</TableHead>
                  <TableHead>Credit</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dailyCredits.map((credit) => {
                  const lookup = users[credit.userId || ""]
                  return (
                    <TableRow key={credit.id}>
                      <TableCell>{lookup?.email || lookup?.displayName || credit.userId || "-"}</TableCell>
                      <TableCell className="font-mono text-xs text-slate-500 dark:text-slate-400">{credit.investmentId || "-"}</TableCell>
                      <TableCell className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{formatCurrency(toNumber(credit.amount))}</TableCell>
                      <TableCell>{formatDate(credit.createdAt || credit.date)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
