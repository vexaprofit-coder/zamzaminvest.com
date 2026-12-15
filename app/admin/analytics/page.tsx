"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  MessageCircle,
  RefreshCw,
  Share2,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { useAuth } from "@/contexts/auth-context"
import { getFirebaseAuth } from "@/lib/firebase"
import { formatCurrency, formatDateTime } from "@/lib/formatting"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AdminFilterChip, AdminPageHeader, AdminStatCard, type AdminAccent } from "@/components/admin/admin-ui"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type RangeKey = "today" | "yesterday" | "7d"

interface DayStats {
  date: string
  newUsers: number
  newUserEmails: string[]
  deposits: number
  depositTotal: number
  withdrawals: number
  withdrawalTotal: number
  investments: number
  investmentTotal: number
  newChats: number
  chatMessages: number
  referrals: number
  referralClicks: number
  activeUsers: number
}

interface AnalyticsResponse {
  range: RangeKey
  days: DayStats[]
  totals: DayStats
  onlineNow: number
}

type FeedType = "all" | "signup" | "deposit" | "withdrawal" | "investment" | "chat" | "referral"

interface FeedItem {
  id: string
  type: Exclude<FeedType, "all">
  title: string
  detail: string
  userEmail?: string
  userId?: string
  createdAt: string
}

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 days" },
]

const FEED_TYPES: { key: FeedType; label: string }[] = [
  { key: "all", label: "All activity" },
  { key: "signup", label: "Signups" },
  { key: "deposit", label: "Deposits" },
  { key: "withdrawal", label: "Withdrawals" },
  { key: "investment", label: "Investments" },
  { key: "chat", label: "Chats" },
  { key: "referral", label: "Referrals" },
]

const feedIcon = (type: FeedItem["type"]) => {
  switch (type) {
    case "signup":
      return UserPlus
    case "deposit":
      return ArrowDownToLine
    case "withdrawal":
      return ArrowUpFromLine
    case "investment":
      return TrendingUp
    case "chat":
      return MessageCircle
    case "referral":
      return Share2
    default:
      return Activity
  }
}

const emptyTotals: DayStats = {
  date: "",
  newUsers: 0,
  newUserEmails: [],
  deposits: 0,
  depositTotal: 0,
  withdrawals: 0,
  withdrawalTotal: 0,
  investments: 0,
  investmentTotal: 0,
  newChats: 0,
  chatMessages: 0,
  referrals: 0,
  referralClicks: 0,
  activeUsers: 0,
}

