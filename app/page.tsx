"use client"

import Image from "next/image"
import Link from "next/link"
import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coins,
  Gem,
  Globe2,
  Landmark,
  LineChart,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  ZAMZAM_INVESTMENT_PRODUCTS,
  ZAMZAM_MAX_INVEST,
  ZAMZAM_MIN_INVEST,
  calculateZamzamProfit,
} from "@/lib/zamzam-investment-data"
import { ZAMZAM_BRAND, ZAMZAM_POOLED_MODEL } from "@/lib/zamzam-config"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"

const GOLD_BUTTON =
  "bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"

const formatUsd = (value: number) =>
  `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const ALLOCATION_ICONS: Record<string, typeof Building2> = {
  property: Building2,
  "mobile-electronics": Smartphone,
  trading: LineChart,
  perfumes: Gem,
  citizenship: ShieldCheck,
}

const EARNING_EXAMPLES = [100, 1000, 5000, 10000]
const EXAMPLE_DAYS = [1, 7, 15, 30, 45, 60]

export default function Home() {
  const { t } = useZamzamLanguage()
  const [calcAmount, setCalcAmount] = useState("1000")
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const calcValue = Number.parseFloat(calcAmount || "0")
  const calc = useMemo(
    () => calculateZamzamProfit(Number.isFinite(calcValue) ? calcValue : 0),
    [calcValue],
  )
  const calcValid = Number.isFinite(calcValue) && calcValue >= ZAMZAM_MIN_INVEST && calcValue <= ZAMZAM_MAX_INVEST
  const day30Profit = calcValid ? calc.totalProfit / 2 : 0

  const poolBusinesses = ZAMZAM_INVESTMENT_PRODUCTS.filter((p) => p.investmentModel === "pool")
  const citizenship = ZAMZAM_INVESTMENT_PRODUCTS.find((p) => p.id === "citizenship")
  const exampleProfit = calculateZamzamProfit(1000)

  return (
    <div className="flex min-h-screen flex-col">
      {/* ---------- Hero: full-bleed Dubai skyline, same as the design preview ---------- */}
      <section className="relative overflow-hidden bg-[#052E28] text-white">
        <Image
          src="/dubai-hero.jpg"
          alt="Dubai Marina skyline at sunset"
          fill
          priority
          className="object-cover object-center"
        />
        {/* Dark-green gradient overlay: dark on the left, lighter on the right so the skyline shows */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#052E28] via-[#052E28]/85 to-[#052E28]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#052E28] via-transparent to-[#052E28]/40" />

        <div className="relative mx-auto w-full max-w-7xl px-4 pb-12 pt-28 sm:px-6 sm:pb-16 sm:pt-36 lg:pt-40">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
            <Badge className="rounded-full border border-[#E8C15A]/60 bg-black/30 px-4 py-1.5 text-xs font-medium text-[#E8C15A] backdrop-blur-sm">
              {t.hero.eyebrow}
            </Badge>
            <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">
              {t.hero.title}{" "}
              <span className="block bg-gradient-to-r from-[#E8C15A] via-[#D4AF37] to-[#C9A227] bg-clip-text text-transparent">
                {t.hero.titleGold}
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-white/85 sm:text-lg">{t.hero.subtitle}</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className={GOLD_BUTTON}>
                <Link href="/invest">
                  {t.hero.ctaInvest}
                  <ArrowRight className="ms-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/60 bg-white/5 text-white hover:bg-white/10 hover:text-white"
              >
                <Link href="#how-it-works">{t.hero.ctaHow}</Link>
              </Button>
            </div>
          </motion.div>
        </div>

        {/* Stats strip on the hero */}
        <div className="relative border-t border-white/15 bg-black/25 backdrop-blur-sm">
          <div className="mx-auto grid w-full max-w-7xl grid-cols-2 divide-x divide-white/10 sm:grid-cols-4">
            {[
              { value: "100 USDT", label: t.hero.statMin },
              { value: "20%", label: t.hero.statTarget },
              { value: "0.333%", label: t.hero.statDaily },
              { value: "1M USDT", label: t.hero.statMax },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-4 text-center sm:py-5">
                <p className="text-xl font-bold text-[#E8C15A] sm:text-2xl">{stat.value}</p>
                <p className="mt-0.5 text-xs text-white/70 sm:text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Calculator: own green section below the hero ---------- */}
      <section className="bg-[#0B2E26] py-12 text-white sm:py-16">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_0.9fr] lg:items-center">
          <div>
            <h2 className="font-serif text-3xl font-bold sm:text-4xl">{t.calculator.title}</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-white/75 sm:text-base">{t.calculator.subtitle}</p>
            <ul className="mt-5 space-y-2.5 text-sm text-white/85">
              {[
                { icon: Wallet, text: t.hero.minInvest },
                { icon: TrendingUp, text: t.hero.targetReturn },
                { icon: Clock, text: t.hero.dailyProfit },
                { icon: Lock, text: t.hero.capitalBack },
              ].map((chip) => (
                <li key={chip.text} className="flex items-center gap-2">
                  <chip.icon className="h-4 w-4 shrink-0 text-[#E8C15A]" />
                  {chip.text}
                </li>
              ))}
            </ul>
          </div>

          <Card className="border-white/15 bg-[#052E28] text-white shadow-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calculator className="h-5 w-5 text-[#E8C15A]" />
                {t.calculator.title}
              </CardTitle>
              <CardDescription className="text-white/60">{t.calculator.subtitle}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="calc-amount" className="text-white/80">
                  {t.calculator.amountLabel}
                </Label>
                <Input
                  id="calc-amount"
                  type="number"
                  min={ZAMZAM_MIN_INVEST}
                  max={ZAMZAM_MAX_INVEST}
                  step="10"
                  value={calcAmount}
                  onChange={(e) => setCalcAmount(e.target.value)}
                  className="mt-2 h-12 border-white/20 bg-white/5 text-lg font-semibold text-white"
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {[100, 1000, 10000].map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => setCalcAmount(String(quick))}
                      className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs font-medium text-white/85 hover:bg-white/10"
                    >
                      {formatUsd(quick)}
                    </button>
                  ))}
                  <span className="ms-auto text-xs text-white/50">
                    {t.calculator.min} · {t.calculator.max}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-white/50">{t.calculator.dailyProfit}</p>
                  <p className="mt-1 text-base font-bold text-[#E8C15A] sm:text-lg">
                    {calcValid ? formatUsd(calc.dailyProfit) : "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-white/50">{t.calculator.day30Profit}</p>
                  <p className="mt-1 text-base font-bold text-[#E8C15A] sm:text-lg">
                    {calcValid ? formatUsd(day30Profit) : "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-white/50">{t.calculator.totalProfit}</p>
                  <p className="mt-1 text-base font-bold text-[#E8C15A] sm:text-lg">
                    {calcValid ? formatUsd(calc.totalProfit) : "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-white/50">{t.calculator.totalReturn}</p>
                  <p className="mt-1 text-base font-bold text-white sm:text-lg">
                    {calcValid ? formatUsd(calc.totalReturn) : "—"}
                  </p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-white/60">{t.calculator.lockedNote}</p>
              <Button asChild className={`h-11 w-full ${GOLD_BUTTON}`}>
                <Link href="/invest">{t.hero.ctaInvest}</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 py-10 sm:gap-14 sm:py-14">
        {/* ---------- Businesses / allocation ---------- */}
        <section id="businesses" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.allocation.title}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.allocation.subtitle}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {poolBusinesses.map((product) => {
              const Icon = ALLOCATION_ICONS[product.id] ?? Coins
              return (
                <Card key={product.id} className="overflow-hidden border-border/70 bg-card/85">
                  <CardHeader className="pb-3">
                    <div
                      className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-lg"
                      style={{ background: product.iconGradient ?? "linear-gradient(135deg, #047857, #059669, #14b8a6)" }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-lg">{product.name}</CardTitle>
                    <CardDescription className="text-sm leading-relaxed">{product.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1.5">
                      {product.highlights.slice(0, 3).map((h) => (
                        <li key={h} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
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
          {citizenship ? (
            <Card className="mt-4 border-teal-500/25 bg-teal-500/5">
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-lg"
                    style={{ background: citizenship.iconGradient ?? "linear-gradient(135deg, #0f766e, #0891b2, #0ea5e9)" }}
                  >
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{citizenship.name}</p>
                    <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{citizenship.description}</p>
                    <p className="mt-1 text-xs font-medium text-teal-700 dark:text-teal-300">
                      {t.allocation.programmeFrom} · {t.allocation.serviceNote}
                    </p>
                  </div>
                </div>
                <Button asChild variant="outline" className="shrink-0 border-teal-500/40">
                  <Link href="/contact">{t.allocation.consultApply}</Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how-it-works" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.how.title}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.how.subtitle}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {t.how.steps.map((step, i) => (
              <Card key={step.title} className="relative overflow-hidden border-border/70 bg-card/85">
                <CardContent className="p-5">
                  <span className="absolute end-4 top-3 text-4xl font-black text-emerald-500/15">{i + 1}</span>
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 font-bold text-emerald-600 dark:text-emerald-400">
                    {i + 1}
                  </div>
                  <h3 className="mt-3 font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {t.how.timeline.map((point) => (
              <div
                key={point.day}
                className="flex items-center gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3"
              >
                <Landmark className="h-5 w-5 shrink-0 text-emerald-500" />
                <div>
                  <p className="text-sm font-bold">{point.day}</p>
                  <p className="text-xs text-muted-foreground">{point.text}</p>
                </div>
              </div>
            ))}
          </div>

          {/* $1,000 day-by-day example */}
          <Card className="mt-4 border-border/70 bg-card/85">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">{t.how.exampleTitle}</CardTitle>
              <CardDescription>{t.how.exampleNote}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[320px] text-sm">
                  <thead>
                    <tr className="border-b border-border/60 text-start text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="py-2 pe-4 text-start font-medium">{t.how.dayCol}</th>
                      <th className="py-2 text-end font-medium">{t.how.profitCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EXAMPLE_DAYS.map((day) => (
                      <tr key={day} className="border-b border-border/40 last:border-0">
                        <td className="py-2.5 pe-4 font-medium">Day {day}</td>
                        <td className="py-2.5 text-end font-bold text-emerald-600 dark:text-emerald-400">
                          {formatUsd(exampleProfit.dailyProfit * day)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            {ZAMZAM_POOLED_MODEL.howItWorks.join(" · ")}
          </p>
        </section>

        {/* ---------- Clients already earning (illustrative) ---------- */}
        <section id="earnings" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.earning.title}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.earning.subtitle}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EARNING_EXAMPLES.map((amount) => {
              const p = calculateZamzamProfit(amount)
              return (
                <Card key={amount} className="border-border/70 bg-card/85 text-center">
                  <CardContent className="p-5">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">Invest {formatUsd(amount)}</p>
                    <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{formatUsd(p.dailyProfit)}<span className="text-sm font-medium text-muted-foreground"> / day</span></p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {formatUsd(p.totalProfit)} in 60 days · {formatUsd(p.totalReturn)} back
                    </p>
                    <Badge variant="outline" className="mt-3 border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
                      <Sparkles className="me-1 h-3 w-3" />
                      Illustrative
                    </Badge>
                  </CardContent>
                </Card>
              )
            })}
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">{t.earning.note}</p>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t.faq.title}</h2>
          </div>
          <div className="mx-auto max-w-3xl space-y-3">
            {t.faq.items.map((item, i) => (
              <Card key={item.q} className="overflow-hidden border-border/70 bg-card/85">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start"
                  aria-expanded={openFaq === i}
                >
                  <span className="font-semibold">{item.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${openFaq === i ? "rotate-180" : ""}`} />
                </button>
                {openFaq === i ? <p className="border-t border-border/60 px-5 py-4 text-sm leading-relaxed text-muted-foreground">{item.a}</p> : null}
              </Card>
            ))}
          </div>
        </section>

        {/* ---------- Gulf CTA (full risk warning lives only on /risk-disclosure + one line on /invest) ---------- */}
        <section className="pb-4">
          <Card className="border-emerald-500/25 bg-gradient-to-br from-emerald-500/15 to-emerald-600/10">
            <CardContent className="flex flex-col items-center gap-3 p-5 text-center">
              <Globe2 className="h-6 w-6 text-emerald-500" />
              <p className="max-w-xs text-sm font-medium">{t.hero.gulfFirst}</p>
              <Button asChild className={GOLD_BUTTON}>
                <Link href="/invest">{t.hero.ctaInvest}</Link>
              </Button>
              <p className="text-xs text-muted-foreground">{ZAMZAM_BRAND.domain}</p>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  )
}
