"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore"
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowUpRight,
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  UserPlus,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ADMIN_ACCENTS, AdminStatusPill } from "@/components/admin/admin-ui"
import { type AdminConsoleOverview, getAdminConsoleOverview } from "@/lib/firestore-service"
import { subscribeToAllChats } from "@/lib/chat-service"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { formatCurrency, formatDateTime, toNumber } from "@/lib/formatting"
import { useToast } from "@/components/ui/use-toast"

/**
 * Admin dashboard — manage-first (owner request 2026-12-20).
 * Pending work on top, one click to act. No user-facing marketing copy,
 * no risk banner, no hero. Backend/PIN untouched.
 */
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
  userStates: { active: 0, pending: 0, banned: 0, verified: 0 },
  pendingVolume: { deposits: 0, withdrawals: 0 },
  recentAnnouncements: [],
  recentQueue: [],
}

const ALLOCATION_KEYS = [
  { key: "property", label: "Property" },
  { key: "mobileElectronics", label: "Mobile & Electronics" },
  { key: "trading", label: "Trading Fund" },
  { key: "perfumes", label: "Perfumes" },
] as const

type Allocation = Record<(typeof ALLOCATION_KEYS)[number]["key"], number>
const DEFAULT_ALLOCATION: Allocation = { property: 25, mobileElectronics: 25, trading: 25, perfumes: 25 }

const quickLinks = [
  { title: "Users", href: "/admin/users" },
  { title: "Deposits", href: "/admin/deposits" },
  { title: "Withdrawals", href: "/admin/withdrawals" },
  { title: "Chats", href: "/admin/chats" },
  { title: "Investments", href: "/admin/investments" },
  { title: "Referrals", href: "/admin/referrals" },
  { title: "Announcements", href: "/admin/announcements" },
  { title: "Emails", href: "/admin/emails" },
  { title: "Payments", href: "/admin/payments" },
  { title: "Plan", href: "/admin/products" },
  { title: "Analytics", href: "/admin/analytics" },
  { title: "Settings", href: "/admin/settings" },
] as const

