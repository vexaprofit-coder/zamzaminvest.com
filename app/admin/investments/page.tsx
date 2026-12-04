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
import { PageShell } from "@/components/ui/page-shell"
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

const statCardStyles = [
  "border-emerald-500/20 bg-emerald-500/5",
  "border-sky-500/20 bg-sky-500/5",
  "border-emerald-500/20 bg-emerald-500/5",
  "border-fuchsia-500/20 bg-fuchsia-500/5",
]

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
    <PageShell
      eyebrow="Portfolio Monitor"
      title="Investment management"
      description="Track pooled-plan positions, day X/60 progress, and daily profit credits across user accounts. One plan only: 100–1,000,000 USDT, fixed 60 days, 60–120% expected / target total return by tier."
      actions={
        <Button variant="outline" size="sm" onClick={loadUsers} disabled={refreshingUsers}>
          <RefreshCw className={`mr-2 h-4 w-4 ${refreshingUsers ? "animate-spin" : ""}`} />
          Refresh users
        </Button>
      }
    >
      <Card className="border-emerald-500/40 bg-emerald-500/5">
        <CardContent className="pt-4 text-sm text-emerald-800">{ZAMZAM_RISK_WARNING.en}</CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {[
          { label: "Active plans", value: stats.active, icon: TrendingUp },
          { label: "Matured (60 days)", value: stats.completed, icon: Wallet },
          { label: "Principal returned", value: stats.released, icon: Wallet },
          { label: "Total invested (pooled)", value: formatCurrency(stats.totalValue), icon: Wallet },
          { label: "Daily profit live (expected)", value: formatCurrency(stats.activeDailyProfit), icon: TrendingUp },
        ].map((item, index) => {
          const Icon = item.icon
          return (
            <Card key={item.label} className={statCardStyles[index] || statCardStyles[0]}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold text-slate-900 dark:text-slate-50">{item.value}</CardContent>
            </Card>
          )
        })}
      </div>

      <Card className="border-border/70 bg-card/80">
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>Find positions by user, product, or lifecycle state.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search by user, email, product, or investment ID"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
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
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/80">
        <CardHeader>
          <CardTitle>All investments</CardTitle>
          <CardDescription>Live Firestore feed with richer user context for admin review.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading investments...</p>
          ) : filteredInvestments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No investments matched the current filters.</p>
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
                        <div className="font-medium">{lookup?.email || lookup?.displayName || investment.userId || "-"}</div>
                        <div className="text-xs text-muted-foreground">{lookup?.displayName || investment.userId}</div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">Zamzam Invest — Pooled Plan</div>
                        <div className="text-xs text-muted-foreground">{investment.productId || investment.id}</div>
                      </TableCell>
                      <TableCell>{formatCurrency(toNumber(investment.amount))}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {tierLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatCurrency(expectedDaily)}</TableCell>
                      <TableCell>
                        <div className="font-medium">Day {day}/{ZAMZAM_DURATION_DAYS}</div>
                        <div className="text-xs text-muted-foreground">Capital locked 60 days</div>
                      </TableCell>
                      <TableCell>{formatDate(investment.lockUntil)}</TableCell>
                      <TableCell>{formatDate(investment.principalReturnAt)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {displayStatus(currentStatus)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/80">
        <CardHeader>
          <CardTitle>Daily credit log</CardTitle>
          <CardDescription>
            Recent daily-profit credits recorded in transactions (latest 50). Expected daily credit = amount × tier rate / 60 (60–120% over 60 days by tier).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dailyCredits.length === 0 ? (
            <p className="text-sm text-muted-foreground">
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
                      <TableCell className="font-mono text-xs">{credit.investmentId || "-"}</TableCell>
                      <TableCell>{formatCurrency(toNumber(credit.amount))}</TableCell>
                      <TableCell>{formatDate(credit.createdAt || credit.date)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