export default function AdminAnalyticsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [range, setRange] = useState<RangeKey>("7d")
  const [data, setData] = useState<AnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [feedType, setFeedType] = useState<FeedType>("all")
  const [feed, setFeed] = useState<FeedItem[]>([])
  const [feedLoading, setFeedLoading] = useState(true)
  const [feedError, setFeedError] = useState("")

  const getToken = useCallback(async () => {
    const auth = getFirebaseAuth()
    return auth?.currentUser ? await auth.currentUser.getIdToken() : null
  }, [])

  const loadAnalytics = useCallback(
    async (nextRange: RangeKey) => {
      setLoading(true)
      setError("")
      try {
        const token = await getToken()
        if (!token) throw new Error("Missing auth token")
        const res = await fetch(`/api/admin/analytics?range=${nextRange}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) throw new Error("Failed to load analytics")
        setData((await res.json()) as AnalyticsResponse)
      } catch (err: any) {
        setError(err?.message || "Failed to load analytics")
        setData(null)
      } finally {
        setLoading(false)
      }
    },
    [getToken],
  )

  const loadFeed = useCallback(
    async (nextType: FeedType) => {
      setFeedLoading(true)
      setFeedError("")
      try {
        const token = await getToken()
        if (!token) throw new Error("Missing auth token")
        const res = await fetch(`/api/admin/activity-feed?type=${nextType}&limit=50`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok) throw new Error("Failed to load activity feed")
        setFeed((await res.json()) as FeedItem[])
      } catch (err: any) {
        setFeedError(err?.message || "Failed to load activity feed")
        setFeed([])
      } finally {
        setFeedLoading(false)
      }
    },
    [getToken],
  )

  useEffect(() => {
    if (!user) {
      router.push("/admin-login")
      return
    }
    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }
    loadAnalytics(range)
  }, [loadAnalytics, range, router, user])

  useEffect(() => {
    if (!user || user.role !== "admin") return
    loadFeed(feedType)
  }, [feedType, loadFeed, user])

  const totals = data?.totals ?? emptyTotals
  const chartData = useMemo(
    () =>
      (data?.days ?? []).map((day) => ({
        ...day,
        label: day.date.slice(5),
      })),
    [data],
  )

  const summaryCards: { label: string; value: string; icon: typeof UserPlus; sub: string; accent: AdminAccent }[] = [
    { label: "New users", value: String(totals.newUsers), icon: UserPlus, sub: `${totals.referrals} referrals · ${totals.referralClicks} referral clicks`, accent: "cyan" },
    { label: "Deposits", value: formatCurrency(totals.depositTotal), icon: ArrowDownToLine, sub: `${totals.deposits} deposits`, accent: "emerald" },
    { label: "Withdrawals", value: formatCurrency(totals.withdrawalTotal), icon: ArrowUpFromLine, sub: `${totals.withdrawals} withdrawals`, accent: "rose" },
    { label: "Investments", value: formatCurrency(totals.investmentTotal), icon: TrendingUp, sub: `${totals.investments} investments`, accent: "violet" },
    { label: "Chats", value: String(totals.newChats), icon: MessageCircle, sub: `${totals.chatMessages} messages`, accent: "sky" },
    { label: "Active users", value: String(totals.activeUsers), icon: Users, sub: `${data?.onlineNow ?? 0} online now`, accent: "fuchsia" },
  ]

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        eyebrow="Analytics"
        title="Daily analytics"
        description="New users, money in and out, chats, referrals and activity — day by day, in Asia/Riyadh time (UTC+3). All figures are live Firestore data."
        accent="cyan"
        actions={(
          <Button variant="outline" onClick={() => { loadAnalytics(range); loadFeed(feedType) }} disabled={loading || feedLoading} className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:text-indigo-300">
            <RefreshCw className={`mr-2 h-4 w-4 ${loading || feedLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        )}
      />
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((item) => (
          <AdminFilterChip key={item.key} active={range === item.key} onClick={() => setRange(item.key)} accent="cyan">
            {item.label}
          </AdminFilterChip>
        ))}
        <Badge variant="outline" className="min-h-11 rounded-full border-2 border-cyan-300/70 bg-cyan-500/10 px-4 text-sm font-bold text-cyan-700 dark:border-cyan-500/40 dark:text-cyan-300">
          <BarChart3 className="mr-1 h-3 w-3" />
          {data ? `${data.totals.date}` : range}
        </Badge>
      </div>

      {error ? (
        <Card className="rounded-3xl border-2 border-rose-300/70 bg-rose-500/5 shadow-none dark:border-rose-500/40">
          <CardContent className="pt-4 text-sm font-medium text-rose-600 dark:text-rose-400">{error}</CardContent>
        </Card>
      ) : null}

      <div className="adm-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {summaryCards.map((card) => (
          <AdminStatCard
            key={card.label}
            label={card.label}
            value={loading ? "…" : card.value}
            icon={card.icon}
            accent={card.accent}
            hint={card.sub}
          />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Daily activity</CardTitle>
            <CardDescription>New users, deposits and investments per day.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">Loading chart…</div>
            ) : chartData.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">No data in this range.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#cbd5e1" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="newUsers" name="New users" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="deposits" name="Deposits" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="investments" name="Investments" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Money movement (USDT)</CardTitle>
            <CardDescription>Daily deposit, withdrawal and investment totals.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">Loading chart…</div>
            ) : chartData.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">No data in this range.</div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#cbd5e1" strokeOpacity={0.35} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <Tooltip formatter={(value) => formatCurrency(Number(value))} contentStyle={{ borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="depositTotal" name="Deposits" stroke="#10b981" strokeWidth={2.5} dot={false} />
                    <Line type="monotone" dataKey="withdrawalTotal" name="Withdrawals" stroke="#f43f5e" strokeWidth={2.5} dot={false} />
                    <Line type="monotone" dataKey="investmentTotal" name="Investments" stroke="#f59e0b" strokeWidth={2.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader>
          <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Per-day breakdown</CardTitle>
          <CardDescription>Every day in the selected range, with new-user emails for the latest signups.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading…</div>
          ) : (data?.days ?? []).length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">No data in this range.</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">New users</TableHead>
                    <TableHead>Latest signups</TableHead>
                    <TableHead className="text-right">Deposits</TableHead>
                    <TableHead className="text-right">Withdrawals</TableHead>
                    <TableHead className="text-right">Investments</TableHead>
                    <TableHead className="text-right">Chats</TableHead>
                    <TableHead className="text-right">Messages</TableHead>
                    <TableHead className="text-right">Referrals</TableHead>
                    <TableHead className="text-right">Ref. clicks</TableHead>
                    <TableHead className="text-right">Active users</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.days.map((day) => (
                    <TableRow key={day.date}>
                      <TableCell className="font-medium">{day.date}</TableCell>
                      <TableCell className="text-right">{day.newUsers}</TableCell>
                      <TableCell className="max-w-56 truncate text-xs text-slate-500 dark:text-slate-400">
                        {day.newUserEmails.length > 0 ? day.newUserEmails.join(", ") : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {day.deposits} · {formatCurrency(day.depositTotal)}
                      </TableCell>
                      <TableCell className="text-right">
                        {day.withdrawals} · {formatCurrency(day.withdrawalTotal)}
                      </TableCell>
                      <TableCell className="text-right">
                        {day.investments} · {formatCurrency(day.investmentTotal)}
                      </TableCell>
                      <TableCell className="text-right">{day.newChats}</TableCell>
                      <TableCell className="text-right">{day.chatMessages}</TableCell>
                      <TableCell className="text-right">{day.referrals}</TableCell>
                      <TableCell className="text-right">{day.referralClicks}</TableCell>
                      <TableCell className="text-right">{day.activeUsers}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-cyan-500/10 font-semibold hover:bg-cyan-500/15">
                    <TableCell className="font-semibold">Total</TableCell>
                    <TableCell className="text-right font-semibold">{totals.newUsers}</TableCell>
                    <TableCell />
                    <TableCell className="text-right font-semibold">
                      {totals.deposits} · {formatCurrency(totals.depositTotal)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {totals.withdrawals} · {formatCurrency(totals.withdrawalTotal)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {totals.investments} · {formatCurrency(totals.investmentTotal)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">{totals.newChats}</TableCell>
                    <TableCell className="text-right font-semibold">{totals.chatMessages}</TableCell>
                    <TableCell className="text-right font-semibold">{totals.referrals}</TableCell>
                    <TableCell className="text-right font-semibold">{totals.referralClicks}</TableCell>
                    <TableCell className="text-right font-semibold">{totals.activeUsers}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Activity feed</CardTitle>
            <CardDescription>Who is doing what, newest first — signups, deposits, withdrawals, investments, chats and referrals.</CardDescription>
          </div>
          <Select value={feedType} onValueChange={(value) => setFeedType(value as FeedType)}>
            <SelectTrigger className="min-h-11 w-44 border-2 font-semibold">
              <SelectValue placeholder="All activity" />
            </SelectTrigger>
            <SelectContent>
              {FEED_TYPES.map((item) => (
                <SelectItem key={item.key} value={item.key}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-3">
          {feedError ? (
            <div className="rounded-2xl border-2 border-rose-300/70 bg-rose-500/5 p-4 text-sm font-medium text-rose-600 dark:border-rose-500/40 dark:text-rose-400">{feedError}</div>
          ) : feedLoading ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">Loading activity…</div>
          ) : feed.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-cyan-300/70 bg-cyan-500/5 p-6 text-center text-sm text-slate-500 dark:border-cyan-500/30 dark:text-slate-400">
              No activity yet for this filter.
            </div>
          ) : (
            feed.map((item) => {
              const Icon = feedIcon(item.type)
              return (
                <div
                  key={item.id}
                  className="adm-hoverable flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/60 p-4 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-lg shadow-cyan-500/30">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</div>
                    <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{item.detail}</div>
                  </div>
                  <div className="shrink-0 text-right text-xs text-slate-500 dark:text-slate-400">
                    {formatDateTime(item.createdAt)}
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </div>
  )
}
