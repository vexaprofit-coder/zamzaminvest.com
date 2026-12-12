"use client"

import Image from "next/image"
import Link from "next/link"
import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import {
  ArrowRight,
  ChevronDown,
  Globe2,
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
  ZAMZAM_TIERS,
  calculateZamzamProfit,
} from "@/lib/zamzam-investment-data"
import { cn } from "@/lib/utils"
import { ZAMZAM_BRAND, ZAMZAM_POOLED_MODEL } from "@/lib/zamzam-config"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { IphoneDrawPromo } from "@/components/iphone-draw-promo"
import { LiveActivity } from "@/components/live-activity"

const GOLD_BUTTON =
  "bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"

/** USDT amounts as the preview shows them: "13.33 USDT", "100 USDT", "1,800 USDT". */
const formatUsdt = (value: number, minDecimals = 0, maxDecimals = 2) =>
  `${value.toLocaleString("en-US", { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals })} USDT`

/** Daily rate as the tier spec writes it: 1.00% / 1.3333% / 1.6667% / 2.00%. */
const formatDailyPct = (rate: number) => {
  const pct = rate * 100
  const trimmed = pct.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")
  const decimals = trimmed.includes(".") ? trimmed.split(".")[1].length : 0
  return `${decimals < 2 ? pct.toFixed(2) : trimmed}%`
}

/** Gold line-chart banner for the Trading card — the preview's inline SVG, not a photo. */
const TRADING_CHART = (
  <svg viewBox="0 0 400 180" preserveAspectRatio="none" role="img" aria-label="Trading chart" className="h-full w-full">
    <rect width="400" height="180" fill="#0c3b2c" />
    <g stroke="#ffffff" strokeOpacity="0.08">
      <path d="M0 45H400M0 90H400M0 135H400M80 0V180M160 0V180M240 0V180M320 0V180" />
    </g>
    <path
      d="M0 150 L50 138 L100 142 L150 112 L200 120 L250 84 L300 92 L350 52 L400 38"
      fill="none"
      stroke="#d9ab4a"
      strokeWidth="3.5"
    />
    <path
      d="M0 150 L50 138 L100 142 L150 112 L200 120 L250 84 L300 92 L350 52 L400 38 V180 H0 Z"
      fill="#d9ab4a"
      fillOpacity="0.14"
    />
    <circle cx="350" cy="52" r="5" fill="#d9ab4a" />
  </svg>
)

const EXAMPLE_DAYS = [1, 7, 15, 30, 45, 60]

