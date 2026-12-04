/**
 * Zamzam Invest — investor levels (2026-12-04, Task F).
 *
 * Bands are on TOTAL INVESTED across all of the user's investments with
 * status "active" or "completed" (missing status counts as active, same as
 * the dashboard). Cancelled / rejected investments do not count.
 *
 *   Level 1: $100 – $999
 *   Level 2: $1,000 – $9,999
 *   Level 3: $10,000+
 *   No level yet: under $100
 */
import { toNumber } from "./formatting"

export interface InvestmentLike {
  amount?: unknown
  status?: string
}

export const LEVEL_BANDS = [
  { level: 1, min: 100, max: 999 },
  { level: 2, min: 1000, max: 9999 },
  { level: 3, min: 10000, max: null as number | null },
] as const

export type LevelNumber = 0 | 1 | 2 | 3

export interface LevelInfo {
  level: LevelNumber
  /** i18n key under t.user for the current level name ("level1" …), null at level 0. */
  levelNameKey: "level1" | "level2" | "level3" | null
  /** i18n key for the next level, null at the top level. */
  nextLevelNameKey: "level1" | "level2" | "level3" | null
  /** 0–1 progress inside the current band (1 at the top level). */
  progress: number
  /** USD still needed to reach the next level (0 at the top level). */
  amountToNext: number
  /** Lower bound of the current band (0 when no level yet). */
  bandMin: number
  /** Upper bound of the current band, null for the open-ended top band. */
  bandMax: number | null
}

/** Sum of invested amounts over active + completed investments only. */
export function levelTotalInvested(investments: InvestmentLike[]): number {
  return investments.reduce((sum, inv) => {
    const status = String(inv.status ?? "active").toLowerCase()
    if (status !== "active" && status !== "completed") return sum
    return sum + toNumber(inv.amount)
  }, 0)
}

export function getLevel(totalInvested: number): LevelInfo {
  const total = Number.isFinite(totalInvested) ? Math.max(0, totalInvested) : 0
  if (total >= 10000) {
    return { level: 3, levelNameKey: "level3", nextLevelNameKey: null, progress: 1, amountToNext: 0, bandMin: 10000, bandMax: null }
  }
  if (total >= 1000) {
    return {
      level: 2,
      levelNameKey: "level2",
      nextLevelNameKey: "level3",
      progress: (total - 1000) / (10000 - 1000),
      amountToNext: 10000 - total,
      bandMin: 1000,
      bandMax: 9999,
    }
  }
  if (total >= 100) {
    return {
      level: 1,
      levelNameKey: "level1",
      nextLevelNameKey: "level2",
      progress: (total - 100) / (1000 - 100),
      amountToNext: 1000 - total,
      bandMin: 100,
      bandMax: 999,
    }
  }
  return { level: 0, levelNameKey: null, nextLevelNameKey: "level1", progress: total / 100, amountToNext: 100 - total, bandMin: 0, bandMax: 99 }
}
