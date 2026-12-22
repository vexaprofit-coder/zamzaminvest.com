import type { Metadata } from "next"
import Link from "next/link"
import { Building2, Clock, Gem, Globe2, LineChart, Lock, ShieldCheck, Smartphone, TrendingUp } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ZAMZAM_BRAND, ZAMZAM_CONTACT, ZAMZAM_REFERENCE_SITES } from "@/lib/zamzam-config"
import { publicMetadata } from "@/lib/seo"

export const metadata: Metadata = publicMetadata(
  "/about",
  "About Zamzam Invest | Zamzam Brothers, Dubai",
  "Find out what Zamzam Invest is, how its pooled investment differs from other Zamzam Brothers businesses, and where to read the plan terms.",
)

const BUSINESSES = [
  {
    icon: Building2,
    name: "Property",
    text: "Dubai real estate with Zamzam Properties — luxury apartments, villas, townhouses and off-plan projects across Dubai Marina, Downtown Dubai, Business Bay, Palm Jumeirah and JVC.",
    url: ZAMZAM_REFERENCE_SITES.property,
  },
  {
    icon: Smartphone,
    name: "Mobile & Electronics Trading",
    text: "Bulk mobile and electronics trading with Zamzam Electronics, Dubai — smartphones, laptops, TVs, gaming and home appliances from Samsung, Apple, Sony and LG.",
    url: ZAMZAM_REFERENCE_SITES.electronics,
  },
  {
    icon: LineChart,
    name: "Trading",
    text: "A diversified trading pool managed by the Zamzam team across the group's trading lines. Same 60-day lock and daily credit as the other pool categories.",
    url: ZAMZAM_REFERENCE_SITES.electronics,
  },
  {
    icon: Gem,
    name: "Perfumes",
    text: "Zamzam Perfumes — Gazal, Excellence, Desert Wood, Crystal Leaf and the Opal range. Fragrance trading and retail with the ZamZam Brothers brand.",
    url: ZAMZAM_REFERENCE_SITES.perfumes,
  },
]

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-600 dark:text-emerald-400">
          {ZAMZAM_BRAND.operator} · Dubai
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">About{" "}{ZAMZAM_BRAND.name}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          {ZAMZAM_BRAND.tagline}. One investment in Zamzam Invest overall — the company allocates your money
          across its Dubai businesses and pays you daily for 60 days.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border border-border/70 bg-card/85">
          <CardContent className="p-5">
            <TrendingUp className="h-6 w-6 text-emerald-500" />
            <p className="mt-3 font-semibold">60–120% target in 60 days</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Expected / target return of 60–120% in total over 60 days depending on your tier — about 1.00% to 2.00%
              per day. A target, never a guarantee.
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/85">
          <CardContent className="p-5">
            <Clock className="h-6 w-6 text-emerald-500" />
            <p className="mt-3 font-semibold">Daily profit, day-60 capital</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Daily profit is credited every day. Capital is locked for 60 days and returned on day 60.
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border/70 bg-card/85">
          <CardContent className="p-5">
            <Lock className="h-6 w-6 text-emerald-500" />
            <p className="mt-3 font-semibold">USDT only</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Deposits and withdrawals in USDT. Minimum investment 100 USDT.
            </p>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="text-2xl font-bold tracking-tight">The businesses your money works in</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          These are allocation areas for the pooled plan — not separate products. You invest once in Zamzam Invest
          overall.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {BUSINESSES.map((b) => (
            <Card key={b.name} className="border border-border/70 bg-card/85">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <b.icon className="h-5 w-5 text-emerald-500" />
                  {b.name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">{b.text}</p>
                {/* External sister-site link removed 2026-12-04 (Gamca: no
                    off-site links for now) — shown as plain text. */}
                <p className="mt-3 text-xs font-medium text-muted-foreground">
                  {b.url.replace("https://", "").replace("http://", "").replace(/\/$/, "")}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Card className="border border-teal-500/25 bg-teal-500/5">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-teal-500" />
            <div>
              <p className="font-semibold">Dual Nationality / Citizenship — a service, not a profit pool</p>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Second passport and citizenship-by-investment guidance with Zamzam Citizenship — Vanuatu from
                $130,000 (single) / $170,000 (family of 4), plus Dominica, St Kitts &amp; Nevis, Turkey, Portugal
                and Antigua &amp; Barbuda. Book a consultation first.
              </p>
            </div>
          </div>
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/contact">Consult / Apply</Link>
          </Button>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardContent className="space-y-3 p-5 sm:p-6">
          <p className="flex items-center gap-2 font-semibold">
            <Globe2 className="h-5 w-5 text-emerald-500" /> Who we serve
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Priority to investors in the Gulf — UAE, Saudi Arabia, Qatar, Kuwait, Oman and Bahrain — and open to
            investors worldwide. The platform is available in English, اردو and العربية.
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Office (per zamzam-properties.com):{" "}{ZAMZAM_CONTACT.propertyOffice}.
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Questions? Email us at{" "}
            <a href="mailto:support@zamzaminvest.com" dir="ltr" className="font-semibold text-emerald-600 underline underline-offset-4 dark:text-emerald-400">
              support@zamzaminvest.com
            </a>{" "}
            or use the <Link href="/contact" className="underline underline-offset-4">contact form</Link>.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
              <Link href="/invest">Start investing</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/risk-disclosure">Read the risk disclosure</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
