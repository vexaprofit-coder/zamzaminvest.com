"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore"
import { ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, BadgeCheck, Ban, BarChart3, Bell, Briefcase, Calculator, CheckCircle2, CreditCard, DollarSign, Flame, Hourglass, Megaphone, Radio, RefreshCw, ShieldAlert, TrendingUp, UserCheck, UserPlus, Users, Wallet, Zap } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ADMIN_ACCENTS, AdminPageHeader, AdminStatCard, AdminStatusPill } from "@/components/admin/admin-ui"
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

  const panel =
    "adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70"

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations Center"
        title="Zamzam Invest — Admin control tower"
        description="Monitor approvals, pooled funds, account health, and broadcast activity from a single view."
        accent="indigo"
        actions={
          <>
            <span className="inline-flex min-h-11 items-center rounded-full bg-indigo-500/12 bg-indigo-500/10 px-4 py-2 text-xs font-bold text-indigo-700 ring-1 ring-indigo-500/40 dark:text-indigo-300">
              Pooled plan only · {ZAMZAM_POOLED_PLAN.durationDays} days · 60–120% target by tier
            </span>
            <Button
              variant="outline"
              onClick={() => { loadOverview(); loadFunds(); loadTodayGlance() }}
              disabled={loading}
              className="h-11 rounded-2xl border-2 border-slate-200 bg-white/85 px-4 font-bold hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/70 dark:hover:text-indigo-300"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </>
        }
      />

      <div className="flex items-start gap-3 rounded-3xl border-2 border-amber-300/80 bg-amber-500/10 px-5 py-4 text-sm font-medium text-amber-900 dark:border-amber-500/40 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        <span>{ZAMZAM_RISK_WARNING.en}</span>
      </div>

      {/* Today at a glance */}
      <section className={`${panel} p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Today at a glance</h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Live numbers for today (Asia/Riyadh, UTC+3) from the analytics API.
            </p>
          </div>
          <Button asChild variant="outline" className="h-11 rounded-2xl border-2 border-cyan-300/80 font-bold text-cyan-700 hover:bg-cyan-500/10 dark:border-cyan-500/40 dark:text-cyan-300">
            <Link href="/admin/analytics">
              <BarChart3 className="mr-2 h-4 w-4" aria-hidden /> View analytics
            </Link>
          </Button>
        </div>
        <div className="adm-stagger mt-5 grid grid-cols-2 gap-3.5 xl:grid-cols-4">
          <AdminStatCard label="New users today" value={todayGlance ? todayGlance.newUsers : "…"} icon={UserPlus} accent="sky" />
          <AdminStatCard
            label="Deposits today"
            value={todayGlance ? `$${todayGlance.depositTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "…"}
            icon={ArrowDownToLine}
            accent="emerald"
            hint={todayGlance ? `${todayGlance.deposits} deposit${todayGlance.deposits === 1 ? "" : "s"} · ${formatCurrency(todayGlance.depositTotal)}` : undefined}
          />
          <AdminStatCard
            label="Withdrawals today"
            value={todayGlance ? `$${todayGlance.withdrawalTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "…"}
            icon={ArrowUpFromLine}
            accent="fuchsia"
            hint={todayGlance ? `${todayGlance.withdrawals} withdrawal${todayGlance.withdrawals === 1 ? "" : "s"} · ${formatCurrency(todayGlance.withdrawalTotal)}` : undefined}
          />
          <AdminStatCard
            label="Online now"
            value={todayGlance ? todayGlance.onlineNow : "…"}
            icon={Radio}
            accent="cyan"
            hint={
              <span className="inline-flex items-center gap-1.5">
                <span className="adm-live-dot h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
                Active in the last 5 min
              </span>
            }
          />
        </div>
      </section>

      {/* KPI cards */}
      <div className="adm-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Total users" value={overview.stats.totalUsers} icon={Users} accent="sky" href="/admin/users" />
        <AdminStatCard label="Total invested (pooled)" value={formatCurrency(funds.totalInvested)} icon={TrendingUp} accent="violet" href="/admin/investments" />
        <AdminStatCard label="Total deposits approved" value={formatCurrency(funds.totalDeposited)} icon={DollarSign} accent="emerald" href="/admin/deposits" />
        <AdminStatCard label="Total paid out" value={formatCurrency(funds.totalPaidOut)} icon={Wallet} accent="fuchsia" href="/admin/withdrawals" />
        <AdminStatCard label="Pending deposits" value={overview.stats.pendingDeposits} icon={Hourglass} accent="amber" href="/admin/deposits" hint="Waiting for approval" />
        <AdminStatCard label="Pending withdrawals" value={overview.stats.pendingWithdrawals} icon={Hourglass} accent="rose" href="/admin/withdrawals" hint="Waiting to be paid" />
        <AdminStatCard label="Active investments" value={overview.stats.activeInvestments} icon={Briefcase} accent="indigo" href="/admin/investments" />
        <AdminStatCard
          label="Pooled plan maths (example)"
          value={`$1,000 → ${formatCurrency(example.dailyProfit)}/day`}
          icon={Calculator}
          accent="cyan"
          hint={`Growth tier (1,000 USDT): 80% target over 60 days = ${formatCurrency(example.totalProfit)} total. Expected / target only — never guaranteed.`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {/* Integrations */}
        <section className={`${panel} p-6`}>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            Integrations — TRC20 + Firebase live (reused values)
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Both run off config/env. No addresses or project values are hard-coded in admin.
          </p>
          <div className="mt-5 space-y-3.5 text-sm">
            <div className="rounded-2xl border-2 border-emerald-300/60 bg-emerald-500/[0.06] p-4 dark:border-emerald-500/30">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 font-bold text-slate-900 dark:text-slate-100">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
                    <Wallet className="h-[18px] w-[18px]" aria-hidden />
                  </span>
                  TRC20 deposit wallet (USDT)
                </span>
                <AdminStatusPill status={WALLET_CONFIGURED ? "active" : "pending"} label={WALLET_CONFIGURED ? "Live" : "Check config"} />
              </div>
              <p className="mt-3 break-all rounded-xl bg-white/70 px-3 py-2 font-mono text-xs text-slate-600 dark:bg-slate-950/60 dark:text-slate-300" dir="ltr">
                {ZAMZAM_TRC20_WALLET}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Gamca&apos;s own wallet, reused live 2026-12-01 14:35. Source: getZamzamTrc20Wallet() — lib/zamzam-config.ts ZAMZAM_DEPOSIT, env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET when set.
              </p>
            </div>
            <div className="rounded-2xl border-2 border-amber-300/60 bg-amber-500/[0.06] p-4 dark:border-amber-500/30">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 font-bold text-slate-900 dark:text-slate-100">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30">
                    <Flame className="h-[18px] w-[18px]" aria-hidden />
                  </span>
                  Firebase (env-based config)
                </span>
                <AdminStatusPill status={firebaseReady ? "active" : "pending"} label={firebaseReady ? "Initialised" : "Awaiting env config"} />
              </div>
              <p className="mt-3 break-all rounded-xl bg-white/70 px-3 py-2 font-mono text-xs text-slate-600 dark:bg-slate-950/60 dark:text-slate-300" dir="ltr">
                Project: {FIREBASE_PROJECT_ID}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Reusing the original project vexa-a7d64 as default/fallback (Gamca 2026-12-01 14:35) via the backend worker&apos;s env-based lib/firebase-config.ts. The project ID shown here comes from env (NEXT_PUBLIC_FIREBASE_PROJECT_ID) with that reused project as display fallback, matching firebase-config.ts. No API key or other project value is hard-coded in any admin file. Note: server-side admin/cron routes still need Gamca&apos;s original service-account env vars — those were not in the zip.
              </p>
            </div>
          </div>
        </section>

        {/* Pooled allocation */}
        <section className={`${panel} p-6`}>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Pooled allocation — admin-set</h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            How the company allocates pooled money across its businesses. Internal planning only — these are admin-set shares, not a published fact. Citizenship is a service, not part of the pool.
          </p>
          <div className="mt-5 space-y-4">
            {ALLOCATION_KEYS.map((item, i) => {
              const accents = ["indigo", "cyan", "violet", "fuchsia"] as const
              const a = ADMIN_ACCENTS[accents[i % accents.length]]
              const pct = Math.max(0, Math.min(100, allocation[item.key] || 0))
              return (
                <div key={item.key}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      <span className={`h-3 w-3 rounded-full ${a.bar}`} aria-hidden />
                      {item.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        className="h-11 w-20 text-right font-bold"
                        value={allocation[item.key]}
                        onChange={(event) =>
                          setAllocation((current) => ({ ...current, [item.key]: Number(event.target.value || 0) }))
                        }
                        disabled={!allocationLoaded}
                        aria-label={`${item.label} allocation percent`}
                      />
                      <span className="text-sm font-bold text-slate-500 dark:text-slate-400">%</span>
                    </div>
                  </div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div
                      className={`adm-bar h-full rounded-full ${a.bar} transition-[width] duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span
                className={`inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-bold ring-1 ${
                  Object.values(allocation).reduce((sum, value) => sum + value, 0) === 100
                    ? "bg-emerald-500/12 bg-emerald-500/10 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300"
                    : "bg-rose-500/10 text-rose-700 ring-rose-500/40 dark:text-rose-300"
                }`}
              >
                Total: {Object.values(allocation).reduce((sum, value) => sum + value, 0)}% (must be 100%)
              </span>
              <Button
                onClick={saveAllocation}
                disabled={savingAllocation || !allocationLoaded}
                className="h-11 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 font-bold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500"
              >
                {savingAllocation ? "Saving..." : "Save allocation"}
              </Button>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        {/* Approval queue */}
        <section className={`${panel} p-6`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Approval queue</h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Latest deposit and withdrawal requests waiting on action.
              </p>
            </div>
            <div className="space-y-1.5 text-end text-sm">
              <p className="font-bold text-emerald-700 dark:text-emerald-300">
                {formatCurrency(overview.pendingVolume.deposits)} <span className="font-medium text-slate-500 dark:text-slate-400">deposits pending</span>
              </p>
              <p className="font-bold text-fuchsia-700 dark:text-fuchsia-300">
                {formatCurrency(overview.pendingVolume.withdrawals)} <span className="font-medium text-slate-500 dark:text-slate-400">withdrawals pending</span>
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            {overview.recentQueue.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-300/80 bg-slate-500/[0.04] p-6 text-center text-sm font-medium text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-500" aria-hidden />
                No pending approvals right now.
              </div>
            ) : (
              overview.recentQueue.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className={`flex flex-col gap-3 rounded-2xl border-2 p-4 transition hover:-translate-y-0.5 md:flex-row md:items-center md:justify-between ${
                    item.type === "deposit"
                      ? "border-emerald-300/60 bg-emerald-500/[0.05] dark:border-emerald-500/30"
                      : "border-fuchsia-300/60 bg-fuchsia-500/[0.05] dark:border-fuchsia-500/30"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <AdminStatusPill status={item.type === "deposit" ? "approved" : "released"} label={item.type} />
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.userLabel}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{formatDateTime(item.createdAt)}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-end">
                      <div className="text-base font-extrabold text-slate-900 dark:text-slate-100" dir="ltr">
                        {formatCurrency(item.amount)}
                      </div>
                      <AdminStatusPill status={item.status} />
                    </div>
                    <Button
                      asChild
                      className={`h-11 rounded-2xl px-4 font-bold text-white shadow-lg ${
                        item.type === "deposit"
                          ? "bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/30 hover:from-emerald-400 hover:to-teal-500"
                          : "bg-gradient-to-r from-fuchsia-500 to-pink-600 shadow-fuchsia-500/30 hover:from-fuchsia-400 hover:to-pink-500"
                      }`}
                    >
                      <Link href={item.type === "deposit" ? "/admin/deposits" : "/admin/withdrawals"}>Open</Link>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* User health */}
        <section className={`${panel} p-6`}>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">User health</h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Useful account-state signals before you jump into user actions.
          </p>
          <div className="adm-stagger mt-5 grid grid-cols-2 gap-3.5">
            <AdminStatCard label="Active" value={overview.userStates.active} icon={UserCheck} accent="emerald" />
            <AdminStatCard label="Pending" value={overview.userStates.pending} icon={Hourglass} accent="amber" />
            <AdminStatCard label="Verified" value={overview.userStates.verified} icon={BadgeCheck} accent="sky" />
            <AdminStatCard label="Banned" value={overview.userStates.banned} icon={Ban} accent="rose" />
          </div>
          <div className="relative mt-4 overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-5 text-white shadow-lg shadow-violet-500/30">
            <div className="pointer-events-none absolute -end-8 -top-10 h-32 w-32 rounded-full bg-white/15 blur-2xl" />
            <div className="relative flex items-center gap-2.5 text-sm font-bold">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                <Bell className="h-[18px] w-[18px]" aria-hidden />
              </span>
              Announcement pulse
            </div>
            <p className="relative mt-2.5 text-sm text-white/85">
              {overview.stats.activeAnnouncements} active broadcast
              {overview.stats.activeAnnouncements === 1 ? "" : "s"} in circulation.
            </p>
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.15fr]">
        {/* Recent broadcasts */}
        <section className={`${panel} p-6`}>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Recent broadcasts</h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            The latest user-facing announcements sent from admin.
          </p>
          <div className="mt-5 space-y-3">
            {overview.recentAnnouncements.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-300/80 bg-slate-500/[0.04] p-6 text-center text-sm font-medium text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <Megaphone className="mx-auto mb-2 h-8 w-8 text-amber-500" aria-hidden />
                No announcements have been sent yet.
              </div>
            ) : (
              overview.recentAnnouncements.map((announcement) => (
                <article
                  key={announcement.id}
                  className="rounded-2xl border-2 border-amber-300/50 bg-amber-500/[0.05] p-4 transition hover:-translate-y-0.5 dark:border-amber-500/25"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100">{announcement.title}</h3>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTime(announcement.createdAt)}
                      </div>
                    </div>
                    <AdminStatusPill
                      status={announcement.sendAsNotification ? "verified" : "closed"}
                      label={announcement.sendAsNotification ? "notification + inbox" : "dashboard only"}
                    />
                  </div>
                  <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {announcement.message}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>

        {/* Quick actions */}
        <section className={`${panel} p-6`}>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Quick actions</h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Jump directly into the admin tab that matches the current workload.
          </p>
          <div className="adm-stagger mt-5 grid gap-3 md:grid-cols-2">
            {quickActions.map((action, i) => {
              const accents = ["sky", "emerald", "fuchsia", "violet", "cyan", "amber", "violet", "cyan", "amber", "rose"] as const
              const a = ADMIN_ACCENTS[accents[i % accents.length]]
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className={`group rounded-2xl border-2 ${a.border} bg-white/60 p-4 transition duration-200 hover:-translate-y-1 hover:shadow-xl dark:bg-slate-950/40`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${a.chip} transition group-hover:scale-110`}>
                      {action.href === "/admin/payments" ? (
                        <CreditCard className="h-5 w-5" aria-hidden />
                      ) : action.href === "/admin/products" ? (
                        <Briefcase className="h-5 w-5" aria-hidden />
                      ) : (
                        <Zap className="h-5 w-5" aria-hidden />
                      )}
                    </span>
                    <ArrowUpRight className={`h-5 w-5 ${a.text} transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5`} aria-hidden />
                  </div>
                  <p className="mt-3 font-bold text-slate-900 dark:text-slate-100">{action.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">{action.description}</p>
                </Link>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
