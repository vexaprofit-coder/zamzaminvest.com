import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, BookOpen, Building2, Gem, LineChart, ShieldAlert, ShieldCheck, Smartphone } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ZAMZAM_INVESTMENT_PRODUCTS, calculateZamzamProfit } from "@/lib/zamzam-investment-data"
import { ZAMZAM_RISK_WARNING } from "@/lib/zamzam-config"

export const metadata: Metadata = {
  title: "Guides - Zamzam Invest | Pooled Investing, Property, Electronics, Perfumes, Citizenship",
  description:
    "Read the Zamzam Invest guides before you invest: how pooled investing works, what the Property, Mobile & Electronics Trading, Trading and Perfumes businesses do, and how the Citizenship service works.",
  keywords: "zamzam invest guide, pooled investing guide, dubai property investment, electronics trading, zamzam perfumes, citizenship by investment",
}

const GUIDE_ICONS: Record<string, typeof Building2> = {
  property: Building2,
  "mobile-electronics": Smartphone,
  trading: LineChart,
  perfumes: Gem,
  citizenship: ShieldCheck,
}

const POOLED_GUIDE_STEPS = [
  {
    title: "1. You invest once — 100 to 1,000,000 USDT",
    text: "There is no project picker and no duration picker. One pooled investment in Zamzam Invest overall, fixed at 60 days, in USDT only.",
  },
  {
    title: "2. Zamzam allocates across its businesses",
    text: "The company allocates pooled money across Property, Mobile & Electronics Trading, Trading and Perfumes. The allocation is the company's decision — your return does not depend on which single business performs best.",
  },
  {
    title: "3. Daily profit is credited daily",
    text: "The expected / target return depends on your tier: Starter 15%, Growth 20%, Premium 25%, Elite 30% in total over 60 days — about 0.25% to 0.50% per day. Daily profit is credited to your earning wallet every day.",
  },
  {
    title: "4. Capital returns on day 60",
    text: "Invested capital is locked for 60 days. On day 60 you receive your capital back plus the profit earned. Daily profit can be withdrawn under the withdrawal rules while the plan runs.",
  },
  {
    title: "5. What it is not",
    text: "It is not a guaranteed return, not a bank deposit, and not a way to pick one business. Citizenship is a separate service, not part of the 60-day pool. Referral bonuses pay 5% / 2% / 1% of your referrals' profit (levels 1–3), credited daily with their daily profit.",
  },
]

export default function MarketGuidesPage() {
  const poolGuides = ZAMZAM_INVESTMENT_PRODUCTS.filter((p) => p.investmentModel === "pool")
  const citizenship = ZAMZAM_INVESTMENT_PRODUCTS.find((p) => p.id === "citizenship")

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8">
      <div className="text-center">
        <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <BookOpen className="me-1 h-3.5 w-3.5" /> Zamzam Invest Guides
        </Badge>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Guides — read before you invest</h1>
        <p className="mx-auto mt-3 max-w-2xl leading-relaxed text-muted-foreground">
          How pooled investing works, what each Zamzam business does, and how the Citizenship service differs from
          the 60-day plan.
        </p>
      </div>

      {/* Pooled investing guide */}
      <Card className="overflow-hidden border border-emerald-500/25 bg-card/85">
        <CardHeader className="border-b border-border/60 bg-emerald-500/5">
          <CardTitle className="text-xl">The pooled investing guide</CardTitle>
          <CardDescription>One investment, sixty days, daily profit — the whole model in five steps.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 p-5 sm:p-6">
          {POOLED_GUIDE_STEPS.map((step) => (
            <div key={step.title} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {step.title.charAt(0)}
              </span>
              <div>
                <p className="font-semibold">{step.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            </div>
          ))}
          <div className="grid gap-3 sm:grid-cols-3">
            {[100, 1000, 10000].map((amount) => {
              const p = calculateZamzamProfit(amount)
              return (
                <div key={amount} className="rounded-2xl border border-border/70 bg-muted/30 p-4 text-center">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">${amount.toLocaleString()} invested</p>
                  <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    ${p.dailyProfit.toFixed(2)}/day
                  </p>
                  <p className="text-xs text-muted-foreground">
                    ${p.totalProfit.toFixed(2)} expected in 60 days · ${p.totalReturn.toFixed(2)} back
                  </p>
                </div>
              )
            })}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Illustrative only — returns of 15% to 30% are expected / target returns depending on your tier, not a guarantee.
          </p>
          <div className="flex justify-center">
            <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
              <Link href="/invest">
                Invest — pooled plan <ArrowRight className="ms-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Business explainers */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">The businesses, explained</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Where the company allocates pooled money. These are explainers, not separate investable products.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {poolGuides.map((product) => {
            const Icon = GUIDE_ICONS[product.id] ?? BookOpen
            return (
              <Card key={product.id} className="border border-border/70 bg-card/85">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow"
                      style={{ background: product.iconGradient ?? "linear-gradient(135deg, #047857, #059669, #14b8a6)" }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    {product.name}
                  </CardTitle>
                  <CardDescription className="leading-relaxed">{product.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5">
                    {product.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                        {h}
                      </li>
                    ))}
                  </ul>
                  {product.referenceUrl ? (
                    <a
                      href={product.referenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      {product.referenceUrl.replace("https://", "").replace("http://", "").replace(/\/$/, "")} →
                    </a>
                  ) : null}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Citizenship explainer */}
      {citizenship ? (
        <Card className="border border-teal-500/25 bg-teal-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <ShieldCheck className="h-5 w-5 text-teal-500" />
              {citizenship.name} — a service, not a profit pool
            </CardTitle>
            <CardDescription>{citizenship.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ul className="space-y-1.5">
              {citizenship.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" />
                  {h}
                </li>
              ))}
            </ul>
            <p className="text-sm font-medium text-teal-700 dark:text-teal-300">{citizenship.programmePriceNote}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild variant="outline" className="border-teal-500/40">
                <Link href="/contact">Consult / Apply</Link>
              </Button>
              <Button asChild variant="ghost">
                <a href={citizenship.referenceUrl} target="_blank" rel="noopener noreferrer">
                  zamzamcitizenship.com →
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Risk */}
      <Card className="border border-emerald-500/25 bg-emerald-500/5">
        <CardContent className="flex items-start gap-3 p-5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
          <div className="text-sm leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">Risk warning</p>
            <p className="mt-1">{ZAMZAM_RISK_WARNING.en}</p>
            <Link href="/risk-disclosure" className="mt-1 inline-block font-medium text-emerald-600 hover:underline dark:text-emerald-400">
              Read the full risk disclosure →
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
