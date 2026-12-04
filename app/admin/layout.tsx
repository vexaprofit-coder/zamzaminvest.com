"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { isAdminPinVerified } from "@/lib/auth"
import { getFirebaseAuth } from "@/lib/firebase"
import { Sidebar, SidebarContent, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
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
  MoonStar,
  Settings,
} from "lucide-react"
import Link from "next/link"
import { ZamzamLogo } from "@/components/zamzam-logo"

const adminMenuItems = [
  {
    title: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    description: "Overview and statistics",
  },
  {
    title: "Analytics",
    href: "/admin/analytics",
    icon: BarChart3,
    description: "Daily activity and trends",
  },
  {
    title: "Users",
    href: "/admin/users",
    icon: Users,
    description: "View user accounts",
  },
  {
    title: "Deposits",
    href: "/admin/deposits",
    icon: DollarSign,
    description: "Approve deposits",
  },
  {
    title: "Withdrawals",
    href: "/admin/withdrawals",
    icon: ArrowUpDown,
    description: "Process withdrawals",
  },
  {
    title: "Payments",
    href: "/admin/payments",
    icon: CreditCard,
    description: "Wallet addresses",
  },
  {
    title: "Products",
    href: "/admin/products",
    icon: Briefcase,
    description: "Manage investment products",
  },
  {
    title: "Investments",
    href: "/admin/investments",
    icon: CheckSquare,
    description: "User investment activity",
  },
  {
    title: "Referrals",
    href: "/admin/referrals",
    icon: Share2,
    description: "Referral activity",
  },
  {
    title: "Chats",
    href: "/admin/chats",
    icon: MessageCircle,
    description: "User assistant chats",
  },
  {
    title: "Announcements",
    href: "/admin/announcements",
    icon: Bell,
    description: "Send news to users",
  },
  {
    title: "Emails",
    href: "/admin/emails",
    icon: Mail,
    description: "Run reactivation campaigns",
  },
  {
    title: "Settings",
    href: "/admin/settings",
    icon: Settings,
    description: "Deposit settings and programme",
  },
]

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

  useEffect(() => {
    const checkAdminAccess = async () => {
      try {
        if (loading) {
          return
        }

        if (!user) {
          router.replace("/admin-login")
          return
        }

        if (user.role !== "admin") {
          router.replace("/dashboard")
          return
        }

        // PIN gate: a signed-in admin session alone is not enough — the
        // PIN must have been verified in this browser session (12h).
        const uid = user.uid || user.id || ""
        if (!isAdminPinVerified(uid)) {
          setPinBlocked(true)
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
        await signOut().catch(() => undefined)
        router.replace("/admin-login")
      } finally {
        setCheckingAccess(false)
      }
    }

    checkAdminAccess()
  }, [loading, router, signOut, user])

  const handleAdminLogout = async () => {
    await signOut().catch(() => undefined)
    router.replace("/admin-login")
  }

  if (loading || checkingAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-b-2 border-emerald-400"></div>
          <p className="text-sm text-slate-500 dark:text-slate-400">Checking admin access...</p>
        </div>
      </div>
    )
  }

  if (pinBlocked || !user || user.role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <Card className="w-full max-w-md border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400">
              {pinBlocked ? t.adminPin.title : "Access Denied"}
            </CardTitle>
            <CardDescription className="text-slate-500 dark:text-slate-400">
              {pinBlocked
                ? t.adminPin.enterPin
                : "You don't have permission to access the admin panel."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/admin-login">Go to Admin Login</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <Sidebar className="border-r border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur">
          <SidebarContent>
            <div className="flex h-full flex-col p-4">
              <div className="mb-6 flex items-center space-x-3">
                <ZamzamLogo size="sm" showText={false} />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Zamzam Invest</h2>
                  <Badge variant="secondary" className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300">
                    {user.email}
                  </Badge>
                </div>
              </div>

              <ScrollArea className="h-[calc(100vh-220px)]">
                <nav className="space-y-1">
                  {adminMenuItems.map((item) => {
                    const Icon = item.icon
                    const isActive =
                      item.href === "/admin"
                        ? pathname === "/admin"
                        : pathname === item.href || pathname.startsWith(`${item.href}/`)
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center space-x-3 rounded-2xl px-3 py-3 text-sm transition-colors ${
                          isActive
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <div className="flex-1">
                          <div className="font-medium">{item.title}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-500">{item.description}</div>
                        </div>
                      </Link>
                    )
                  })}
                </nav>
              </ScrollArea>

              <Separator className="my-4 bg-slate-200 dark:bg-slate-800" />

              <Button
                variant="ghost"
                className="mt-auto w-full justify-start text-red-600 dark:text-red-400 hover:bg-red-500/10 hover:text-red-300"
                onClick={handleAdminLogout}
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </SidebarContent>
        </Sidebar>

        <main className="flex-1 overflow-auto bg-white dark:bg-[radial-gradient(circle_at_top,_rgba(20,184,166,0.08),_transparent_35%),linear-gradient(180deg,#020617,#0f172a)]">
          <div className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 px-4 py-3 backdrop-blur md:px-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <SidebarTrigger className="h-9 w-9 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white md:hidden" />
                <div>
                  <p className="text-xs uppercase tracking-[0.22em] text-emerald-600 dark:text-emerald-400">zamzaminvest.com</p>
                  <h1 className="text-base font-semibold text-slate-900 dark:text-white md:text-lg">Admin Panel</h1>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 px-3 py-2">
                <MoonStar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <div className="hidden sm:block">
                  <p className="text-xs text-slate-600 dark:text-slate-500">Authorized as</p>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{user.email}</p>
                </div>
              </div>
            </div>
          </div>
          <div className="p-4 md:p-6">
            {pinHas === false ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
                <span>{t.adminPin.noPinTitle} — {t.adminPin.noPinDescription}</span>
                <Button asChild size="sm">
                  <Link href="/admin/settings">{t.adminPin.setPin}</Link>
                </Button>
              </div>
            ) : null}
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  )
}
