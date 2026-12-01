import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

interface PageShellProps {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export function PageShell({ eyebrow, title, description, actions, children, className }: PageShellProps) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl space-y-6 px-4 pb-24 pt-6 sm:px-6", className)}>
      <section className="relative overflow-hidden rounded-[28px] border border-border/70 bg-card/85 p-6 shadow-[0_24px_80px_-48px_rgba(15,23,42,0.45)] backdrop-blur md:p-8">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/60 to-transparent" />
        <div className="absolute -right-16 -top-20 h-44 w-44 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="absolute -left-14 bottom-0 h-40 w-40 rounded-full bg-sky-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-3">
            {eyebrow ? (
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-emerald-600 dark:text-emerald-300">
                {eyebrow}
              </p>
            ) : null}
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{title}</h1>
              {description ? <p className="text-sm text-muted-foreground sm:text-base">{description}</p> : null}
            </div>
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
        </div>
      </section>
      {children}
    </div>
  )
}
