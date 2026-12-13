"use client"

/**
 * Zamzam Invest — shared coloured value/stat card (owner 2026-12-13:
 * dashboard, wallet, withdrawal and performance amount boxes looked too
 * simple; give them colours, premium feel). One card system for every
 * account page so the four pages cannot drift into divergent styles.
 *
 * Tone = meaning, consistent everywhere:
 *   gold    main balance / total invested (primary money)
 *   emerald earnings / expected daily profit
 *   amber   locked capital / pending
 *   sky     withdrawn / neutral info (minimum, fee)
 *   violet  referrals / referral earnings
 *
 * `primary` renders the deep-green hero variant (white text, gold value)
 * for the single most important number on a page.
 */
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export type StatTone = "gold" | "emerald" | "amber" | "sky" | "violet"

const TONE_STYLES: Record<
  StatTone,
  { card: string; chip: string; value: string }
> = {
  gold: {
    card: "border-[#C9A227]/45 bg-gradient-to-br from-[#E8C15A]/25 via-[#E8C15A]/10 to-transparent dark:from-[#E8C15A]/20 dark:via-[#E8C15A]/5",
    chip: "bg-gradient-to-br from-[#E8C15A] to-[#C9A227] text-black shadow-[#C9A227]/40",
    value: "text-[#765615] dark:text-[#E8C15A]",
  },
  emerald: {
    card: "border-emerald-500/40 bg-gradient-to-br from-emerald-500/20 via-emerald-500/8 to-transparent dark:from-emerald-500/25 dark:via-emerald-500/10",
    chip: "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-emerald-500/40",
    value: "text-emerald-700 dark:text-emerald-300",
  },
  amber: {
    card: "border-amber-500/40 bg-gradient-to-br from-amber-500/20 via-amber-500/8 to-transparent dark:from-amber-500/25 dark:via-amber-500/10",
    chip: "bg-gradient-to-br from-amber-400 to-amber-600 text-white shadow-amber-500/40",
    value: "text-amber-700 dark:text-amber-300",
  },
  sky: {
    card: "border-sky-500/40 bg-gradient-to-br from-sky-500/20 via-sky-500/8 to-transparent dark:from-sky-500/25 dark:via-sky-500/10",
    chip: "bg-gradient-to-br from-sky-400 to-sky-600 text-white shadow-sky-500/40",
    value: "text-sky-700 dark:text-sky-300",
  },
  violet: {
    card: "border-violet-500/40 bg-gradient-to-br from-violet-500/20 via-violet-500/8 to-transparent dark:from-violet-500/25 dark:via-violet-500/10",
    chip: "bg-gradient-to-br from-violet-400 to-violet-600 text-white shadow-violet-500/40",
    value: "text-violet-700 dark:text-violet-300",
  },
}

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "gold",
  primary = false,
  className,
}: {
  icon: LucideIcon
  label: string
  value: string
  hint?: string
  tone?: StatTone
  primary?: boolean
  className?: string
}) {
  const styles = TONE_STYLES[tone]
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border p-4 shadow-sm",
        primary
          ? "border-[#C9A227]/50 bg-gradient-to-br from-[#0B2E26] via-[#0E3A2F] to-[#052E28] text-white shadow-md"
          : styles.card,
        className,
      )}
    >
      {/* Soft corner glow so the box reads premium, not flat. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -end-8 -top-8 h-24 w-24 rounded-full blur-2xl",
          primary ? "bg-[#E8C15A]/25" : "bg-white/40 dark:bg-white/10",
        )}
      />
      <div className="relative flex items-start gap-3">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-md",
            styles.chip,
          )}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "text-[11px] font-semibold uppercase tracking-[0.18em]",
              primary ? "text-[#E8C15A]" : "text-muted-foreground",
            )}
          >
            {label}
          </p>
          <p
            dir="ltr"
            className={cn(
              "mt-1 truncate text-2xl font-bold leading-tight sm:text-[28px]",
              primary ? "text-white" : styles.value,
            )}
          >
            {value}
          </p>
          {hint ? (
            <p
              className={cn(
                "mt-1 text-xs leading-relaxed",
                primary ? "text-white/70" : "text-muted-foreground",
              )}
            >
              {hint}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

/**
 * Inputs that unmistakably read as typeable fields in both themes —
 * same treatment the deposit page got 2026-12-13 (base Input blends
 * into the card in dark mode and is white-on-white in light mode).
 */
export const STRONG_INPUT_CLASS =
  "border-2 border-black/30 bg-white text-black shadow-sm placeholder:text-black/50 focus-visible:border-[#C9A227] focus-visible:ring-2 focus-visible:ring-[#E8C15A]/70 focus-visible:ring-offset-0 dark:border-white/40 dark:bg-white/10 dark:text-white dark:placeholder:text-white/60"

/** Coloured status pill, one mapping for every history list. */
export function StatusPill({ status, label }: { status: string; label?: string }) {
  const s = status.toLowerCase()
  const tone =
    s === "completed" || s === "approved" || s === "active"
      ? "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300"
      : s === "rejected" || s === "failed" || s === "cancelled"
        ? "bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300"
        : "bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300"
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1",
        tone,
      )}
    >
      {label ?? status}
    </span>
  )
}
