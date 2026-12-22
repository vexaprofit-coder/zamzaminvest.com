"use client"


import Link from "next/link"

import { BookOpen, Clock, Lock, Shield, TrendingUp, Wallet } from "lucide-react"

import { ZamzamLogo } from "@/components/zamzam-logo"

import { useZamzamLanguage } from "@/components/zamzam-language-provider"

import { ZAMZAM_BRAND, ZAMZAM_CONTACT } from "@/lib/zamzam-config"


export function Footer() {

  const { t } = useZamzamLanguage()


  const platformLinks = [

    { href: "/invest", label: t.nav.invest },

    { href: "/dashboard", label: t.nav.dashboard },

    { href: "/wallet", label: t.nav.wallet },

    { href: "/deposit", label: t.nav.deposit },

    { href: "/referrals", label: t.nav.referrals },

    { href: "/market-guides", label: t.nav.writtenGuides },

  ]


  const companyLinks = [

    { href: "/about", label: t.nav.about },

    { href: "/zamzam-brothers", label: "Zamzam Brothers" },

    { href: "/investment-plan", label: t.nav.howItWorks },

    { href: "/iphone-draw", label: t.draw.footerLabel },

    { href: "/video-guides", label: t.nav.videoGuides },

    { href: "/help/sign-in", label: "Sign-in help" },

    { href: "/help/payment-status", label: "Payment status help" },

    { href: "/contact", label: t.nav.contact },

    { href: "/risk-disclosure", label: t.risk.title },

    { href: "/compliance", label: "Compliance" },

  ]


  const legalLinks = [

    { href: "/terms-of-service", label: "Terms of Service" },

    { href: "/privacy-policy", label: "Privacy Policy" },

    { href: "/risk-disclosure", label: t.risk.title },

  ]


  return (

    <footer className="border-t border-[#C9A227]/40 bg-white text-black dark:border-[#C9A227]/25 dark:bg-[#0B2E26] dark:text-white">

      <div className="container mx-auto px-4 py-10">

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.2fr_1fr_1fr_1fr]">

          <div className="space-y-4">

            <ZamzamLogo size="md" showText={true} variant="colored" />

            <p className="text-sm leading-relaxed text-black/70 dark:text-white/70">{t.footer.about}</p>

            <div className="flex flex-wrap gap-3 text-xs text-black/70 dark:text-white/70">

              <span className="flex items-center gap-1">

                <Shield className="h-4 w-4 text-[#E8C15A]" />

                USDT only

              </span>

              <span className="flex items-center gap-1">

                <Clock className="h-4 w-4 text-[#E8C15A]" />

                60-day pooled plan

              </span>

              <span className="flex items-center gap-1">

                <Lock className="h-4 w-4 text-[#E8C15A]" />

                Capital locked 60 days

              </span>

            </div>

            <p className="text-xs text-black/60 dark:text-white/60">{ZAMZAM_CONTACT.propertyOffice}</p>

            <p className="text-sm">

              <a href="mailto:support@zamzaminvest.com" dir="ltr" className="font-semibold text-[#b98a2f] underline underline-offset-4 hover:text-[#E8C15A]">

                support@zamzaminvest.com

              </a>

            </p>

          </div>


          <div>

            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-black dark:text-white">{t.footer.platform}</h3>

            <ul className="space-y-2.5">

              {platformLinks.map((link) => (

                <li key={link.href}>

                  <Link href={link.href} className="flex items-center gap-1.5 text-sm text-black/70 dark:text-white/70 hover:text-[#b98a2f] dark:hover:text-[#E8C15A]">

                    <TrendingUp className="h-3.5 w-3.5" />

                    {link.label}

                  </Link>

                </li>

              ))}

            </ul>

          </div>


          <div>

            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-black dark:text-white">{t.footer.company}</h3>

            <ul className="space-y-2.5">

              {companyLinks.map((link) => (

                <li key={link.href}>

                  <Link href={link.href} className="flex items-center gap-1.5 text-sm text-black/70 dark:text-white/70 hover:text-[#b98a2f] dark:hover:text-[#E8C15A]">

                    <BookOpen className="h-3.5 w-3.5" />

                    {link.label}

                  </Link>

                </li>

              ))}

            </ul>

          </div>


          <div>

            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-black dark:text-white">{t.footer.legal}</h3>

            <ul className="space-y-2.5">

              {legalLinks.map((link) => (

                <li key={link.href}>

                  <Link href={link.href} className="flex items-center gap-1.5 text-sm text-black/70 dark:text-white/70 hover:text-[#b98a2f] dark:hover:text-[#E8C15A]">

                    <Wallet className="h-3.5 w-3.5" />

                    {link.label}

                  </Link>

                </li>

              ))}

            </ul>

          </div>

        </div>


        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-black/10 pt-6 dark:border-white/10 text-xs text-black/60 dark:text-white/60 sm:flex-row">

          <p>
            {`© ${new Date().getFullYear()} ${ZAMZAM_BRAND.name}. ${t.footer.rights}`}
          </p>

          <p>{ZAMZAM_BRAND.domain} · {ZAMZAM_BRAND.operator}</p>

        </div>

      </div>

    </footer>

  )

}
