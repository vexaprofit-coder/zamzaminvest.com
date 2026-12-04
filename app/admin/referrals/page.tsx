"use client"

import { useEffect, useMemo, useState } from "react"
import { collection, onSnapshot, orderBy, query } from "firebase/firestore"
import { MousePointerClick, Search, Share2, Sparkles, Users, Wallet } from "lucide-react"
import { useRouter } from "next/navigation"

import { useAuth } from "@/contexts/auth-context"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { getUserDirectory, type UserDirectoryEntry } from "@/lib/firestore-service"
import { formatCurrency, formatDateTime, toNumber } from "@/lib/formatting"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PageShell } from "@/components/ui/page-shell"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface ReferralDoc {
  id: string
  referrerId?: string
  referredUserId?: string
  referredUserEmail?: string
  referredUserName?: string
  referralCode?: string
  status?: "pending" | "active" | "inactive"
  level?: number
  packageType?: string
  packageId?: string
  bonusPaid?: boolean
  bonusAmount?: number
  joinDate?: any
  createdAt?: any
}

export default function AdminReferralsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [referrals, setReferrals] = useState<ReferralDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [userDirectory, setUserDirectory] = useState<Record<string, UserDirectoryEntry>>({})
  const [clickTotal, setClickTotal] = useState(0)
  const [clicksByDay, setClicksByDay] = useState<{ date: string; count: number }[]>([])
  const [clicksByReferrer, setClicksByReferrer] = useState<Record<string, number>>({})
  const [recentClicks, setRecentClicks] = useState<{ id: string; code: string; referrerEmail: string; createdAt: string | null }[]>([])
  const [clicksLoading, setClicksLoading] = useState(true)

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

    // Referral-link clicks (last 7 days) from /api/admin/referral-clicks.
    // Supplementary stats only — a failure here never blocks the page.
    const loadClicks = async () => {
      try {
        const auth = getFirebaseAuth()
        const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
        if (!token) return
        const res = await fetch("/api/admin/referral-clicks?days=7", {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await res.json().catch(() => null)
        if (!res.ok || !data) return
        setClickTotal(Number(data.total || 0))
        setClicksByDay(Array.isArray(data.byDay) ? data.byDay : [])
        const byReferrer: Record<string, number> = {}
        for (const row of Array.isArray(data.byReferrer) ? data.byReferrer : []) {
          if (row?.referrerId) byReferrer[String(row.referrerId)] = Number(row.count || 0)
        }
        setClicksByReferrer(byReferrer)
        setRecentClicks(Array.isArray(data.recent) ? data.recent.slice(0, 5) : [])
      } catch {
        // Ignore — click stats are supplementary.
      } finally {
        setClicksLoading(false)
      }
    }
    void loadClicks()

    const firestore = getFirebaseFirestore()
    if (!firestore) {
      setLoading(false)
      return
    }

    const referralsQuery = query(collection(firestore, "referrals"), orderBy("createdAt", "desc"))
    const unsubscribe = onSnapshot(referralsQuery, (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      })) as ReferralDoc[]

      setReferrals(items)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [router, user])

  const summary = useMemo(() => {
    const totalBonusPaid = referrals.filter((ref) => ref.bonusPaid).reduce((sum, ref) => sum + toNumber(ref.bonusAmount), 0)
    const total = referrals.length
    const active = referrals.filter((ref) => ref.status === "active").length
    const pending = referrals.filter((ref) => ref.status === "pending").length
    const paid = referrals.filter((ref) => ref.bonusPaid).length
    return { total, active, pending, paid, totalBonusPaid }
  }, [referrals])

  const filteredReferrals = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()

    return referrals.filter((ref) => {
      if (statusFilter !== "all" && String(ref.status || "unknown") !== statusFilter) {
        return false
      }

      if (!term) return true

      return [
        ref.referredUserEmail,
        ref.referredUserName,
        ref.referredUserId,
        ref.referrerId,
        ref.referralCode,
        ref.packageType,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    })
  }, [referrals, searchTerm, statusFilter])

  const getStatusBadge = (status?: string) => {
    if (status === "active") return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Active</Badge>
    if (status === "pending") return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Pending</Badge>
    if (status === "inactive") return <Badge variant="outline">Inactive</Badge>
    return <Badge variant="outline">Unknown</Badge>
  }

  return (
    <PageShell
      eyebrow="Growth Monitor"
      title="Referral activity"
      description="Watch direct signups, package conversion, and bonus payouts in real time. Referral rates LOCKED 2026-12-01: % of the referred user's PROFIT, credited daily — Level 1 = 5%, Level 2 = 2%, Level 3 = 1%. The old first-deposit bonus and monthly salaries stay disabled."
      actions={
        <>
          <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
            {summary.active} active
          </Badge>
          <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
            {summary.pending} pending
          </Badge>
        </>
      }
    >
      <Card className="border-emerald-500/40 bg-emerald-500/5">
        <CardContent className="pt-4 text-sm text-emerald-800">
          Referral bonus is live on the locked profit-based rates: Level 1 = 5%, Level 2 = 2%, Level 3 = 1% of the
          referred user&apos;s daily profit, credited daily by the cron. Bonus amounts below are real credited
          payouts. The old first-deposit bonus and monthly salaries stay disabled.
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total referrals", value: summary.total, icon: Users },
          { label: "Active links", value: summary.active, icon: Share2 },
          { label: "Bonus paid", value: summary.paid, icon: Sparkles },
          { label: "Payout value", value: formatCurrency(summary.totalBonusPaid), icon: Wallet },
        ].map((item) => {
          const Icon = item.icon
          return (
            <Card key={item.label} className="border-border/70 bg-card/80">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Icon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  {item.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-2xl font-semibold">{item.value}</CardContent>
            </Card>
          )
        })}
      </div>

      <Card className="border-border/70 bg-card/80">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MousePointerClick className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Link clicks (last 7 days)
          </CardTitle>
          <CardDescription>
            Every visit to a referral link (/register?ref=...) — recorded server-side, Asia/Riyadh days. Clicks are
            not signups: compare with the referral records below.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {clicksLoading ? (
            <p className="text-sm text-muted-foreground">Loading clicks...</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-[160px_1fr_1fr]">
              <div>
                <div className="text-3xl font-semibold">{clickTotal}</div>
                <div className="text-xs text-muted-foreground">total clicks</div>
              </div>
              <div>
                <div className="mb-1 text-sm font-medium">Clicks per day</div>
                {clicksByDay.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No clicks in the last 7 days.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Clicks</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {clicksByDay.map((day) => (
                        <TableRow key={day.date}>
                          <TableCell>{day.date}</TableCell>
                          <TableCell className="text-right font-medium">{day.count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
              <div>
                <div className="mb-1 text-sm font-medium">Recent clicks</div>
                {recentClicks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No clicks yet.</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {recentClicks.map((click) => (
                      <li key={click.id} className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{click.referrerEmail || click.code || "-"}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {click.createdAt ? formatDateTime(click.createdAt) : "-"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/80">
        <CardHeader>
          <CardTitle>Search and filter</CardTitle>
          <CardDescription>Find records by referred user, code, or package type.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search referrals"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/80">
        <CardHeader>
          <CardTitle>Referral records</CardTitle>
          <CardDescription>Live updates from Firestore with payout visibility.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading referrals...</p>
          ) : filteredReferrals.length === 0 ? (
            <p className="text-sm text-muted-foreground">No referrals matched the current filters.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Referred user</TableHead>
                  <TableHead>Referrer</TableHead>
                  <TableHead>Clicks (7d)</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Package</TableHead>
                  <TableHead>Bonus</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReferrals.map((ref) => {
                  const referredUser = ref.referredUserId ? userDirectory[ref.referredUserId] : undefined
                  const referrer = ref.referrerId ? userDirectory[ref.referrerId] : undefined

                  return (
                    <TableRow key={ref.id}>
                    <TableCell>
                      <div className="font-medium">
                        {ref.referredUserEmail || referredUser?.email || ref.referredUserName || ref.referredUserId || "-"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {ref.referredUserName || referredUser?.displayName || ref.referredUserId || "-"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{referrer?.email || ref.referrerId || "-"}</div>
                      <div className="text-xs text-muted-foreground">
                        {referrer?.displayName || `Code: ${ref.referralCode || "-"}`}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{ref.referrerId ? clicksByReferrer[ref.referrerId] || 0 : 0}</span>
                    </TableCell>
                    <TableCell>{getStatusBadge(ref.status)}</TableCell>
                    <TableCell>
                      <div className="font-medium">{ref.packageType || "-"}</div>
                      <div className="text-xs text-muted-foreground">{ref.packageId || "No package linked"}</div>
                    </TableCell>
                    <TableCell>
                      {ref.bonusPaid ? (
                        <div>
                          <div className="font-medium text-emerald-600 dark:text-emerald-400">{formatCurrency(toNumber(ref.bonusAmount))}</div>
                          <div className="text-xs text-muted-foreground">Paid</div>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Not paid</span>
                      )}
                    </TableCell>
                    <TableCell>{formatDateTime(ref.createdAt || ref.joinDate)}</TableCell>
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
