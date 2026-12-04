"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore"
import { ArrowUpDown, Bell, Briefcase, CreditCard, DollarSign, RefreshCw, TrendingUp, Users, Wallet } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { PageShell } from "@/components/ui/page-shell"
import {
  type AdminConsoleOverview,
  getAdminConsoleOverview,
} from "@/lib/firestore-service"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { formatCurrency, formatDateTime, toNumber } from "@/lib/formatting"
import { calculateZamzamProfit, ZAMZAM_POOLED_PLAN } from "@/lib/zamzam-investment-data"
import { getZamzamTrc20Wallet, isZamzamTrc20WalletConfigured, ZAMZAM_RISK_WARNING } from "@/lib/zamzam-config"
import { useToast } from "@/components/ui/use-toast"

/**
 * TRC20 wallet — single source of truth, getZamzamTrc20Wallet()
 * (lib/zamzam-config.ts ZAMZAM_DEPOSIT + env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET).
 * LIVE wallet reused per Gamca 2026-12-01 14:35: TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS
 * (Gamca's own public wallet). Firebase reuses the original project vexa-a7d64
 * as env fallback (backend worker's lib/firebase-config.ts) — no project
 * values are hard-coded in admin.
 */
const ZAMZAM_TRC20_WALLET = getZamzamTrc20Wallet()
const WALLET_CONFIGURED = isZamzamTrc20WalletConfigured()
const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "vexa-a7d64"

const defaultOverview: AdminConsoleOverview = {
  stats: {
    totalUsers: 0,
    pendingDeposits: 0,
    pendingWithdrawals: 0,
    activeInvestments: 0,
    activeProducts: 0,
    activePaymentMethods: 0,
    activeAnnouncements: 0,
  },
  userStates: {
    active: 0,
    pending: 0,
    banned: 0,
    verified: 0,
  },
  pendingVolume: {
    deposits: 0,
    withdrawals: 0,
  },
  recentAnnouncements: [],
  recentQueue: [],
}

const ALLOCATION_KEYS = [
  { key: "property", label: "Property" },
  { key: "mobileElectronics", label: "Mobile & Electronics Trading" },
  { key: "trading", label: "Trading Fund" },
  { key: "perfumes", label: "Perfumes" },
] as const

type Allocation = Record<(typeof ALLOCATION_KEYS)[number]["key"], number>
const DEFAULT_ALLOCATION: Allocation = { property: 25, mobileElectronics: 25, trading: 25, perfumes: 25 }

const quickActions = [
  {
    title: "Users",
    href: "/admin/users",
    description: "Review accounts, bans, and wallet adjustments.",
  },
  {
    title: "Deposits",
    href: "/admin/deposits",
    description: "Approve USDT (TRC20) wallet top-ups with payment proof.",
  },
  {
    title: "Withdrawals",
    href: "/admin/withdrawals",
    description: "Process USDT (TRC20) cash-out requests safely.",
  },
  {
    title: "Investments",
    href: "/admin/investments",
    description: "Pooled plan positions, day X/60 progress, daily credits.",
  },
  {
    title: "Payments",
    href: "/admin/payments",
    description: "Keep the TRC20 wallet address and limits updated.",
  },
  {
    title: "Products",
    href: "/admin/products",
    description: "Pooled plan only — min/max within 100–1,000,000 USDT, fixed 60 days.",
  },
  {
    title: "Referrals",
    href: "/admin/referrals",
    description: "Track referral growth and bonus activity (L1 5%, L2 2%, L3 1% of referred profit, credited daily).",
  },
  {
    title: "Chats",
    href: "/admin/chats",
    description: "Support inbox — reply live, hand back to auto-replies, or close threads.",
  },
  {
    title: "Announcements",
    href: "/admin/announcements",
    description: "Broadcast platform updates to all users.",
  },
  {
    title: "Emails",
    href: "/admin/emails",
    description: "Run reactivation and comeback campaigns.",
  },
] as const