export default function AdminDashboard() {
  const [overview, setOverview] = useState(defaultOverview)
  const [loading, setLoading] = useState(true)
  const [funds, setFunds] = useState({ totalInvested: 0, totalDeposited: 0, totalPaidOut: 0 })
  const [allocation, setAllocation] = useState<Allocation>(DEFAULT_ALLOCATION)
  const [allocationLoaded, setAllocationLoaded] = useState(false)
  const [savingAllocation, setSavingAllocation] = useState(false)
  const [chatsWaiting, setChatsWaiting] = useState<number | null>(null)
  const [todayGlance, setTodayGlance] = useState<{
    newUsers: number
    deposits: number
    depositTotal: number
    withdrawals: number
    withdrawalTotal: number
    onlineNow: number
  } | null>(null)
  const { toast } = useToast()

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
      // Glance stays empty on failure; the rest still renders.
    }
  }

  const loadOverview = async () => {
    setLoading(true)
    try {
      setOverview(await getAdminConsoleOverview())
    } catch {
      setOverview(defaultOverview)
    } finally {
      setLoading(false)
    }
  }

  const loadFunds = async () => {
    const firestore = getFirebaseFirestore()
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
      // Funds stay at zero on read failure.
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
        description: `Current total is ${total}%.`,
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
      await setDoc(doc(firestore, "adminConfig", "pooledAllocation"), { ...allocation, updatedAt: new Date() })
      toast({ title: "Allocation saved" })
    } catch (error: any) {
      toast({ title: "Save failed", description: error?.message || "Unable to save.", variant: "destructive" })
    } finally {
      setSavingAllocation(false)
    }
  }

  useEffect(() => {
    loadOverview()
    loadFunds()
    loadAllocation()
    loadTodayGlance()
    const unsub = subscribeToAllChats((threads) => {
      setChatsWaiting(threads.filter((t) => t.needsHuman).length)
    })
    return () => unsub()
  }, [])

  const panel =
    "rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70"

  // Pending work first: count > 0 = needs action now.
  const tasks = [
    {
      label: "Pending deposits",
      count: overview.stats.pendingDeposits,
      sub: formatCurrency(overview.pendingVolume.deposits),
      href: "/admin/deposits",
      icon: ArrowDownToLine,
    },
    {
      label: "Pending withdrawals",
      count: overview.stats.pendingWithdrawals,
      sub: formatCurrency(overview.pendingVolume.withdrawals),
      href: "/admin/withdrawals",
      icon: ArrowUpFromLine,
    },
    {
      label: "Live chats waiting",
      count: chatsWaiting ?? 0,
      sub: chatsWaiting === null ? "…" : chatsWaiting > 0 ? "Reply now" : "None waiting",
      href: "/admin/chats",
      icon: MessageCircle,
    },
    {
      label: "New users today",
      count: todayGlance ? todayGlance.newUsers : 0,
      sub: todayGlance ? `${overview.stats.totalUsers} total users` : "…",
      href: "/admin/users",
      icon: UserPlus,
    },
  ]

  const numbers = [
    { label: "Deposits today", value: todayGlance ? formatCurrency(todayGlance.depositTotal) : "…" },
    { label: "Withdrawals today", value: todayGlance ? formatCurrency(todayGlance.withdrawalTotal) : "…" },
    { label: "Online now", value: todayGlance ? String(todayGlance.onlineNow) : "…" },
    { label: "Active investments", value: String(overview.stats.activeInvestments) },
    { label: "Total invested", value: formatCurrency(funds.totalInvested) },
    { label: "Total deposits", value: formatCurrency(funds.totalDeposited) },
    { label: "Total paid out", value: formatCurrency(funds.totalPaidOut) },
    { label: "Banned users", value: String(overview.userStates.banned) },
  ]

  return (
    <div className="space-y-4">
      {/* Small header */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">Dashboard</h1>
        <Button
          variant="outline"
          onClick={() => {
            loadOverview()
            loadFunds()
            loadTodayGlance()
          }}
          disabled={loading}
          className="h-10 rounded-xl border-2 border-slate-200 bg-white/85 px-3.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-900/70"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Pending kaam — sab se upar, aik click */}
      <section aria-label="Pending work">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {tasks.map((task) => {
            const hot = task.count > 0
            return (
              <Link
                key={task.href + task.label}
                href={task.href}
                className={`group rounded-3xl border-2 p-4 transition hover:-translate-y-0.5 hover:shadow-xl sm:p-5 ${
                  hot
                    ? "border-amber-400/80 bg-amber-500/10 dark:border-amber-500/50"
                    : "border-slate-200/80 bg-white/80 dark:border-slate-800 dark:bg-slate-900/70"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      hot ? "bg-amber-500 text-white" : "bg-slate-500/10 text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    <task.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                </div>
                <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {loading && task.label !== "Live chats waiting" ? "…" : task.count}
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-700 dark:text-slate-200">{task.label}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{task.sub}</p>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Numbers — compact */}
      <section className={`${panel} p-4 sm:p-5`} aria-label="Numbers">
        <div className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4">
          {numbers.map((item) => (
            <div key={item.label}>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className="mt-0.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">{item.value}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        {/* Approval queue */}
        <section className={`${panel} p-4 sm:p-5`}>
          <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">Approval queue</h2>
          <div className="mt-3 space-y-2.5">
            {overview.recentQueue.length === 0 ? (
              <p className="flex items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300/80 p-4 text-sm font-medium text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" aria-hidden />
                No pending approvals.
              </p>
            ) : (
              overview.recentQueue.map((item) => (
                <div
                  key={`${item.type}-${item.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 p-3.5 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <AdminStatusPill status={item.type === "deposit" ? "approved" : "released"} label={item.type} />
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">{item.userLabel}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{formatDateTime(item.createdAt)}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-base font-extrabold text-slate-900 dark:text-slate-100" dir="ltr">
                      {formatCurrency(item.amount)}
                    </span>
                    <Button asChild className="h-10 rounded-xl px-4 font-bold">
                      <Link href={item.type === "deposit" ? "/admin/deposits" : "/admin/withdrawals"}>Open</Link>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Allocation */}
        <section className={`${panel} p-4 sm:p-5`}>
          <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">Pooled allocation</h2>
          <div className="mt-3 space-y-3">
            {ALLOCATION_KEYS.map((item, i) => {
              const accents = ["indigo", "cyan", "violet", "fuchsia"] as const
              const a = ADMIN_ACCENTS[accents[i % accents.length]]
              const pct = Math.max(0, Math.min(100, allocation[item.key] || 0))
              return (
                <div key={item.key}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                      <span className={`h-2.5 w-2.5 rounded-full ${a.bar}`} aria-hidden />
                      {item.label}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        className="h-9 w-[4.5rem] text-right font-bold"
                        value={allocation[item.key]}
                        onChange={(event) =>
                          setAllocation((current) => ({ ...current, [item.key]: Number(event.target.value || 0) }))
                        }
                        disabled={!allocationLoaded}
                        aria-label={`${item.label} allocation percent`}
                      />
                      <span className="text-sm font-bold text-slate-500 dark:text-slate-400">%</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div className={`h-full rounded-full ${a.bar} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
            <div className="flex items-center justify-between gap-3 pt-1">
              <span
                className={`text-sm font-bold ${
                  Object.values(allocation).reduce((sum, value) => sum + value, 0) === 100
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                Total {Object.values(allocation).reduce((sum, value) => sum + value, 0)}%
              </span>
              <Button onClick={saveAllocation} disabled={savingAllocation || !allocationLoaded} className="h-10 rounded-xl px-4 font-bold">
                {savingAllocation ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </section>
      </div>

      {/* Quick links — compact chips */}
      <nav aria-label="Admin sections" className="flex flex-wrap gap-2">
        {quickLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="inline-flex min-h-10 items-center rounded-full border border-slate-200/90 bg-white/80 px-4 text-sm font-bold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:text-indigo-300"
          >
            {link.title}
          </Link>
        ))}
      </nav>
    </div>
  )
}
