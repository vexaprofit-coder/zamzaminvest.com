"use client"

/**
 * Zamzam Invest — logged-in sidebar (labeled nav).
 * Rebuilt 2026-12-04: the old sidebar was dead code (next-auth `useSession`,
 * which this Firebase app does not use, and its Dashboard link pointed to
 * "/"). Every item has an icon AND a text label, with an active state, so a
 * signed-in user always knows where they are. Used by the user shell in
 * AppShell (desktop) and inside the mobile drawer in UserTopbar.
 */
import Link from "next/link"
import { useEffect, useState } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { resolveAvatarSrc } from "@/lib/avatar"
import { usePathname, useRouter } from "next/navigation"
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  BookOpen,
  Briefcase,
  Headset,
  LayoutDashboard,
  LogOut,
  Settings,
  Smartphone,
  TrendingUp,
  Trophy,
  Users,
  Video,
  Wallet,
  Bell,
  type LucideIcon,
} from "lucide-react"

import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { ZamzamLogo } from "@/components/zamzam-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getUserInvestments } from "@/lib/investment-service"
import { getLevel, levelTotalInvested } from "@/lib/levels"
import { openSupportChat } from "@/components/investment-assistant-chat"
import { subscribeToChatThread } from "@/lib/chat-service"

export interface UserNavLink {
  href: string
  label: string
  icon: LucideIcon
}

export function useUserNavLinks(): UserNavLink[] {
  const { t } = useZamzamLanguage()
  return [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/wallet", label: t.nav.wallet, icon: Wallet },
    { href: "/deposit", label: t.nav.deposit, icon: ArrowDownToLine },
    { href: "/withdrawals", label: t.user.withdrawTitle, icon: ArrowUpFromLine },
    { href: "/invest", label: t.nav.invest, icon: TrendingUp },
    { href: "/investments", label: t.user.myInvestments, icon: Briefcase },
    { href: "/referrals", label: t.nav.referrals, icon: Users },
    { href: "/iphone-draw", label: t.nav.iphoneDraw, icon: Smartphone },
    { href: "/performance", label: t.nav.performance, icon: Trophy },
    { href: "/analytics", label: t.nav.analytics, icon: BarChart3 },
    { href: "/notifications", label: t.nav.notifications, icon: Bell },
    { href: "/guides", label: t.nav.writtenGuides, icon: BookOpen },
    { href: "/video-guides", label: t.nav.videoGuides, icon: Video },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ]
}

export function UserSidebar({ onNavigate, inDrawer = false }: { onNavigate?: () => void; inDrawer?: boolean }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()
  const { t } = useZamzamLanguage()
  const links = useUserNavLinks()
  // Preset avatar id lives on users/{uid} (`avatar` field), same pattern as
  // UserNav (2026-12-04, Task F) — so the drawer shows the picked preset too.
  const [avatar, setAvatar] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const [chatUnread, setChatUnread] = useState(0)
  const uid = user?.uid || user?.id

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    getUserInvestments(uid)
      .then((inv) => {
        if (!cancelled) setLevel(getLevel(levelTotalInvested(inv as { amount?: unknown; status?: string }[])).level)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [uid])

  useEffect(() => {
    if (!uid) return
    const db = getFirebaseFirestore()
    if (!db) return
    const unsub = onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        const a = snap.data()?.avatar
        setAvatar(typeof a === "string" ? a : null)
      },
      () => {},
    )
    return unsub
  }, [uid])

  // Unread support replies badge on the Contact Support entry.
  useEffect(() => {
    if (!uid) return
    const unsub = subscribeToChatThread(uid, (thread) => setChatUnread(thread?.unreadUser || 0))
    return unsub
  }, [uid])

  const handleLogout = async () => {
    try {
      // Auth context owns the single redirect to /login.
      await logout()
    } catch (error) {
      console.error("Logout error:", error)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-black dark:bg-[#0B2E26] dark:text-white">
      <div className="shrink-0 border-b border-black/10 px-4 py-4 dark:border-white/10">
        <Link href="/" onClick={onNavigate} aria-label="Zamzam Invest — Home">
          <ZamzamLogo size="sm" showText={true} variant="colored" />
        </Link>
      </div>

      {/* Language switcher REMOVED 2026-12-04 (audit item F): Gamca wants
          it ONLY in the top navbar. The theme toggle stays here under
          Appearance. */}
      <div className="flex shrink-0 items-center gap-3 border-b border-black/10 px-4 py-3 dark:border-white/10">
        <ThemeToggle />
        <span className="text-xs font-medium text-black/60 dark:text-white/60">{t.user.appearance}</span>
      </div>

      {/* min-h-0 is required: without it the flex-1 nav refuses to shrink
          below its content height, so the links overflow and the user
          card below is pushed off-screen (audit item H-4: Referrals
          clipped at 1920px, later links below the fold). In the mobile
          drawer the nav is NOT flex-1, so the user card follows the links
          directly instead of leaving a large empty gap in the middle. */}
      <nav
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4"
        aria-label="Account"
      >
        <ul className="space-y-1">
          {links.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
            const Icon = link.icon
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                    active
                      ? "border-s-2 border-[#E8C15A] bg-black/5 text-black dark:bg-white/10 dark:text-white"
                      : "text-black/70 hover:bg-black/5 hover:text-black dark:text-white/75 dark:hover:bg-white/5 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{link.label}</span>
                </Link>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => {
                onNavigate?.()
                openSupportChat()
              }}
              className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-medium text-black/70 transition-colors hover:bg-black/5 hover:text-black dark:text-white/75 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <Headset className="h-5 w-5 shrink-0" />
              <span className="flex-1">{t.nav.contactSupport}</span>
              {chatUnread > 0 ? (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C9A227] px-1 text-[11px] font-bold text-black">
                  {chatUnread}
                </span>
              ) : null}
            </button>
          </li>
        </ul>
      </nav>

      <div className="shrink-0 border-t border-black/10 p-3 dark:border-white/10">
        {user ? (
          <div className="mb-3 flex items-center gap-3 px-2 py-1">
            <Avatar className="h-9 w-9">
              <AvatarImage src={resolveAvatarSrc(user.photoURL, avatar)} alt={user.displayName || user.email || ""} />
              <AvatarFallback className="bg-[#E8C15A] text-sm font-bold text-black">
                {user.displayName?.charAt(0) || user.email?.charAt(0) || "U"}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.displayName || t.user.myAccount}</p>
              <p className="truncate text-xs text-black/60 dark:text-white/60">{user.email}</p>
              {level > 0 ? (
                <span className="mt-1 inline-block rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] px-2 py-0.5 text-[11px] font-bold text-black">
                  Level {level}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-black/70 transition-colors hover:bg-black/5 hover:text-black dark:text-white/75 dark:hover:bg-white/5 dark:hover:text-white"
        >
          <LogOut className="h-5 w-5 shrink-0" />
          <span>{t.nav.logout}</span>
        </button>
      </div>
    </div>
  )
}
