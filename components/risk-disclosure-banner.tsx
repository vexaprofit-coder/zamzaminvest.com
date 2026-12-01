import Link from "next/link"
import { AlertCircle } from 'lucide-react'
import { RISK_WARNING_PARAGRAPHS } from "@/lib/marketing-content"

export function RiskDisclosureBanner() {
  return (
    <section className="mb-8 rounded-[28px] border-2 border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-700 dark:bg-emerald-900/20 sm:p-6">
      <div className="flex items-start gap-4">
        <div className="bg-emerald-100 dark:bg-emerald-800 rounded-full p-2 mt-1 flex-shrink-0">
          <AlertCircle className="h-6 w-6 text-emerald-600 dark:text-emerald-300" />
        </div>
        <div>
          <h3 className="mb-2 text-lg font-bold text-emerald-900 dark:text-emerald-200">
            Important Risk Disclosure
          </h3>
          <div className="mb-3 space-y-2 text-emerald-800 dark:text-emerald-300">
            {RISK_WARNING_PARAGRAPHS.slice(0, 2).map((paragraph) => (
              <p key={paragraph} className="text-sm leading-7">
                {paragraph}
              </p>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/risk-disclosure"
              className="text-sm bg-emerald-200 hover:bg-emerald-300 dark:bg-emerald-800 dark:hover:bg-emerald-700 text-emerald-900 dark:text-emerald-100 px-3 py-1 rounded-full transition-colors font-medium"
            >
              Full Risk Disclosure
            </Link>
            <Link
              href="/terms-of-service"
              className="text-sm bg-emerald-200 hover:bg-emerald-300 dark:bg-emerald-800 dark:hover:bg-emerald-700 text-emerald-900 dark:text-emerald-100 px-3 py-1 rounded-full transition-colors font-medium"
            >
              Terms of Service
            </Link>
            <Link
              href="/compliance"
              className="text-sm bg-emerald-200 hover:bg-emerald-300 dark:bg-emerald-800 dark:hover:bg-emerald-700 text-emerald-900 dark:text-emerald-100 px-3 py-1 rounded-full transition-colors font-medium"
            >
              Compliance Information
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
