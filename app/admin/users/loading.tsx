import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="adm-page space-y-6">
      {/* Header panel */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/75 p-6 shadow-[0_20px_50px_-32px_rgba(30,41,82,0.55)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/65 md:p-7">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-500 to-blue-500" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2.5">
            <Skeleton className="h-8 w-56 rounded-xl" />
            <Skeleton className="h-4 w-72 max-w-full rounded-lg" />
          </div>
          <div className="flex gap-2.5">
            <Skeleton className="h-11 w-28 rounded-full" />
            <Skeleton className="h-11 w-28 rounded-xl" />
            <Skeleton className="h-11 w-32 rounded-xl" />
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="adm-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-3xl border-2 border-slate-200/80 bg-white/80 p-5 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70"
          >
            <Skeleton className="h-12 w-12 rounded-2xl" />
            <Skeleton className="mt-4 h-3 w-24 rounded-md" />
            <Skeleton className="mt-2 h-8 w-16 rounded-lg" />
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="space-y-4 rounded-3xl border border-slate-200/80 bg-white/80 p-4 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row">
          <Skeleton className="h-11 flex-1 rounded-xl" />
          <div className="flex gap-2">
            <Skeleton className="h-11 w-[180px] rounded-xl" />
            <Skeleton className="h-11 w-[180px] rounded-xl" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-11 w-32 rounded-full" />
          ))}
        </div>
      </div>

      {/* Users table */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <div className="space-y-2 p-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div className="flex items-center gap-4">
                <Skeleton className="h-11 w-11 rounded-2xl" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-[200px] max-w-[40vw] rounded-md" />
                  <Skeleton className="h-4 w-[150px] max-w-[32vw] rounded-md" />
                </div>
              </div>
              <Skeleton className="h-7 w-24 shrink-0 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