export default function HomeContent() {
  const { t } = useZamzamLanguage()
  const [calcAmount, setCalcAmount] = useState("1000")
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const calcValue = Number.parseFloat(calcAmount || "0")
  const calc = useMemo(
    () => calculateZamzamProfit(Number.isFinite(calcValue) ? calcValue : 0),
    [calcValue],
  )
  const calcValid = Number.isFinite(calcValue) && calcValue >= ZAMZAM_MIN_INVEST && calcValue <= ZAMZAM_MAX_INVEST
  const calcTierName = calcValid ? t.tiers.names[calc.tier.id] : ""
  const calcTierPct = Math.round(calc.totalProfitRate * 100)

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
              { value: "Up to 120%", label: t.hero.statTarget },
              { value: "1.00–2.00%", label: t.hero.statDaily },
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

      {/* ---------- Calculator: slider + presets, preview layout, tier-aware ---------- */}
      <section id="calculator" className="scroll-mt-28">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
          <div className="mb-6 text-center">
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">{t.calculator.title}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.calculator.subtitle}</p>
          </div>
          <Card className="grid overflow-hidden border-border/70 bg-card/85 shadow-lg lg:grid-cols-2">
            <CardContent className="space-y-5 p-5 sm:p-7">
              <div>
                <Label htmlFor="calc-amount" className="text-sm font-semibold">
                  {t.calculator.amountLabel}
                </Label>
                <div className="relative mt-2">
                  <Input
                    id="calc-amount"
                    type="number"
                    inputMode="decimal"
                    min={ZAMZAM_MIN_INVEST}
                    max={ZAMZAM_MAX_INVEST}
                    step={100}
                    value={calcAmount}
                    onChange={(e) => setCalcAmount(e.target.value)}
                    className="h-12 pe-16 text-lg font-bold"
                  />
                  <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">
                    USDT
                  </span>
                </div>
                <input
                  type="range"
                  min={ZAMZAM_MIN_INVEST}
                  max={ZAMZAM_MAX_INVEST}
                  step={100}
                  value={Math.min(ZAMZAM_MAX_INVEST, Math.max(ZAMZAM_MIN_INVEST, calcValue))}
                  onChange={(e) => setCalcAmount(e.target.value)}
                  className="mt-4 w-full accent-[#C9A227]"
                  aria-label={t.calculator.amountLabel}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {[100, 1000, 10000, 100000, 1000000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCalcAmount(String(preset))}
                      className="min-h-11 rounded-full border border-border bg-muted/40 px-4 py-2.5 text-xs font-bold hover:border-[#C9A227] hover:text-[#C9A227]"
                    >
                      {preset.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{t.calculator.lockedNote}</p>
            </CardContent>
            <div className="bg-white p-5 text-black dark:bg-[#0B2E26] dark:text-[#f2ecd9] sm:p-7" aria-live="polite">
              <div className="flex items-center justify-between gap-3 border-b border-dashed border-black/15 pb-3 dark:border-white/20">
                <span className="text-sm font-semibold text-black/70 dark:text-[#d8d2bd]">{t.tiers.title}</span>
                <span className="rounded-full bg-[#E8C15A] px-3 py-1 text-xs font-extrabold text-[#0B2E26]">
                  {calcValid ? `${calcTierName} — ${calcTierPct}%` : "—"}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-black/15 py-3 dark:border-white/20">
                <span className="text-sm font-semibold text-black/70 dark:text-[#d8d2bd]">{t.calculator.dailyProfit}</span>
                <span className="font-serif text-2xl font-bold text-black dark:text-white">{calcValid ? formatUsdt(calc.dailyProfit) : "—"}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-black/15 py-3 dark:border-white/20">
                <span className="text-sm font-semibold text-black/70 dark:text-[#d8d2bd]">{t.calculator.day30Profit}</span>
                <span className="font-serif text-2xl font-bold text-black dark:text-white">{calcValid ? formatUsdt(calc.dailyProfit * 30) : "—"}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-black/15 py-3 dark:border-white/20">
                <span className="text-sm font-semibold text-black/70 dark:text-[#d8d2bd]">{t.calculator.totalProfit}</span>
                <span className="font-serif text-3xl font-bold text-[#765615] dark:text-[#E8C15A]">{calcValid ? formatUsdt(calc.totalProfit) : "—"}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-black/15 py-3 dark:border-white/20">
                <span className="text-sm font-semibold text-black/70 dark:text-[#d8d2bd]">{t.calculator.totalReturn}</span>
                <span className="font-serif text-2xl font-bold text-black dark:text-white">{calcValid ? formatUsdt(calc.totalReturn) : "—"}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-black/15 py-3 dark:border-white/20">
                <span className="text-sm font-semibold text-black/70 dark:text-[#d8d2bd]">{t.calculator.allocLabel}</span>
                <span className="text-right text-sm font-bold text-[#765615] dark:text-[#E8C15A]">{t.calculator.allocValue}</span>
              </div>
              <p className="pt-3 text-xs leading-relaxed text-black/60 dark:text-white/60">
                {t.calculator.riskShort}{" "}
                <Link href="/risk-disclosure" className="font-semibold text-[#765615] underline underline-offset-4 dark:text-[#E8C15A]">
                  {t.risk.readMore}
                </Link>
              </p>
            </div>
          </Card>
        </div>
      </section>

      {/* ---------- Investment tiers — bigger capital, bigger target return ---------- */}
      <section id="tiers" className="scroll-mt-28">
        <div className="mx-auto max-w-7xl px-4 pb-10 sm:pb-14">
          <div className="mb-6 text-center">
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">{t.tiers.title}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.tiers.subtitle}</p>
          </div>
          <p className="mb-6 text-center text-sm">
            <Link href="/investment-plan" className="font-semibold text-[#765615] underline underline-offset-4 dark:text-[#E8C15A]">
              Read the full pooled investment plan
            </Link>
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ZAMZAM_TIERS.map((tier) => {
              const example = calculateZamzamProfit(tier.minAmount)
              return (
                <Card
                  key={tier.id}
                  className={cn(
                    "relative overflow-hidden border-border/70 bg-card/85",
                    tier.popular && "border-[#C9A227]/60 ring-1 ring-[#C9A227]/40",
                  )}
                >
                  {tier.popular ? (
                    <span className="absolute end-3 top-3 rounded-full bg-[#E8C15A] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0B2E26]">
                      {t.tiers.popular}
                    </span>
                  ) : null}
                  <CardContent className="space-y-3 p-5">
                    <h3 className="font-serif text-xl font-bold">{t.tiers.names[tier.id]}</h3>
                    <p className="text-sm font-semibold text-muted-foreground">
                      {`${tier.minAmount.toLocaleString()} – ${tier.maxAmount.toLocaleString()} USDT`}
                    </p>
                    <p className="font-serif text-4xl font-bold text-[#765615] dark:text-[#E8C15A]">
                      {Math.round(tier.totalProfitRate * 100)}%
                    </p>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {`${t.tiers.totalLabel} · 60 days`}
                    </p>
                    <div className="space-y-1.5 border-t border-border/60 pt-3 text-sm">
                      <p className="flex justify-between gap-2">
                        <span className="text-muted-foreground">{t.tiers.dailyLabel}</span>
                        <span className="font-bold">{formatDailyPct(tier.dailyProfitRate)}</span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span className="text-muted-foreground">
                          {`${t.tiers.exampleLabel} · ${tier.minAmount.toLocaleString()} USDT`}
                        </span>
                        <span className="font-bold">{formatUsdt(example.dailyProfit)} / day</span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span className="text-muted-foreground">{t.tiers.totalProfitLabel}</span>
                        <span className="font-bold">{formatUsdt(example.totalProfit)}</span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span className="text-muted-foreground">{t.tiers.totalBackLabel}</span>
                        <span className="font-bold">{formatUsdt(example.totalReturn)}</span>
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      </section>


      <div className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 py-10 sm:gap-14 sm:py-14">
        {/* ---------- iPhone 17 Pro Max lucky draw (2026-12-04, item I3) ---------- */}
        <IphoneDrawPromo />

        {/* ---------- Live investor activity — real events only, hides itself when empty ---------- */}
        <LiveActivity />

        {/* ---------- Businesses / allocation — photo cards, same as the design preview ---------- */}
        <section id="businesses" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">{t.allocation.title}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.allocation.subtitle}</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
            {poolBusinesses.map((product, idx) => (
              <Card key={product.id} className={cn("overflow-hidden border-border/70 bg-card/85", idx < 2 ? "lg:col-span-3" : "lg:col-span-2")}>
                {product.cardImage ? (
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#052E28]">
                    <Image
                      src={product.cardImage}
                      alt={product.cardTitle ?? product.name}
                      fill
                      className="object-cover"
                    />
                    <span className="absolute start-3 top-3 rounded-full bg-[#052E28] px-3 py-1 text-xs font-extrabold text-[#E8C15A] shadow-lg ring-1 ring-[#E8C15A]/40">
                      {product.cardEyebrow}
                    </span>
                  </div>
                ) : (
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0c3b2c]">
                    {TRADING_CHART}
                    <span className="absolute start-3 top-3 rounded-full bg-[#052E28] px-3 py-1 text-xs font-extrabold text-[#E8C15A] shadow-lg ring-1 ring-[#E8C15A]/40">
                      {product.cardEyebrow}
                    </span>
                  </div>
                )}
                <CardContent className="flex flex-col gap-2.5 p-5">
                  <h3 className="font-serif text-xl font-bold">{product.cardTitle ?? product.name}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {product.cardDescription ?? product.description}
                  </p>
                  {product.cardLocation ? (
                    <p className="text-sm font-bold text-[#C9A227] dark:text-[#E8C15A]">{product.cardLocation}</p>
                  ) : null}
                  <p className="border-t border-border/60 pt-2.5 text-xs font-bold text-[#C9A227] dark:text-[#E8C15A]">Part of the Zamzam Invest pool</p>
                </CardContent>
              </Card>
            ))}
            {citizenship ? (
              <Card key={citizenship.id} className="overflow-hidden border-border/70 bg-card/85 lg:col-span-2">
                {citizenship.cardImage ? (
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#052E28]">
                    <Image
                      src={citizenship.cardImage}
                      alt={citizenship.cardTitle ?? citizenship.name}
                      fill
                      className="object-cover"
                    />
                    <span className="absolute start-3 top-3 rounded-full bg-[#052E28] px-3 py-1 text-xs font-extrabold text-[#E8C15A] shadow-lg ring-1 ring-[#E8C15A]/40">
                      {citizenship.cardEyebrow}
                    </span>
                  </div>
                ) : null}
                <CardContent className="flex flex-col gap-2.5 p-5">
                  <h3 className="font-serif text-xl font-bold">{citizenship.cardTitle ?? citizenship.name}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {citizenship.cardDescription ?? citizenship.description}
                  </p>
                  {citizenship.cardLocation ? (
                    <p className="text-sm font-bold text-[#C9A227] dark:text-[#E8C15A]">{citizenship.cardLocation}</p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    A separate service — not part of the pool. Program fees apply.
                  </p>
                  <Button asChild className="mt-1 w-full bg-[#0f4d38] text-white hover:bg-[#0c3b2c]">
                    <Link href="/contact">{t.allocation.consultApply}</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how-it-works" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">{t.how.title}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.how.subtitle}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {t.how.steps.map((step, i) => (
              <Card key={step.title} className="relative overflow-hidden border-border/70 bg-card/85">
                <CardContent className="p-5">
                  <p className="font-serif text-4xl leading-none text-[#C9A227] dark:text-[#E8C15A]">{i + 1}</p>
                  <h3 className="mt-3 font-serif font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <h3 className="mt-8 text-center font-serif text-xl font-bold sm:text-2xl">{t.how.journeyTitle}</h3>
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {t.how.timeline.map((point) => (
              <div key={point.day} className="border-t-2 border-[#C9A227] pt-4">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C9A227] dark:text-[#E8C15A]">{point.day}</p>
                <p className="mt-2 font-serif text-lg font-bold">{point.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{point.text}</p>
              </div>
            ))}
          </div>

          {/* $1,000 day-by-day example */}
          <Card className="mx-auto mt-6 max-w-2xl border-border/70 bg-card/85">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-lg">{t.how.exampleTitle}</CardTitle>
              <CardDescription>{t.how.exampleNote}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/60 text-start text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="py-2 pe-4 text-start font-medium">{t.how.dayCol}</th>
                      <th className="py-2 text-end font-medium">{t.how.profitCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EXAMPLE_DAYS.map((day) => (
                      <tr
                        key={day}
                        className={
                          day === 60
                            ? "border-b border-border/40 bg-[#f3e8cf] font-extrabold dark:bg-amber-400/15 last:border-0"
                            : "border-b border-border/40 last:border-0"
                        }
                      >
                        <td className="py-2.5 pe-4 font-medium">{`Day ${day}`}</td>
                        <td className="py-2.5 text-end font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatUsdt(exampleProfit.dailyProfit * day, 2, 2)}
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

        {/* ---------- Clients already earning — dark green band, preview layout ---------- */}
        <section id="earnings" className="-mx-4 scroll-mt-28 bg-white px-4 py-10 text-black dark:bg-[#0B2E26] dark:text-[#f2ecd9] sm:-mx-6 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-7xl">
            <div className="mb-6 text-center">
              <h2 className="font-serif text-2xl font-bold tracking-tight text-black dark:text-white sm:text-3xl">{t.earning.title}</h2>
              <p className="mx-auto mt-2 max-w-2xl text-sm text-black/70 dark:text-white/70 sm:text-base">{t.earning.subtitle}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {t.earning.investors.map((inv) => {
                const daily = calculateZamzamProfit(inv.invested).dailyProfit
                const pct = Math.min(100, Math.round((inv.day / 60) * 100))
                return (
                  <div key={inv.location} className="rounded-2xl border border-black/10 bg-black/5 p-5 dark:border-white/10 dark:bg-black/30">
                    <h3 className="font-serif text-lg font-bold text-black dark:text-white">{inv.location}</h3>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-2">
                        <dt className="text-black/60 dark:text-white/60">{t.earning.investedLabel}</dt>
                        <dd className="font-bold text-black dark:text-white">{formatUsdt(inv.invested)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-black/60 dark:text-white/60">{t.earning.dailyLabel}</dt>
                        <dd className="font-bold text-[#765615] dark:text-[#E8C15A]">{formatUsdt(daily)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-black/60 dark:text-white/60">{t.earning.earnedLabel}</dt>
                        <dd className="font-bold text-[#765615] dark:text-[#E8C15A]">{formatUsdt(inv.earned, 2, 2)}</dd>
                      </div>
                    </dl>
                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/15">
                      <div className="h-full rounded-full bg-[#E8C15A]" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-black/70 dark:text-white/70">{inv.progress}</p>
                  </div>
                )
              })}
            </div>
            <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-relaxed text-black/60 dark:text-white/60">{t.earning.note}</p>
          </div>
        </section>

        {/* ---------- Why investors choose the pooled plan — from the design preview ---------- */}
        <section id="why" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">Why investors choose the pooled plan</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                title: "Diversified by design",
                text: "One deposit works across four businesses, so your result never depends on a single deal or a single market.",
              },
              {
                title: "Profit you can see daily",
                text: "Credits land every day and can be withdrawn as they land — no waiting until the end of the term to see anything.",
              },
              {
                title: "Real businesses you can visit",
                text: "Property, stock and brands run by the Zamzam group in Dubai — not just charts on a screen.",
              },
              {
                title: "Low start, high ceiling",
                text: "Start from just 100 USDT, up to 1,000,000 USDT — the same terms for everyone.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/85 p-5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3e8cf] text-base font-bold text-[#b98a2f] dark:bg-amber-400/15 dark:text-[#E8C15A]">
                  ✓
                </span>
                <div>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Zamzam Brothers businesses in Dubai — from the design preview ---------- */}
        <section id="group" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">Zamzam Brothers businesses in Dubai</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
              Discover how Zamzam Invest differs from the group’s property, electronics, perfume and citizenship businesses.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                name: "Zamzam Properties",
                sub: "Dubai real estate — Business Bay, Marina, JVC",
              },
              {
                name: "Zamzam Electronics",
                sub: "Phones & electronics — UAE delivery",
              },
              {
                name: "Zamzam Perfumes",
                sub: "Oriental fragrances — Gazal, Opal & more",
              },
              {
                name: "Zamzam Citizenship",
                sub: "Second citizenship — Vanuatu, Dominica & more",
              },
            ].map((g) => (
              <Link href="/zamzam-brothers"
                key={g.name}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/85 p-5"
              >
                <span>
                  <span className="block font-serif font-semibold">{g.name}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{g.sub}</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-emerald-500" />
              </Link>
            ))}
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" className="scroll-mt-28">
          <div className="mb-6 text-center">
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">{t.faq.title}</h2>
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
