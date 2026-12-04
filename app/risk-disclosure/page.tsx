import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, Clock, DollarSign, FileText, Shield, TrendingDown } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ZAMZAM_RISK_WARNING } from "@/lib/zamzam-config"

export const metadata: Metadata = {
  title: "Risk Disclosure - Zamzam Invest",
  description:
    "Important risk disclosure for Zamzam Invest investors. Returns of 60% to 120% over 60 days (by tier) are expected / target returns, not a guarantee. Capital is locked for 60 days and at risk.",
  keywords: "investment risks, risk disclosure, zamzam invest risks, investment warnings, financial risk",
}

const SECTIONS = [
  {
    icon: TrendingDown,
    title: "No guaranteed returns",
    text: "Returns of 60% to 120% over 60 days depending on your tier are expected / target returns, not a guarantee. Actual returns may be lower, and there may be periods where no profit is credited. Zamzam Invest never promises a fixed or guaranteed profit.",
  },
  {
    icon: DollarSign,
    title: "You can lose your capital",
    text: "Investing involves risk, including the possible loss of some or all of your capital. Property, trading, electronics trading and retail businesses can all lose money. Only invest money you can afford to lose.",
  },
  {
    icon: Clock,
    title: "Capital is locked for 60 days",
    text: "Once you activate a pooled investment, your capital is locked for 60 days. You cannot withdraw the invested capital before day 60. Daily profit is credited daily, but the capital itself only returns on day 60.",
  },
  {
    icon: AlertTriangle,
    title: "Crypto and transfer risks",
    text: "Deposits and withdrawals use USDT. Sending USDT to a wrong address can result in permanent loss. Always use the wallet address shown on the Deposit page and double-check your own withdrawal address.",
  },
  {
    icon: Shield,
    title: "Platform and security risks",
    text: "Online accounts can be targeted by phishing, credential theft and other attacks. Use a strong, unique password, keep your login details private, and never share your password or one-time codes with anyone — including anyone claiming to be Zamzam support.",
  },
  {
    icon: FileText,
    title: "Your responsibility",
    text: "You are responsible for understanding the pooled plan, the 60-day lock, the withdrawal rules and the tax treatment of any returns in your own country. If you are unsure whether this product is suitable for you, seek independent financial advice before investing.",
  },
]

export default function RiskDisclosurePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-600 dark:text-emerald-400">
          Read before you invest
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Risk Disclosure</h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
          Please read this risk disclosure carefully before investing with Zamzam Invest. Understanding these risks is
          part of making an informed decision.
        </p>
      </div>

      <Card className="border border-emerald-500/30 bg-emerald-500/10">
        <CardContent className="flex items-start gap-3 p-5">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-emerald-500" />
          <p className="leading-relaxed text-muted-foreground">
            {/* No separate "Risk warning:" label here — ZAMZAM_RISK_WARNING
                already starts with "Risk warning:"; a label would duplicate it. */}
            {ZAMZAM_RISK_WARNING.en}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((section) => (
          <Card key={section.title} className="border border-border/70 bg-card/85">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <section.icon className="h-5 w-5 text-emerald-500" />
                {section.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">{section.text}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border border-border/70 bg-card/85">
        <CardContent className="space-y-3 p-5 sm:p-6">
          <p className="font-semibold">Key facts, in one place</p>
          <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-muted-foreground">
            <li>Minimum investment 100 USDT, maximum 1,000,000 USDT, USDT only.</li>
            <li>Expected / target return: 60% to 120% in total over 60 days depending on your tier (30% to 60% per month, about 1.00% to 2.00% per day) — not guaranteed.</li>
            <li>Daily profit is credited daily to your earning wallet.</li>
            <li>Capital is locked for 60 days and returned on day 60.</li>
            <li>Dual Nationality / Citizenship is a separate service, not part of the 60-day profit pool.</li>
            <li>Referral bonuses pay 5% / 2% / 1% of your referrals&apos; profit (levels 1–3), credited daily with their daily profit.</li>
          </ul>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
              <Link href="/invest">I understand — go to Invest</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/terms-of-service">Terms of Service</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
