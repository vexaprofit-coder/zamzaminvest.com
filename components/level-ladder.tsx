"use client"

/**
 * Zamzam Invest — level ladder (2026-12-04, item I).
 * Shows the full level ladder (Level 1/2/3 with invested ranges), the
 * user's current level, progress inside it, and exactly how much more
 * to invest to reach the next level. Used on the Referrals page and the
 * Performance page so users always see the upgrade path.
 */
import { Check, Trophy } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { formatCurrency } from "@/lib/formatting"
import { getLevel, LEVEL_BANDS } from "@/lib/levels"

export function LevelLadder({ totalInvested }: { totalInvested: number }) {
  const { t } = useZamzamLanguage()
  const info = getLevel(totalInvested)
  const levelNames = [t.user.level1, t.user.level2, t.user.level3]

  return (
    <Card className="border border-border/70 bg-card/85">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[#C9A227]" /> {t.performance.levelLadderTitle}
        </CardTitle>
        <CardDescription>{t.performance.levelLadderDescription}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {LEVEL_BANDS.map((band) => {
          const isCurrent = info.level === band.level
          const isReached = info.level > band.level
          const progress = isCurrent ? info.progress : isReached ? 1 : 0
          return (
            <div
              key={band.level}
              className={`rounded-xl border p-3 sm:p-4 ${
                isCurrent ? "border-[#C9A227]/60 bg-[#C9A227]/10" : "border-border/60 bg-muted/20"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-bold ${
                      isCurrent || isReached ? "bg-gradient-to-r from-[#E8C15A] to-[#C9A227] text-black" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {levelNames[band.level - 1]}
                  </span>
                  {isCurrent ? (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {t.performance.youAreHere}
                    </span>
                  ) : null}
                  {isReached ? <Check className="h-4 w-4 text-emerald-500" /> : null}
                </div>
                <span className="text-sm text-muted-foreground">
                  {band.max === null
                    ? `${formatCurrency(band.min)}+`
                    : `${formatCurrency(band.min)} – ${formatCurrency(band.max)}`}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227]"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              {isCurrent && info.level < 3 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {`${t.performance.investMoreToReach} ${levelNames[info.level]}:`}{" "}
                  <span className="font-semibold text-foreground">{formatCurrency(info.amountToNext)}</span>
                </p>
              ) : null}
              {isCurrent && info.level >= 3 ? (
                <p className="mt-2 text-sm text-muted-foreground">{t.performance.youAreHere} — top level.</p>
              ) : null}
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
