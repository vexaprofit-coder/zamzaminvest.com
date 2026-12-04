"use client"

import { Trophy } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { formatCurrency } from "@/lib/formatting"
import { getLevel } from "@/lib/levels"

/**
 * Zamzam Invest — investor level card (2026-12-04, Task F).
 * Shows the user's level from total invested (active + completed
 * investments), a progress bar to the next level and the upgrade path.
 * Used on the dashboard and on the settings/profile page.
 */
export function LevelCard({ totalInvested }: { totalInvested: number }) {
  const { t } = useZamzamLanguage()
  const info = getLevel(totalInvested)

  const levelName = info.levelNameKey ? t.user[info.levelNameKey] : null
  const nextLevelName = info.nextLevelNameKey ? t.user[info.nextLevelNameKey] : null
  const bandLabel =
    info.level === 0
      ? null
      : info.bandMax === null
        ? `${formatCurrency(info.bandMin)}+`
        : `${formatCurrency(info.bandMin)} – ${formatCurrency(info.bandMax)}`

  return (
    <Card className="border border-[#C9A227]/30 bg-white text-black dark:bg-[#0B2E26] dark:text-white">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="h-5 w-5 text-[#C9A227]" /> {t.user.levelTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] px-3 py-1 text-sm font-bold text-black">
            {levelName ?? "—"}
          </span>
          {/* Spaces are inside template literals on purpose: JSX strips
              whitespace between expressions, which rendered
              "Total invested:$0.00" and "·$100 – $999" glued. */}
          <span className="text-sm text-black/70 dark:text-white/70">
            {`${t.user.levelTotalInvested}: `}
            <span className="font-semibold text-black dark:text-white">{formatCurrency(totalInvested)}</span>
            {bandLabel ? <span className="text-black/50 dark:text-white/50">{` · ${bandLabel}`}</span> : null}
          </span>
        </div>

        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15"
          role="progressbar"
          aria-valuenow={Math.round(info.progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] transition-all"
            style={{ width: `${Math.round(info.progress * 100)}%` }}
          />
        </div>

        <p className="text-sm text-black/70 dark:text-white/70">
          {info.level === 0
            ? t.user.levelNoLevel
            : info.nextLevelNameKey && nextLevelName
              ? t.user.levelInvestMore
                  .replace("{amount}", formatCurrency(info.amountToNext))
                  .replace("{level}", nextLevelName)
              : t.user.levelMax}
        </p>
      </CardContent>
    </Card>
  )
}
