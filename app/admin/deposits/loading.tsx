import { Loader2 } from "lucide-react"

export default function DepositsLoading() {
  return (
    <div className="container mx-auto py-10 flex flex-col items-center justify-center min-h-[60vh]">
      <Loader2 className="h-16 w-16 animate-spin text-primary" />
      <h2 className="mt-4 text-xl font-semibold">Loading Deposits...</h2>
      <p className="text-gray-500 dark:text-gray-400 mt-2">Please wait while we fetch the deposit data</p>
    </div>
  )
}