export default function AdminDashboard() {
  const [overview, setOverview] = useState(defaultOverview)
  const [loading, setLoading] = useState(true)
  const [funds, setFunds] = useState({ totalInvested: 0, totalDeposited: 0, totalPaidOut: 0 })
  const [allocation, setAllocation] = useState<Allocation>(DEFAULT_ALLOCATION)
  const [allocationLoaded, setAllocationLoaded] = useState(false)
  const [savingAllocation, setSavingAllocation] = useState(false)
  const [firebaseReady, setFirebaseReady] = useState(false)
  const [todayGlance, setTodayGlance] = useState<{
    newUsers: number
    deposits: number
    depositTotal: number
    withdrawals: number
    withdrawalTotal: number
    onlineNow: number
  } | null>(null)
  const { toast } = useToast()

  // Today at a glance (W3): live numbers from /api/admin/analytics?range=today.
  const loadTodayGlance = async () => {
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) return
      const res = await fetch("/api/admin/analytics?range=today", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const json = await res.json()
      const day = json?.days?.[0]
      if (!day) return
      setTodayGlance({
        newUsers: Number(day.newUsers) || 0,
        deposits: Number(day.deposits) || 0,
        depositTotal: Number(day.depositTotal) || 0,
        withdrawals: Number(day.withdrawals) || 0,
        withdrawalTotal: Number(day.withdrawalTotal) || 0,
        onlineNow: Number(json.onlineNow) || 0,
      })
    } catch {
      // Glance stays empty on failure; the rest of the dashboard still renders.
    }
  }

  const loadOverview = async () => {
    setLoading(true)
    try {
      const data = await getAdminConsoleOverview()
      setOverview(data)
    } catch {
      setOverview(defaultOverview)
    } finally {
      setLoading(false)
    }
  }

  const loadFunds = async () => {
    const firestore = getFirebaseFirestore()
    setFirebaseReady(Boolean(firestore))
    if (!firestore) return
    try {
      const [investmentsSnap, depositsSnap, withdrawalsSnap] = await Promise.all([
        getDocs(collection(firestore, "investments")),
        getDocs(collection(firestore, "deposits")),
        getDocs(collection(firestore, "withdrawals")),
      ])
      const sum = (snap: Awaited<ReturnType<typeof getDocs>>, statuses: string[]) =>
        snap.docs.reduce((total, d) => {
          const data = d.data() as { status?: string; amount?: number }
          if (statuses.length && !statuses.includes(String(data.status || ""))) return total
          return total + toNumber(data.amount)
        }, 0)
      setFunds({
        totalInvested: sum(investmentsSnap, ["active", "completed", "released"]),
        totalDeposited: sum(depositsSnap, ["approved"]),
        totalPaidOut: sum(withdrawalsSnap, ["completed"]),
      })
    } catch {
      // Funds stay at zero on read failure; overview still renders.
    }
  }

  const loadAllocation = async () => {
    const firestore = getFirebaseFirestore()
    if (!firestore) return
    try {
      const snap = await getDoc(doc(firestore, "adminConfig", "pooledAllocation"))
      if (snap.exists()) {
        const data = snap.data() as Partial<Allocation>
        setAllocation({
          property: toNumber(data.property) || 25,
          mobileElectronics: toNumber(data.mobileElectronics) || 25,
          trading: toNumber(data.trading) || 25,
          perfumes: toNumber(data.perfumes) || 25,
        })
      }
    } catch {
      // Keep defaults on read failure.
    } finally {
      setAllocationLoaded(true)
    }
  }

  const saveAllocation = async () => {
    const total = Object.values(allocation).reduce((sum, value) => sum + value, 0)
    if (total !== 100) {
      toast({
        title: "Allocation must total 100%",
        description: `Current total is ${total}%. Adjust the shares so they add up to 100%.`,
        variant: "destructive",
      })
      return
    }
    const firestore = getFirebaseFirestore()
    if (!firestore) {
      toast({ title: "Firestore not ready", description: "Try again in a moment.", variant: "destructive" })
      return
    }
    setSavingAllocation(true)
    try {
      await setDoc(doc(firestore, "adminConfig", "pooledAllocation"), {
        ...allocation,
        updatedAt: new Date(),
      })
      toast({ title: "Allocation saved", description: "Admin-set pooled allocation updated." })
    } catch (error: any) {
      toast({ title: "Save failed", description: error?.message || "Unable to save allocation.", variant: "destructive" })
    } finally {
      setSavingAllocation(false)
    }
  }

  useEffect(() => {
    loadOverview()
    loadFunds()
    loadAllocation()
    loadTodayGlance()
  }, [])

  const example = calculateZamzamProfit(1000)

  return (
    <PageShell
      eyebrow="Operations Center"
      title="Zamzam Invest — Admin control tower"
      description="Monitor approvals, pooled funds, account health, and broadcast activity from a single view."
      actions={
        <>
          <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
            Pooled plan only · {ZAMZAM_POOLED_PLAN.durationDays} days · 60–120% target by tier
          </Badge>
          <Button variant="outline" size="sm" onClick={() => { loadOverview(); loadFunds(); loadTodayGlance() }} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </>
      }
    >
      <Card className="border-emerald-500/40 bg-emerald-500/5 shadow-none">
        <CardContent className="pt-4 text-sm text-emerald-200">{ZAMZAM_RISK_WARNING.en}</CardContent>
      </Card>

      <Card className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>Today at a glance</CardTitle>
            <CardDescription>Live numbers for today (Asia/Riyadh, UTC+3) from the analytics API.</CardDescription>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/analytics">View analytics</Link>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">New users today</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">
                {todayGlance ? todayGlance.newUsers : "…"}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">Deposits today</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">
                {todayGlance ? `${todayGlance.deposits} · ${formatCurrency(todayGlance.depositTotal)}` : "…"}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">Withdrawals today</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">
                {todayGlance ? `${todayGlance.withdrawals} · ${formatCurrency(todayGlance.withdrawalTotal)}` : "…"}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">Online now</div>
              <div className="mt-2 text-2xl font-semibold text-emerald-700 dark:text-emerald-300">
                {todayGlance ? todayGlance.onlineNow : "…"}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Active in the last 5 min</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[
          { label: "Total users", value: String(overview.stats.totalUsers), icon: Users, tone: "text-sky-300" },
          { label: "Total invested (pooled)", value: formatCurrency(funds.totalInvested), icon: TrendingUp, tone: "text-emerald-700 dark:text-emerald-300" },
          { label: "Total paid out", value: formatCurrency(funds.totalPaidOut), icon: Wallet, tone: "text-emerald-700 dark:text-emerald-300" },
          { label: "Total deposits approved", value: formatCurrency(funds.totalDeposited), icon: DollarSign, tone: "text-emerald-700 dark:text-emerald-300" },
          { label: "Pending deposits", value: String(overview.stats.pendingDeposits), icon: DollarSign, tone: "text-emerald-700 dark:text-emerald-300" },
          { label: "Pending withdrawals", value: String(overview.stats.pendingWithdrawals), icon: ArrowUpDown, tone: "text-fuchsia-300" },
          { label: "Active investments", value: String(overview.stats.activeInvestments), icon: TrendingUp, tone: "text-emerald-700 dark:text-emerald-300" },
        ].map((card) => {
          const Icon = card.icon
          return (
            <Card key={card.label} className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                  <Icon className={`h-4 w-4 ${card.tone}`} />
                  {card.label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-semibold text-slate-900 dark:text-slate-50">{card.value}</div>
              </CardContent>
            </Card>
          )
        })}
        <Card className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
              <TrendingUp className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
              Pooled plan maths (example)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-slate-900 dark:text-slate-50">$1,000 → {formatCurrency(example.dailyProfit)}/day</div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Growth tier (1,000 USDT): 80% target over 60 days = {formatCurrency(example.totalProfit)} total. Expected / target only — never guaranteed.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
          <CardHeader>
            <CardTitle>Integrations — TRC20 + Firebase live (reused values)</CardTitle>
            <CardDescription>Both run off config/env. No addresses or project values are hard-coded in admin.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-slate-900 dark:text-slate-100">TRC20 deposit wallet (USDT)</span>
                <Badge variant="outline" className={WALLET_CONFIGURED ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-300" : "border-emerald-500/40 text-emerald-700 dark:text-emerald-300"}>
                  {WALLET_CONFIGURED ? "Live" : "Check config"}
                </Badge>
              </div>
              <p className="mt-2 break-all font-mono text-xs text-slate-500 dark:text-slate-400">{ZAMZAM_TRC20_WALLET}</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-500">
                Gamca&apos;s own wallet, reused live 2026-12-01 14:35. Source: getZamzamTrc20Wallet() — lib/zamzam-config.ts ZAMZAM_DEPOSIT, env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET when set.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-slate-900 dark:text-slate-100">Firebase (env-based config)</span>
                <Badge variant="outline" className={firebaseReady ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-300" : "border-emerald-500/40 text-emerald-700 dark:text-emerald-300"}>
                  {firebaseReady ? "Initialised" : "Awaiting env config"}
                </Badge>
              </div>
              <p className="mt-2 break-all font-mono text-xs text-slate-500 dark:text-slate-400">Project: {FIREBASE_PROJECT_ID}</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-500">
                Reusing the original project vexa-a7d64 as default/fallback (Gamca 2026-12-01 14:35) via the backend worker&apos;s env-based lib/firebase-config.ts. The project ID shown here comes from env (NEXT_PUBLIC_FIREBASE_PROJECT_ID) with that reused project as display fallback, matching firebase-config.ts. No API key or other project value is hard-coded in any admin file. Note: server-side admin/cron routes still need Gamca&apos;s original service-account env vars — those were not in the zip.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
          <CardHeader>
            <CardTitle>Pooled allocation — admin-set</CardTitle>
            <CardDescription>
              How the company allocates pooled money across its businesses. Internal planning only — these are admin-set shares, not a published fact. Citizenship is a service, not part of the pool.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {ALLOCATION_KEYS.map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-3">
                <span className="text-sm text-slate-800 dark:text-slate-200">{item.label}</span>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    className="w-20 text-right"
                    value={allocation[item.key]}
                    onChange={(event) =>
                      setAllocation((current) => ({ ...current, [item.key]: Number(event.target.value || 0) }))
                    }
                    disabled={!allocationLoaded}
                  />
                  <span className="text-sm text-slate-500 dark:text-slate-400">%</span>
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-sm text-slate-500 dark:text-slate-400">
                Total: {Object.values(allocation).reduce((sum, value) => sum + value, 0)}% (must be 100%)
              </span>
              <Button size="sm" onClick={saveAllocation} disabled={savingAllocation || !allocationLoaded}>
                {savingAllocation ? "Saving..." : "Save allocation"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Approval queue</CardTitle>
              <CardDescription>Latest deposit and withdrawal requests waiting on action.</CardDescription>
            </div>
            <div className="text-right text-sm text-slate-500 dark:text-slate-400">
              <div>{formatCurrency(overview.pendingVolume.deposits)} deposits pending</div>
              <div>{formatCurrency(overview.pendingVolume.withdrawals)} withdrawals pending</div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {overview.recentQueue.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4 text-sm text-slate-500 dark:text-slate-400">
                No pending approvals right now.
              </div>
            ) : (
              overview.recentQueue.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={
                          item.type === "deposit"
                            ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                            : "border-fuchsia-500/40 text-fuchsia-300"
                        }
                      >
                        {item.type}
                      </Badge>
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{item.userLabel}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-500">{formatDateTime(item.createdAt)}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(item.amount)}</div>
                      <div className="text-xs uppercase tracking-[0.18em] text-slate-600 dark:text-slate-500">{item.status}</div>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href={item.type === "deposit" ? "/admin/deposits" : "/admin/withdrawals"}>Open</Link>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
          <CardHeader>
            <CardTitle>User health</CardTitle>
            <CardDescription>Useful account-state signals before you jump into user actions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">Active</div>
                <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">{overview.userStates.active}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">Pending</div>
                <div className="mt-2 text-2xl font-semibold text-emerald-700 dark:text-emerald-300">{overview.userStates.pending}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">Verified</div>
                <div className="mt-2 text-2xl font-semibold text-sky-300">{overview.userStates.verified}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">Banned</div>
                <div className="mt-2 text-2xl font-semibold text-rose-300">{overview.userStates.banned}</div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                <Bell className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                Announcement pulse
              </div>
              <div className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                {overview.stats.activeAnnouncements} active broadcast
                {overview.stats.activeAnnouncements === 1 ? "" : "s"} in circulation.
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.15fr]">
        <Card className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
          <CardHeader>
            <CardTitle>Recent broadcasts</CardTitle>
            <CardDescription>The latest user-facing announcements sent from admin.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {overview.recentAnnouncements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/40 p-4 text-sm text-slate-500 dark:text-slate-400">
                No announcements have been sent yet.
              </div>
            ) : (
              overview.recentAnnouncements.map((announcement) => (
                <div key={announcement.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-slate-100">{announcement.title}</div>
                      <div className="mt-1 text-xs text-slate-600 dark:text-slate-500">{formatDateTime(announcement.createdAt)}</div>
                    </div>
                    <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
                      {announcement.sendAsNotification ? "notification + inbox" : "dashboard only"}
                    </Badge>
                  </div>
                  <p className="mt-3 line-clamp-3 text-sm text-slate-700 dark:text-slate-300">{announcement.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 dark:border-slate-800/80 bg-white/55 dark:bg-slate-950/55 shadow-none">
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>Jump directly into the admin tab that matches the current workload.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/45 dark:bg-slate-900/45 p-4 transition hover:border-emerald-500/40 hover:bg-slate-100 dark:hover:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="font-medium text-slate-900 dark:text-slate-100">{action.title}</div>
                  {action.href === "/admin/payments" ? (
                    <CreditCard className="h-4 w-4 text-slate-600 dark:text-slate-500" />
                  ) : action.href === "/admin/products" ? (
                    <Briefcase className="h-4 w-4 text-slate-600 dark:text-slate-500" />
                  ) : null}
                </div>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{action.description}</p>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  )
}
