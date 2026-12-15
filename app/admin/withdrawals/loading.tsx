export default function WithdrawalsLoading() {
  return (
    <div className="adm-page space-y-6">
      <div className="h-32 animate-pulse rounded-3xl" />

      <div className="adm-stagger grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-3xl" />
        ))}
      </div>

      <div className="rounded-3xl border border-slate-200/80 bg-white/80 p-6 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <div className="h-7 w-48 animate-pulse rounded-xl" />
        <div className="mt-2 h-4 w-64 animate-pulse rounded-xl" />

        <div className="mt-6 h-11 animate-pulse rounded-2xl" />
        <div className="mt-4 flex flex-wrap gap-2.5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-11 w-28 animate-pulse rounded-full" />
          ))}
        </div>

        <div className="mt-6 space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  )
}
