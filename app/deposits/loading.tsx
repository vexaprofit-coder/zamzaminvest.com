import { RowsSkeleton } from "@/components/ui/page-skeletons"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Route-level loading UI for /deposits — theme-aware skeletons matching the
 * real page (header, action buttons, history card). Shown only while the
 * route segment loads; the page itself renders its shell immediately and
 * skeletons only the history rows.
 */
export default function DepositsLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-24 pt-6 sm:px-6">
      <div className="space-y-3 rounded-[28px] border border-border/70 bg-card/85 p-6 md:p-8" aria-hidden="true">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="flex flex-wrap gap-2" aria-hidden="true">
        <Skeleton className="h-10 w-32 rounded-md" />
        <Skeleton className="h-10 w-24 rounded-md" />
      </div>
      <div className="space-y-3 rounded-xl border border-border/70 bg-card/85 p-5">
        <Skeleton className="h-6 w-48" />
        <RowsSkeleton count={3} />
      </div>
    </div>
  )
}
