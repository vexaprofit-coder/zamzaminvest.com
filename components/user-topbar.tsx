"use client"

/**
 * Zamzam Invest — logged-in top bar (2026-12-04).
 * Replaces the public homepage navbar on signed-in user pages: logo,
 * language switcher, notifications bell and the user menu (avatar dropdown
 * with logout). On mobile the bottom tab bar's "Menu" tab opens the labeled
 * sidebar as a drawer. Dark green + gold, matching the brand header.
 */
import { useEffect, useState } from "react"
import Link from "next/link"
import { X } from "lucide-react"

import { ZamzamLogo } from "@/components/zamzam-logo"
import { ZamzamLanguageSwitcher, useZamzamLanguage } from "@/components/zamzam-language-provider"
import { NotificationBell } from "@/components/user-notifications"
import { ThemeToggle } from "@/components/theme-toggle"
import { UserNav } from "@/components/user-nav"
import { UserSidebar } from "@/components/user-sidebar"
import { UserBottomNav } from "@/components/user-bottom-nav"

export function UserTopbar() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { t } = useZamzamLanguage()

  // Escape closes the mobile drawer (2026-12-04: previously only the
  // overlay tap, the X button or a link tap could close it).
  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [drawerOpen])

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-[#C9A227]/40 bg-white text-black dark:border-[#C9A227]/25 dark:bg-[#0B2E26] dark:text-white">
        <div className="flex h-16 items-center gap-2 px-3 sm:px-4">
          {/* No hamburger here (audit item H-2): the mobile bottom tab
              bar's "Menu" tab is the ONE menu control on account pages —
              a second hamburger in this bar opened the same drawer. On
              desktop the labeled sidebar is always visible, so no menu
              control is needed there either. */}
          <Link href="/" className="flex min-w-0 items-center" aria-label="Zamzam Invest — Home">
            {/* Wordmark hidden below 340px: at very small widths the logo
                mark + bell + avatar already fill the bar, and the text
                would push them off-screen. */}
            <ZamzamLogo size="sm" showText={true} variant="colored" textClassName="hidden min-[340px]:flex" />
          </Link>
          <div className="flex-1" />
          <div className="hidden sm:block">
            <ZamzamLanguageSwitcher />
          </div>
          <ThemeToggle />
          <NotificationBell />
          <UserNav />
        </div>
      </header>

      {/* Mobile bottom tab bar: the four main tabs are always visible on
          phones (2026-12-04: they used to hide inside the hamburger). */}
      <UserBottomNav onMenuClick={() => setDrawerOpen(true)} menuOpen={drawerOpen} />

      {drawerOpen ? (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label={t.user.menu}>
          <button
            type="button"
            aria-label={t.user.closeMenu}
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-black/60"
          />
          <div id="account-mobile-menu" className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col shadow-2xl">
            <div className="flex h-full min-h-0 flex-col">
              <UserSidebar onNavigate={() => setDrawerOpen(false)} inDrawer />
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label={t.user.closeMenu}
              className="absolute end-3 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/5 p-0 text-black hover:bg-black/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}
