"use client"

/**
 * Shared admin redesign primitives (2026-12-14).
 * Colourful SaaS accents, count-up numbers, status pills.
 * Frontend only — no data fetching, no business logic.
 */
import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowUpRight, type LucideIcon } from "lucide-react"

export type AdminAccent = "indigo" | "violet" | "cyan" | "emerald" | "amber" | "rose" | "sky" | "fuchsia"

export const ADMIN_ACCENTS: Record<
  AdminAccent,
  { chip: string; border: string; text: string; soft: string; bar: string }
> = {
  indigo: {
    chip: "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30",
    border: "border-indigo-300/70 dark:border-indigo-500/40",
    text: "text-indigo-700 dark:text-indigo-300",
    soft: "bg-indigo-500/10",
    bar: "bg-gradient-to-r from-indigo-500 to-violet-500",
  },
  violet: {
    chip: "bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-lg shadow-violet-500/30",
    border: "border-violet-300/70 dark:border-violet-500/40",
    text: "text-violet-700 dark:text-violet-300",
    soft: "bg-violet-500/10",
    bar: "bg-gradient-to-r from-violet-500 to-fuchsia-500",
  },
  cyan: {
    chip: "bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-lg shadow-cyan-500/30",
    border: "border-cyan-300/70 dark:border-cyan-500/40",
    text: "text-cyan-700 dark:text-cyan-300",
    soft: "bg-cyan-500/10",
    bar: "bg-gradient-to-r from-cyan-500 to-sky-500",
  },
  emerald: {
    chip: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30",
    border: "border-emerald-300/70 dark:border-emerald-500/40",
    text: "text-emerald-700 dark:text-emerald-300",
    soft: "bg-emerald-500/10",
    bar: "bg-gradient-to-r from-emerald-500 to-teal-500",
  },
  amber: {
    chip: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30",
    border: "border-amber-300/80 dark:border-amber-500/40",
    text: "text-amber-700 dark:text-amber-300",
    soft: "bg-amber-500/10",
    bar: "bg-gradient-to-r from-amber-500 to-orange-500",
  },
  rose: {
    chip: "bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30",
    border: "border-rose-300/70 dark:border-rose-500/40",
    text: "text-rose-700 dark:text-rose-300",
    soft: "bg-rose-500/10",
    bar: "bg-gradient-to-r from-rose-500 to-red-500",
  },
  sky: {
    chip: "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30",
    border: "border-sky-300/70 dark:border-sky-500/40",
    text: "text-sky-700 dark:text-sky-300",
    soft: "bg-sky-500/10",
    bar: "bg-gradient-to-r from-sky-500 to-blue-500",
  },
  fuchsia: {
    chip: "bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-lg shadow-fuchsia-500/30",
    border: "border-fuchsia-300/70 dark:border-fuchsia-500/40",
    text: "text-fuchsia-700 dark:text-fuchsia-300",
    soft: "bg-fuchsia-500/10",
    bar: "bg-gradient-to-r from-fuchsia-500 to-pink-500",
  },
}

/** Animated count-up. Parses a leading number out of formatted strings
 *  (e.g. "$1,234.50", "42") and animates it, keeping prefix/suffix. */
