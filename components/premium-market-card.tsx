"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import type { ElementType } from "react"
import { BookOpen } from "lucide-react"

import { Button } from "@/components/ui/button"

type PremiumMarketCardProps = {
  id: string
  name: string
  eyebrow: string
  tagline: string
  image: string
  accent: string
  iconBg: string
  minAmount: number
  durations: number[]
  icon: ElementType
  primaryHref: string
  secondaryHref: string
  primaryLabel: string
  secondaryLabel: string
  active?: boolean
  onSelect?: () => void
  delay?: number
}

const formatCurrency = (value: number) => `$${value.toFixed(2)}`

export function PremiumMarketCard({
  id,
  name,
  eyebrow,
  tagline,
  image,
  accent,
  iconBg,
  minAmount,
  durations,
  icon: Icon,
  primaryHref,
  secondaryHref,
  primaryLabel,
  secondaryLabel,
  active = false,
  onSelect,
  delay = 0,
}: PremiumMarketCardProps) {
  const content = (
    <>
      <div className="relative h-44 overflow-hidden sm:h-48">
        <img src={image} alt={name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent}`} />
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-emerald-600">{eyebrow}</p>
            <h3 className="mt-3 text-[2rem] font-semibold leading-none text-foreground sm:text-[2.15rem]">{name}</h3>
          </div>
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${iconBg}`}>
            <Icon className="h-5 w-5 text-foreground" />
          </div>
        </div>

        <p className="text-sm leading-7 text-muted-foreground">{tagline}</p>

        <div className="grid gap-2 text-sm text-muted-foreground">
          <div className="rounded-2xl border border-border bg-muted/25 px-3 py-2">Minimum {formatCurrency(minAmount)}</div>
          <div className="rounded-2xl border border-border bg-muted/25 px-3 py-2">
            Durations {durations.join(" / ")} days
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs">
          <span className={active ? "font-medium text-emerald-600" : "text-muted-foreground"}>
            {active ? "Selected for activation" : "Choose this market"}
          </span>
          <Link
            href={secondaryHref}
            onClick={(event) => event.stopPropagation()}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-2 font-medium text-foreground transition hover:bg-muted"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Guide
          </Link>
        </div>

        <div className="flex flex-col gap-2">
          <Button asChild className="w-full">
            <Link href={primaryHref}>{primaryLabel}</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href={secondaryHref}>{secondaryLabel}</Link>
          </Button>
        </div>
      </div>
    </>
  )

  const wrapperClass = `group overflow-hidden rounded-[28px] border bg-card text-left transition-all duration-300 ${
    active
      ? "border-emerald-400/70 shadow-[0_25px_90px_-40px_rgba(16,185,129,0.55)]"
      : "border-border shadow-[0_18px_70px_-45px_rgba(15,23,42,0.85)] hover:-translate-y-1 hover:border-emerald-400/35 hover:shadow-[0_24px_80px_-45px_rgba(59,130,246,0.45)]"
  }`

  if (onSelect) {
    return (
      <motion.button
        key={id}
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay }}
        type="button"
        id={`market-${id}`}
        className={wrapperClass}
        onClick={onSelect}
      >
        {content}
      </motion.button>
    )
  }

  return (
    <motion.article
      key={id}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      className={wrapperClass}
    >
      {content}
    </motion.article>
  )
}
