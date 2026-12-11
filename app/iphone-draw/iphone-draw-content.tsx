"use client"

/**
 * Public, shareable iPhone 17 Pro Max draw offer page. Anyone can open
 * it without login (e.g. from a WhatsApp share). The live N/10 count
 * comes from GET /api/draw/status; if that fails we show neutral copy
 * instead of a wrong number. Draw/gift stay live and ungated.
 */
import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Smartphone } from "lucide-react"

import { useAuth } from "@/contexts/auth-context"
import { getFirebaseAuth } from "@/lib/firebase"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { DrawShareButtons } from "@/components/draw-share-buttons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface DrawStatus {
  level3Count: number
  maxEntries: number
  spotsLeft: number
  entered: boolean
  rank: number | null
}

export function IphoneDrawContent() {
  const { user } = useAuth()
  const { t } = useZamzamLanguage()
  const [status, setStatus] = useState<DrawStatus | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const auth = getFirebaseAuth()
        const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
        const response = await fetch("/api/draw/status", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        const result = await response.json().catch(() => null)
        if (!cancelled) {
          setStatus(
            response.ok && result && typeof result.level3Count === "number" ? result : null,
          )
        }
      } catch {
        if (!cancelled) setStatus(null)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  const steps = [
    { title: t.draw.step1Title, text: t.draw.step1Text },
    { title: t.draw.step2Title, text: t.draw.step2Text },
    { title: t.draw.step3Title, text: t.draw.step3Text },
    { title: t.draw.step4Title, text: t.draw.step4Text },
  ]

  const filledPercent = status
    ? Math.min(100, Math.max(0, (status.level3Count / status.maxEntries) * 100))
    : 0

  return (
    <article className="mx-auto w-full max-w-4xl space-y-8">
      <header className="overflow-hidden rounded-3xl border border-[#C9A227]/40 bg-gradient-to-br from-[#052E28] via-[#0B2E26] to-[#052E28] text-white">
        <div className="grid items-center gap-6 p-6 sm:p-10 md:grid-cols-[1fr_320px]">
          <div className="min-w-0">
            <Badge className="bg-[#E8C15A] text-black hover:bg-[#E8C15A]">{t.draw.title}</Badge>
            <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">
              {t.draw.description}
            </h1>

            {status ? (
              <div className="mt-5">
                <p className="text-sm text-white/80">
                  <span className="text-base font-bold text-[#E8C15A]">
                    {status.level3Count}/{status.maxEntries}
                  </span>{" "}
                  {t.draw.spotsFilled}
                  {" · "}
                  {status.spotsLeft > 0
                    ? `${status.spotsLeft} ${t.draw.spotsLeft}`
                    : t.draw.spotsFull}
                </p>
                <div
                  className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/15"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={status.maxEntries}
                  aria-valuenow={Math.min(status.level3Count, status.maxEntries)}
                  aria-label={`${status.level3Count}/${status.maxEntries} ${t.draw.spotsFilled}`}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] motion-safe:transition-[width] motion-safe:duration-500"
                    style={{ width: `${filledPercent}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-white/60">{t.draw.level3Explained}</p>
              </div>
            ) : (
              <p className="mt-5 text-sm text-white/80">{t.draw.level3Required}</p>
            )}

            {status?.entered ? (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-400/20 px-3 py-1.5 text-sm font-semibold text-emerald-300">
                <Smartphone className="h-4 w-4" aria-hidden="true" /> {t.draw.entered}
              </p>
            ) : null}

            <p className="mt-3 text-xs text-white/60">{t.draw.drawDateTba}</p>

            <div className="mt-6 flex flex-wrap gap-2">
              <Button
                asChild
                size="lg"
                className="min-h-11 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
              >
                <Link href="/register">{t.nav.register}</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-11 border-white/40 bg-transparent font-semibold text-white hover:bg-white/10 hover:text-white"
              >
                <Link href="/login">{t.nav.login}</Link>
              </Button>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[320px]">
            <Image
              src="/images/iphone-17-pro-max.webp"
              alt="iPhone 17 Pro Max"
              width={768}
              height={768}
              className="h-auto w-full rounded-2xl object-cover"
              priority
            />
          </div>
        </div>
      </header>

      <section aria-labelledby="how-to-enter" className="space-y-4">
        <h2 id="how-to-enter" className="text-2xl font-bold">
          {t.draw.howToEnter}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#052E28] text-sm font-bold text-[#E8C15A] dark:bg-[#E8C15A] dark:text-black">
                {index + 1}
              </span>
              <h3 className="mt-3 font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg" className="min-h-11 font-semibold">
            <Link href="/investment-plan">{t.draw.seePlan}</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="min-h-11 font-semibold">
            <Link href="/deposit/guide">{t.nav.guides}</Link>
          </Button>
        </div>
      </section>

      <section
        aria-labelledby="share-offer"
        className="space-y-3 rounded-3xl border border-[#C9A227]/40 bg-card p-6 sm:p-8"
      >
        <h2 id="share-offer" className="text-2xl font-bold">
          {t.draw.shareTitle}
        </h2>
        <p className="text-sm text-muted-foreground">{t.draw.shareHint}</p>
        <p className="break-all rounded-xl bg-muted px-4 py-3 text-sm font-medium text-[#765615] dark:text-[#E8C15A]">
          https://www.zamzaminvest.com/iphone-draw
        </p>
        <DrawShareButtons />
      </section>

      <footer className="space-y-2 pb-2 text-sm text-muted-foreground">
        <p>{t.draw.honestNote}</p>
        <p>
          <Link
            href="/risk-disclosure"
            className="inline-flex min-h-11 items-center font-medium text-[#765615] underline-offset-4 hover:underline dark:text-[#E8C15A]"
          >
            {t.draw.readRisk}
          </Link>
        </p>
      </footer>
    </article>
  )
}
