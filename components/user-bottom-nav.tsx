"use client"

/**
 * Zamzam Invest — mobile bottom tab bar (2026-12-04).
 * Gamca's feedback from the live mobile view: ALL user tabs were hidden
 * inside the top hamburger icon, so mobile users could not see them.
 * The four main tabs are now always visible at the bottom on phones,
 * with a "Menu" tab that opens the existing drawer for the rest
 * (Withdrawals, Referrals, Notifications, Guides, Settings).
 *
 * Only rendered inside UserTopbar, which AppShell mounts on signed-in
 * user routes only — never on the public homepage or admin pages.
 * Hidden at lg and up, where the labeled desktop sidebar takes over.
 * Respects the phone safe-area; page content clears it via the extra
 * bottom padding on the user <main> in AppShell.
 */
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowDownToLine, LayoutDashboard, Menu, TrendingUp, Wallet, type LucideIcon } from "lucide-react"

import { useZamzamLanguage } from "@/components/zamzam-language-provider"

interface BottomTab {
  href: string
  label: string
  icon: LucideIcon
}

export function UserBottomNav({ onMenuClick, menuOpen = false }: { onMenuClick: () => void; menuOpen?: boolean }) {
  const pathname = usePathname()
  const { t } = useZamzamLanguage()

  const tabs: BottomTab[] = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/wallet", label: t.nav.wallet, icon: Wallet },
    { href: "/deposit", label: t.nav.deposit, icon: ArrowDownToLine },
    { href: "/invest", label: t.nav.invest, icon: TrendingUp },
  ]

  return (
    <nav
      aria-label={t.user.menu}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#C9A227]/40 bg-white pb-[env(safe-area-inset-bottom)] text-black dark:border-[#C9A227]/25 dark:bg-[#0B2E26] dark:text-white max-lg:block lg:hidden"
    >
      <div className="grid grid-cols-5">
        {tabs.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`)
          const Icon = tab.icon
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-2 transition-colors ${
                active ? "text-[#b98a2f] dark:text-[#E8C15A]" : "text-black/60 hover:text-black dark:text-white/70 dark:hover:text-white"
              }`}
            >
              {active ? <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-[#C9A227]" /> : null}
              <Icon className="h-5 w-5 shrink-0" />
              <span className="max-w-full truncate text-[10px] font-medium leading-tight">{tab.label}</span>
            </Link>
          )
        })}
        <button
          type="button"
          onClick={onMenuClick}
          aria-label={t.user.menu}
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? "account-mobile-menu" : undefined}
          className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-2 text-black/60 transition-colors hover:text-black dark:text-white/70 dark:hover:text-white"
        >
          <Menu className="h-5 w-5 shrink-0" />
          <span className="max-w-full truncate text-[10px] font-medium leading-tight">{t.user.menu}</span>
        </button>
      </div>
    </nav>
  )
}
