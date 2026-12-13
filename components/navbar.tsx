"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { BarChart3, LogOut, Menu, Settings, TrendingUp, Users, Wallet, X } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { NotificationBell } from "@/components/user-notifications"
import { ZamzamLogo } from "@/components/zamzam-logo"
import { UserNav } from "@/components/user-nav"
import { ZamzamLanguageSwitcher, useZamzamLanguage } from "@/components/zamzam-language-provider"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"

const GOLD_BUTTON =
  "bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const pathname = usePathname()
  const { user, signOut, loggingOut, loading } = useAuth()
  const { t } = useZamzamLanguage()

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  // Escape closes the mobile menu (audit item H-3).
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false)
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [isOpen])

  const closeMenu = () => setIsOpen(false)
  const isActive = (path: string) => pathname === path

  // Same-to-same as the design preview: anchor links to the homepage sections.
  const previewLinks = [
    { href: "/#businesses", label: t.nav.businesses },
    { href: "/#how-it-works", label: t.nav.howItWorks },
    { href: "/#earnings", label: t.nav.earnings },
    { href: "/#faq", label: t.nav.faq },
    { href: "/video-guides", label: t.nav.videoGuides },
  ]

  const publicLinks = [
    { href: "/", label: t.nav.home },
    { href: "/invest", label: t.nav.invest },
    { href: "/market-guides", label: t.nav.writtenGuides },
    { href: "/video-guides", label: t.nav.videoGuides },
    { href: "/about", label: t.nav.about },
    { href: "/contact", label: t.nav.contact },
  ]

  const authedLinks = [
    { href: "/dashboard", label: t.nav.dashboard, icon: BarChart3 },
    { href: "/invest", label: t.nav.invest, icon: TrendingUp },
    { href: "/wallet", label: t.nav.wallet, icon: Wallet },
    { href: "/referrals", label: t.nav.referrals, icon: Users },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ]

  // Mobile menu (audit item H-3): "Invest" was listed twice for signed-in
  // users — once in publicLinks and once in authedLinks. Drop the public
  // copy when the authed copy exists.
  const mobilePublicLinks = publicLinks.filter(
    (l) => l.href !== "/" && !(user && authedLinks.some((a) => a.href === l.href)),
  )

  // The mobile menu renders previewLinks above mobilePublicLinks, and
  // "/video-guides" is in both lists — it showed twice. Drop preview
  // entries that already appear in the main public list so each link
  // appears once (desktop nav keeps the full previewLinks list).
  const mobilePreviewLinks = previewLinks.filter(
    (l) => !mobilePublicLinks.some((m) => m.href === l.href),
  )

  const handleLogout = async () => {
    try {
      closeMenu()
      await signOut()
    } catch (error) {
      console.error("Logout error:", error)
    }
  }

  // NO logo-only loading branch (audit item H-1): the header used to
  // paint just the logo while auth loaded, with the theme / language /
  // bell / avatar controls popping in seconds later. The full header —
  // logo, language switcher, theme toggle, menu button — now renders
  // immediately; only the auth-dependent slot shows a same-size
  // placeholder until auth resolves.
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b border-[#C9A227]/40 bg-white text-black transition-all dark:border-[#C9A227]/25 dark:bg-[#0B2E26] dark:text-white ${
        scrolled ? "shadow-lg shadow-black/10 dark:shadow-black/30" : ""
      }`}
    >
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-1.5 px-3 sm:h-20 sm:gap-2 sm:px-4">
        <Link href="/" aria-label="Zamzam Invest — Home">
          <ZamzamLogo size="sm" showText={true} variant="colored" textClassName="hidden min-[480px]:flex" />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {previewLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full px-3 py-2 text-sm font-medium text-black/80 transition-colors hover:bg-black/5 hover:text-black dark:text-white/90 dark:hover:bg-white/10 dark:hover:text-white"
            >
              {link.label}
            </Link>
          ))}
          {user ? (
            <Link
              href="/dashboard"
              className={`rounded-full px-3 py-2 text-sm font-medium transition-colors ${
                isActive("/dashboard") ? "bg-black/5 text-black dark:bg-white/10 dark:text-white" : "text-black/80 hover:bg-black/5 hover:text-black dark:text-white/90 dark:hover:bg-white/10 dark:hover:text-white"
              }`}
            >
              {t.nav.dashboard}
            </Link>
          ) : null}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden md:block">
            <ZamzamLanguageSwitcher />
          </div>
          <ThemeToggle />
          {loading ? (
            <span aria-hidden="true" className="h-11 w-11 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />
          ) : user ? (
            <>
              <NotificationBell />
              <UserNav />
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                disabled={loggingOut}
                className="hidden text-black/80 hover:bg-black/5 hover:text-black dark:text-white/90 dark:hover:bg-white/10 dark:hover:text-white lg:inline-flex"
              >
                <LogOut className="mr-2 h-4 w-4" />
                {t.nav.logout}
              </Button>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button size="sm" asChild className={GOLD_BUTTON}>
                <Link href="/invest">{t.hero.ctaInvest}</Link>
              </Button>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 shrink-0 text-black hover:bg-black/5 hover:text-black dark:text-white dark:hover:bg-white/10 dark:hover:text-white lg:hidden"
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Menu"
            aria-expanded={isOpen}
            aria-controls={isOpen ? "public-mobile-menu" : undefined}
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {isOpen ? (
        <div id="public-mobile-menu" className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t border-black/10 bg-white px-4 pb-6 pt-3 dark:border-white/10 dark:bg-[#0B2E26] sm:max-h-[calc(100dvh-5rem)] lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {mobilePreviewLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={closeMenu}
                className="flex min-h-11 items-center rounded-xl px-3 py-2.5 text-sm font-medium text-black/80 hover:bg-black/5 hover:text-black dark:text-white/90 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {link.label}
              </Link>
            ))}
            {mobilePublicLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={closeMenu}
                className={`flex min-h-11 items-center rounded-xl px-3 py-2.5 text-sm font-medium ${
                  isActive(link.href) ? "bg-black/5 text-black dark:bg-white/10 dark:text-white" : "text-black/80 hover:bg-black/5 hover:text-black dark:text-white/90 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            ))}
            {user
              ? authedLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={closeMenu}
                    className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      isActive(link.href) ? "bg-black/5 text-black dark:bg-white/10 dark:text-white" : "text-black/80 hover:bg-black/5 hover:text-black dark:text-white/90 dark:hover:bg-white/10 dark:hover:text-white"
                    }`}
                  >
                    <link.icon className="h-4 w-4" />
                    {link.label}
                  </Link>
                ))
              : null}
          </nav>
          <div className="mt-4 grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <ZamzamLanguageSwitcher />
              <ThemeToggle />
            </div>
            {loading ? null : user ? (
              <Button variant="outline" size="sm" onClick={handleLogout} disabled={loggingOut} className="min-h-11 border-black/30 bg-transparent text-black hover:bg-black/5 hover:text-black dark:border-white/30 dark:text-white dark:hover:bg-white/10 dark:hover:text-white">
                <LogOut className="mr-2 h-4 w-4" />
                {t.nav.logout}
              </Button>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild className="min-h-11 border-black/30 bg-transparent text-black hover:bg-black/5 hover:text-black dark:border-white/30 dark:text-white dark:hover:bg-white/10 dark:hover:text-white">
                  <Link href="/login">{t.nav.login}</Link>
                </Button>
                <Button size="sm" asChild className={`${GOLD_BUTTON} min-h-11`}>
                  <Link href="/invest">{t.hero.ctaInvest}</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  )
}