export function CountUp({ value, className }: { value: string | number; className?: string }) {
  const raw = String(value)
  const match = raw.match(/^([^\d-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/)
  const target = match ? parseFloat(match[2].replace(/,/g, "")) : NaN
  const [shown, setShown] = useState<number>(Number.isFinite(target) ? 0 : NaN)
  const raf = useRef<number>(0)

  useEffect(() => {
    if (!Number.isFinite(target)) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduced || target === 0) {
      setShown(target)
      return
    }
    const start = performance.now()
    const duration = 850
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(target * eased)
      if (p < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [target])

  if (!match || !Number.isFinite(target)) return <span className={className}>{raw}</span>
  const decimals = match[2].includes(".") ? match[2].split(".")[1].length : 0
  const formatted = shown.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  return (
    <span className={className} dir="ltr">
      {match[1]}
      {formatted}
      {match[3]}
    </span>
  )
}

export function AdminStatCard({
  label,
  value,
  icon: Icon,
  accent = "indigo",
  hint,
  href,
}: {
  label: string
  value: string | number
  icon: LucideIcon
  accent?: AdminAccent
  hint?: ReactNode
  href?: string
}) {
  const a = ADMIN_ACCENTS[accent]
  const body = (
    <div
      className={`adm-hoverable relative h-full overflow-hidden rounded-3xl border-2 ${a.border} bg-white/80 p-5 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:bg-slate-900/70`}
    >
      <div className={`pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full ${a.soft} blur-2xl`} />
      <div className="relative flex items-start justify-between gap-3">
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${a.chip}`}>
          <Icon className="h-6 w-6" aria-hidden />
        </span>
        {href ? <ArrowUpRight className={`h-5 w-5 ${a.text}`} aria-hidden /> : null}
      </div>
      <p className="relative mt-4 text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="relative mt-1 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
        <CountUp value={value} />
      </p>
      {hint ? <div className="relative mt-1.5 text-xs text-slate-500 dark:text-slate-400">{hint}</div> : null}
      <div className={`adm-bar absolute inset-x-0 bottom-0 h-1.5 ${a.bar}`} />
    </div>
  )
  return href ? (
    <Link href={href} className="block h-full" aria-label={`${label}: ${value}`}>
      {body}
    </Link>
  ) : (
    body
  )
}

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  accent = "indigo",
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  accent?: AdminAccent
  actions?: ReactNode
}) {
  const a = ADMIN_ACCENTS[accent]
  return (
    <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/75 p-6 shadow-[0_20px_50px_-32px_rgba(30,41,82,0.55)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/65 md:p-7">
      <div className={`absolute inset-x-0 top-0 h-1.5 ${a.bar}`} />
      <div className={`pointer-events-none absolute -end-16 -top-20 h-52 w-52 rounded-full ${a.soft} blur-3xl`} />
      <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          {eyebrow ? (
            <p className={`text-xs font-extrabold uppercase tracking-[0.28em] ${a.text}`}>{eyebrow}</p>
          ) : null}
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
      </div>
    </section>
  )
}

const STATUS_STYLES: Record<string, string> = {
  approved: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
  completed: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
  active: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
  paid: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
  verified: "bg-sky-500/15 text-sky-700 ring-sky-500/40 dark:text-sky-300",
  pending: "bg-amber-500/15 text-amber-700 ring-amber-500/40 dark:text-amber-300",
  processing: "bg-cyan-500/15 text-cyan-700 ring-cyan-500/40 dark:text-cyan-300",
  manual_review: "bg-orange-500/15 text-orange-700 ring-orange-500/40 dark:text-orange-300",
  rejected: "bg-rose-500/15 text-rose-700 ring-rose-500/40 dark:text-rose-300",
  banned: "bg-rose-500/15 text-rose-700 ring-rose-500/40 dark:text-rose-300",
  failed: "bg-rose-500/15 text-rose-700 ring-rose-500/40 dark:text-rose-300",
  released: "bg-violet-500/15 text-violet-700 ring-violet-500/40 dark:text-violet-300",
  closed: "bg-slate-500/15 text-slate-600 ring-slate-400/40 dark:text-slate-300",
}

export function AdminStatusPill({ status, label }: { status: string; label?: string }) {
  const key = status.toLowerCase().replace(/[\s-]+/g, "_")
  const style = STATUS_STYLES[key] ?? "bg-indigo-500/15 text-indigo-700 ring-indigo-500/40 dark:text-indigo-300"
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ${style}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {label ?? status.replace(/_/g, " ")}
    </span>
  )
}

export function AdminFilterChip({
  active,
  onClick,
  accent = "indigo",
  children,
}: {
  active: boolean
  onClick: () => void
  accent?: AdminAccent
  children: ReactNode
}) {
  const a = ADMIN_ACCENTS[accent]
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 ${
        active
          ? `${a.bar} text-white shadow-lg`
          : "border-2 border-slate-200 bg-white/70 text-slate-600 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:text-indigo-300"
      }`}
    >
      {children}
    </button>
  )
}
