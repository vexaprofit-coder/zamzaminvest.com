"use client"

import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { isAdminPinVerified } from "@/lib/auth"
import { getFirebaseAuth } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import { ADMIN_ACCENTS, type AdminAccent } from "@/components/admin/admin-ui"
import {
  LayoutDashboard,
  BarChart3,
  Users,
  CheckSquare,
  DollarSign,
  ArrowUpDown,
  LogOut,
  CreditCard,
  Briefcase,
  Share2,
  Bell,
  Mail,
  MessageCircle,
  Settings,
  Search,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  CornerDownLeft,
} from "lucide-react"
import Link from "next/link"
import { ZamzamLogo } from "@/components/zamzam-logo"
import "./admin.css"

type AdminNavItem = {
  title: string
  href: string
  icon: typeof LayoutDashboard
  description: string
  accent: AdminAccent
}

const adminNavGroups: { label: string; items: AdminNavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", href: "/admin", icon: LayoutDashboard, description: "Overview and statistics", accent: "indigo" },
      { title: "Analytics", href: "/admin/analytics", icon: BarChart3, description: "Daily activity and trends", accent: "cyan" },
    ],
  },
  {
    label: "Money",
    items: [
      { title: "Deposits", href: "/admin/deposits", icon: DollarSign, description: "Approve deposits", accent: "emerald" },
      { title: "Withdrawals", href: "/admin/withdrawals", icon: ArrowUpDown, description: "Process withdrawals", accent: "fuchsia" },
      { title: "Payments", href: "/admin/payments", icon: CreditCard, description: "Wallet addresses", accent: "sky" },
      { title: "Investments", href: "/admin/investments", icon: CheckSquare, description: "User investment activity", accent: "violet" },
      { title: "Products", href: "/admin/products", icon: Briefcase, description: "Manage investment products", accent: "amber" },
    ],
  },
  {
    label: "Users & Growth",
    items: [
      { title: "Users", href: "/admin/users", icon: Users, description: "View user accounts", accent: "sky" },
      { title: "Referrals", href: "/admin/referrals", icon: Share2, description: "Referral activity", accent: "violet" },
      { title: "Chats", href: "/admin/chats", icon: MessageCircle, description: "User assistant chats", accent: "cyan" },
    ],
  },
  {
    label: "System",
    items: [
      { title: "Announcements", href: "/admin/announcements", icon: Bell, description: "Send news to users", accent: "amber" },
      { title: "Emails", href: "/admin/emails", icon: Mail, description: "Run reactivation campaigns", accent: "rose" },
      { title: "Settings", href: "/admin/settings", icon: Settings, description: "Deposit settings and programme", accent: "indigo" },
    ],
  },
]

