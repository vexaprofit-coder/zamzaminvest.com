"use client"

/**
 * Zamzam Invest — homepage live investor activity (2026-12-12).
 *
 * REAL events only, from GET /api/activity/recent (approved deposits,
 * investments created, completed withdrawals). Names are first-name
 * only. When the API returns no events or fails, this section renders
 * nothing — there is no seeded, simulated or placeholder activity.
 */
import { useEffect, useState } from "react"
import { ArrowDownToLine, ArrowUpFromLine, TrendingUp } from "lucide-react"

import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"

interface ActivityEvent {
  type: "deposit" | "investment" | "withdrawal"
  amount: number
  level: number
  displayName: string
  country: string | null
  createdAt: string
}

const ICONS = {
  deposit: ArrowDownToLine,
  investment: TrendingUp,
  withdrawal: ArrowUpFromLine,
} as const

const formatAmount = (amount: number): string =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)

export function LiveActivity() {
  const { t, lang } = useZamzamLanguage()
  const [events, setEvents] = useState<ActivityEvent[]>([])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const response = await fetch("/api/activity/recent")
        const result = await response.json().catch(() => null)
        if (!cancelled) {
          setEvents(response.ok && Array.isArray(result?.events) ? result.events : [])
        }
      } catch {
        if (!cancelled) setEvents([])
      }
    }
    void load()
    const timer = setInterval(load, 60_000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  if (events.length === 0) return null

  const relativeTime = (iso: string): string => {
    const diffMs = Date.now() - new Date(iso).getTime()
    const minutes = Math.floor(diffMs / 60_000)
    if (minutes < 1) return t.activity.justNow
    if (minutes < 60) return t.activity.minutesAgo.replace("{count}", String(minutes))
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return t.activity.hoursAgo.replace("{count}", String(hours))
    return t.activity.daysAgo.replace("{count}", String(Math.floor(hours / 24)))
  }

  const countryName = (code: string | null): string | null => {
    if (!code) return null
    try {
      return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code
    } catch {
      return code
    }
  }

  const verb = (type: ActivityEvent["type"]): string =>
    type === "deposit" ? t.activity.deposited : type === "investment" ? t.activity.invested : t.activity.withdrew

  return (
    <section id="live-activity" className="scroll-mt-28" aria-label={t.activity.title}>
      <div className="mb-6 text-center">
        <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-3xl">{t.activity.title}</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{t.activity.subtitle}</p>
      </div>
      <Card className="border-border/70 bg-card/85">
        <CardContent className="p-0">
          <ul className="divide-y divide-border/60">
            {events.map((event, index) => {
              const Icon = ICONS[event.type]
              const country = countryName(event.country)
              return (
                <li
                  key={`${event.createdAt}-${index}`}
                  className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:px-6"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B2E26]/5 text-[#765615] dark:bg-white/10 dark:text-[#E8C15A]">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 text-sm sm:text-base">
                    <span className="font-semibold">{event.displayName}</span>
                    {country ? <span className="text-muted-foreground"> · {country}</span> : null}{" "}
                    <span className="text-muted-foreground">{verb(event.type)}</span>{" "}
                    <span className="font-semibold text-[#765615] dark:text-[#E8C15A]">
                      {formatAmount(event.amount)}
                    </span>
                  </span>
                  {event.level > 0 ? (
                    <Badge variant="secondary" className="shrink-0">
                      {t.activity.level.replace("{level}", String(event.level))}
                    </Badge>
                  ) : null}
                  <span className="shrink-0 text-xs text-muted-foreground sm:text-sm">
                    {relativeTime(event.createdAt)}
                  </span>
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>
    </section>
  )
}
