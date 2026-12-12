"use client"

/**
 * Signed-in user's own iPhone draw progress toward the two eligibility
 * thresholds ($500 total invested OR 5 paid referrals). Every eligible
 * customer is entered — there is no entry cap, so this never shows a
 * spots/full state. Numbers come from the server (GET /api/draw/status
 * or /api/user/performance); this component only renders them.
 */
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { formatCurrency } from "@/lib/formatting"

export interface DrawProgressData {
  totalInvested: number
  investedRequired: number
  activeReferrals: number
  activeReferralsRequired: number
  entered: boolean
}

const percent = (value: number, required: number) =>
  required > 0 ? Math.min(100, Math.max(0, (value / required) * 100)) : 0

export function DrawProgress({
  progress,
  variant = "dark",
}: {
  progress: DrawProgressData
  /** "dark" sits on the deep-green draw cards; "light" on normal cards. */
  variant?: "dark" | "light"
}) {
  const { t } = useZamzamLanguage()
  const labelClass = variant === "dark" ? "text-white/80" : "text-muted-foreground"
  const trackClass = variant === "dark" ? "bg-white/15" : "bg-muted"

  const rows = [
    {
      label: t.draw.investedProgress.replace("{invested}", formatCurrency(progress.totalInvested)),
      value: progress.totalInvested,
      required: progress.investedRequired,
    },
    {
      label: t.draw.referralsProgress.replace("{count}", String(progress.activeReferrals)),
      value: progress.activeReferrals,
      required: progress.activeReferralsRequired,
    },
  ]

  return (
    <div className="mt-3 space-y-2">
      <p className={`text-xs font-semibold uppercase tracking-wide ${labelClass}`}>
        {t.draw.yourProgress}
      </p>
      {rows.map((row) => (
        <div key={row.label}>
          <p className={`text-sm ${labelClass}`}>{row.label}</p>
          <div
            className={`mt-1 h-2 w-full overflow-hidden rounded-full ${trackClass}`}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={row.required}
            aria-valuenow={Math.min(row.value, row.required)}
            aria-label={row.label}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] motion-safe:transition-[width] motion-safe:duration-500"
              style={{ width: `${percent(row.value, row.required)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