const allNavItems = adminNavGroups.flatMap((g) => g.items)

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth()
  const { t } = useZamzamLanguage()
  const router = useRouter()
  const pathname = usePathname()
  const [checkingAccess, setCheckingAccess] = useState(true)
  // G (2026-12-04): PIN gate + "set your PIN" banner. The PIN marker is
  // set at admin login (password + PIN); without it the admin panel does
  // not render even for a signed-in admin. pinHas === false shows a
  // banner until the admin sets a PIN in Settings > Security.
  const [pinBlocked, setPinBlocked] = useState(false)
  const [pinHas, setPinHas] = useState<boolean | null>(null)
  // Redesign shell state (frontend only)
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteQuery, setPaletteQuery] = useState("")
  const [paletteIndex, setPaletteIndex] = useState(0)
  const paletteInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let redirecting = false
    const checkAdminAccess = async () => {
      try {
        if (loading) {
          return
        }

        if (!user) {
          redirecting = true
          router.replace("/admin-login")
          return
        }

        if (user.role !== "admin") {
          redirecting = true
          router.replace("/dashboard")
          return
        }

        // PIN gate: a signed-in admin session alone is not enough — the
        // PIN must have been verified in this browser session (12h).
        const uid = user.uid || user.id || ""
        if (!isAdminPinVerified(uid)) {
          setPinBlocked(true)
          redirecting = true
          router.replace("/admin-login")
          return
        }

        const auth = getFirebaseAuth()
        const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
        if (!token) {
          throw new Error("Missing auth token")
        }

        const res = await fetch("/api/admin/authorize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!res.ok) {
          throw new Error("Admin authorization failed")
        }

        // Banner state: is a PIN set yet? (First login has none.)
        try {
          const pinRes = await fetch("/api/admin/pin/status", {
            headers: { Authorization: `Bearer ${token}` },
          })
          const pinResult = await pinRes.json().catch(() => null)
          if (pinRes.ok) setPinHas(Boolean(pinResult?.hasPin))
        } catch {
          // Status unknown — no banner; the settings page shows the state.
        }
      } catch (error) {
        redirecting = true
        await signOut(null).catch(() => undefined)
        router.replace("/admin-login")
      } finally {
        // While redirecting away keep the spinner: dropping it here flashed
        // the "Access Denied" card for a frame on every bounce.
        if (!redirecting && !loading) setCheckingAccess(false)
      }
    }

    checkAdminAccess()
  }, [loading, router, signOut, user])

  // Cmd/Ctrl+K command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletteOpen((open) => !open)
        setPaletteQuery("")
        setPaletteIndex(0)
      }
      if (e.key === "Escape") {
        setPaletteOpen(false)
        setDrawerOpen(false)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  useEffect(() => {
    if (paletteOpen) paletteInputRef.current?.focus()
  }, [paletteOpen])

  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  const handleAdminLogout = async () => {
    await signOut(null).catch(() => undefined)
    router.replace("/admin-login")
  }

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`)

  const currentPage = allNavItems.find((item) => isActive(item.href))

  const paletteResults = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase()
    if (!q) return allNavItems
    return allNavItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
    )
  }, [paletteQuery])

  if (loading || checkingAccess) {
    return (
      <div className="admin-shell flex min-h-screen items-center justify-center">
        <div className="adm-pop text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600 dark:border-indigo-900 dark:border-t-indigo-400" />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Checking admin access...</p>
        </div>
      </div>
    )
  }

  if (pinBlocked || !user || user.role !== "admin") {
    return (
      <div className="admin-shell flex min-h-screen items-center justify-center p-4">
        <div className="adm-pop w-full max-w-md rounded-3xl border-2 border-rose-300/70 bg-white/85 p-7 shadow-2xl backdrop-blur dark:border-rose-500/40 dark:bg-slate-900/85">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30">
            <ShieldCheck className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">
            {pinBlocked ? t.adminPin.title : "Access Denied"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {pinBlocked
              ? t.adminPin.enterPin
              : "You don't have permission to access the admin panel."}
          </p>
          <Button
            asChild
            className="mt-5 h-12 w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-base font-bold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500"
          >
            <Link href="/admin-login">Go to Admin Login</Link>
          </Button>
        </div>
      </div>
    )
  }

  const sidebarBody = (mini: boolean) => (
    <div className="flex h-full flex-col">
      <div className={`flex items-center gap-3 px-4 pb-4 pt-5 ${mini ? "justify-center px-2" : ""}`}>
        <ZamzamLogo size="sm" showText={false} />
        {!mini && (
          <div className="min-w-0">
            <p className="truncate bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 bg-clip-text text-base font-extrabold tracking-tight text-transparent dark:from-indigo-300 dark:via-violet-300 dark:to-cyan-300">
              Zamzam Admin
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Admin">
        {adminNavGroups.map((group) => (
          <div key={group.label}>
            {!mini && (
              <p className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = isActive(item.href)
                const accent = ADMIN_ACCENTS[item.accent]
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    data-active={active}
                    aria-current={active ? "page" : undefined}
                    title={mini ? item.title : undefined}
                    className={`adm-nav-link flex min-h-11 items-center gap-3 rounded-2xl px-2.5 py-2 text-sm ${
                      mini ? "justify-center px-0" : ""
                    } ${
                      active
                        ? "font-bold"
                        : "font-medium text-slate-600 hover:bg-indigo-500/10 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active ? accent.chip : `${accent.soft} ${accent.text}`
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden />
                    </span>
                    {!mini && (
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{item.title}</span>
                        <span className="block truncate text-[11px] font-normal text-slate-400 dark:text-slate-500">
                          {item.description}
                        </span>
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200/80 p-3 dark:border-slate-800">
        <button
          type="button"
          onClick={handleAdminLogout}
          className={`flex min-h-11 w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400 ${
            mini ? "justify-center px-0" : ""
          }`}
          aria-label="Logout"
          title={mini ? "Logout" : undefined}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10">
            <LogOut className="h-[18px] w-[18px]" aria-hidden />
          </span>
          {!mini && "Logout"}
        </button>
      </div>
    </div>
  )

  return (
    <div className="admin-shell flex min-h-screen w-full">
      {/* Desktop sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-e border-slate-200/80 bg-white/70 backdrop-blur-xl transition-[width] duration-300 dark:border-slate-800 dark:bg-slate-950/60 lg:block ${
          collapsed ? "w-[76px]" : "w-[272px]"
        }`}
      >
        {sidebarBody(collapsed)}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="adm-pop absolute inset-y-0 start-0 w-[288px] max-w-[86vw] border-e border-slate-200 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute end-3 top-4 flex h-11 w-11 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            {sidebarBody(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/65 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/55">
          <div className="mx-auto flex h-[68px] w-full max-w-[1440px] items-center gap-2.5 px-4 md:px-6">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white/80 text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white/80 text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 lg:flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-5 w-5" aria-hidden />
              ) : (
                <PanelLeftClose className="h-5 w-5" aria-hidden />
              )}
            </button>

            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-indigo-600 dark:text-indigo-400">
                zamzaminvest.com · Admin
              </p>
              <h1 className="truncate text-lg font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">
                {currentPage?.title ?? "Admin Panel"}
              </h1>
            </div>

            <div className="ms-auto flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPaletteOpen(true)
                  setPaletteQuery("")
                  setPaletteIndex(0)
                }}
                className="flex h-11 items-center gap-2.5 rounded-2xl border-2 border-slate-200 bg-white/85 px-3.5 text-sm text-slate-500 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-400 dark:hover:text-indigo-300"
                aria-label="Search admin pages (Ctrl K)"
              >
                <Search className="h-4.5 w-4.5 h-[18px] w-[18px]" aria-hidden />
                <span className="hidden md:inline">Search pages…</span>
                <kbd className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400 md:inline">
                  Ctrl K
                </kbd>
              </button>
              <ThemeToggle />
              <div className="hidden items-center gap-2.5 rounded-2xl border border-slate-200 bg-white/85 py-1.5 pe-4 ps-1.5 dark:border-slate-700 dark:bg-slate-900/70 sm:flex">
                <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-extrabold uppercase text-white">
                  {(user.email ?? "A").charAt(0)}
                  <span className="adm-live-dot absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Authorized admin
                  </span>
                  <span className="block max-w-[180px] truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                    {user.email}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 md:px-6 md:py-7">
          {pinHas === false ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-amber-300/80 bg-amber-500/10 px-5 py-4 text-sm font-medium text-amber-900 dark:border-amber-500/40 dark:text-amber-200">
              <span>
                {t.adminPin.noPinTitle} — {t.adminPin.noPinDescription}
              </span>
              <Button
                asChild
                size="sm"
                className="h-11 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 font-bold text-white shadow-lg shadow-amber-500/30 hover:from-amber-400 hover:to-orange-500"
              >
                <Link href="/admin/settings">{t.adminPin.setPin}</Link>
              </Button>
            </div>
          ) : null}
          <div key={pathname} className="adm-page">
            {children}
          </div>
        </main>
      </div>

      {/* Command palette */}
      {paletteOpen && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[10vh]" role="dialog" aria-modal="true" aria-label="Search admin pages">
          <button
            type="button"
            aria-label="Close search"
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="adm-pop relative w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center gap-3 border-b border-slate-200 px-5 dark:border-slate-800">
              <Search className="h-5 w-5 shrink-0 text-indigo-500" aria-hidden />
              <input
                ref={paletteInputRef}
                value={paletteQuery}
                onChange={(e) => {
                  setPaletteQuery(e.target.value)
                  setPaletteIndex(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault()
                    setPaletteIndex((i) => Math.min(i + 1, paletteResults.length - 1))
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault()
                    setPaletteIndex((i) => Math.max(i - 1, 0))
                  } else if (e.key === "Enter") {
                    const target = paletteResults[paletteIndex]
                    if (target) {
                      setPaletteOpen(false)
                      router.push(target.href)
                    }
                  }
                }}
                placeholder="Go to a page… deposits, users, chats"
                aria-label="Search admin pages"
                className="h-14 w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
                style={{ border: "none", boxShadow: "none", minHeight: 0 }}
              />
              <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800">
                ESC
              </kbd>
            </div>
            <div className="max-h-[52vh] overflow-y-auto p-2.5">
              {paletteResults.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-slate-500">No page matches “{paletteQuery}”.</p>
              ) : (
                paletteResults.map((item, i) => {
                  const Icon = item.icon
                  const accent = ADMIN_ACCENTS[item.accent]
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onMouseEnter={() => setPaletteIndex(i)}
                      onClick={() => {
                        setPaletteOpen(false)
                        router.push(item.href)
                      }}
                      className={`flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start transition ${
                        i === paletteIndex ? "bg-indigo-500/12 bg-indigo-500/10" : ""
                      }`}
                    >
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent.chip}`}>
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          {item.description}
                        </span>
                      </span>
                      {i === paletteIndex && <CornerDownLeft className="h-4 w-4 text-indigo-500" aria-hidden />}
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
