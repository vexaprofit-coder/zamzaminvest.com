import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/**
 * Shared loading skeletons (2026-12-04, Task E — page load speed).
 *
 * Pattern: every user page renders its PageShell + static chrome
 * immediately and shows these skeletons only where data is still loading,
 * instead of returning a bare "Loading…" card that blocks first paint.
 * The skeletons are theme-aware (bg-muted) so they work in dark (default)
 * and light mode. No new user-facing strings — skeletons carry no text.
 */

/** Grid of stat-card placeholders. Matches the 4-stat grids on dashboard/wallet. */
export function StatCardsSkeleton({
  count = 4,
  gridClassName = "grid gap-3 sm:grid-cols-2 lg:grid-cols-4",
}: {
  count?: number
  gridClassName?: string
}) {
  return (
    <div className={gridClassName} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-[92px] rounded-xl" />
      ))}
    </div>
  )
}

/** Stack of list-row placeholders (transactions, investments, notifications…). */
export function RowsSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-[68px] w-full rounded-2xl" />
      ))}
    </div>
  )
}

/** Single big-value placeholder for a stat card whose label is static. */
export function StatValueSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("mt-2 h-8 w-28", className)} aria-hidden="true" />
}
