import { Loader2 } from "lucide-react"

export default function DepositsLoading() {
  return (
    <div className="adm-page space-y-6">
      <div className="h-32 animate-pulse rounded-3xl" />
      <div className="adm-stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="h-36 animate-pulse rounded-3xl" />
        <div className="h-36 animate-pulse rounded-3xl" />
        <div className="h-36 animate-pulse rounded-3xl" />
        <div className="h-36 animate-pulse rounded-3xl" />
      </div>
      <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white/80 px-6 py-14 text-center shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <Loader2 className="h-14 w-14 animate-spin text-emerald-500" />
        <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">Loading Deposits...</h2>
        <p className="mt-2 text-slate-500 dark:text-slate-400">Please wait while we fetch the deposit data</p>
      </div>
    </div>
  )
}
