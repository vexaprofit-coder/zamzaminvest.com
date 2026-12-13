"use client"

/**
 * Zamzam Invest — iPhone lucky draw promo (2026-12-04, item I).
 * Homepage section: every eligible customer (New Year Offer: $100+
 * total invested OR 5+ paid referrals) is entered automatically. Prize (upgraded
 * 2026-12-12): 8 phones — 4x iPhone 17 Pro Max + 4x iPhone 18 Pro Max
 * in different colours, 8 winners; no entry cap. The entered count is
 * not displayed (owner decision 2026-12-13). GET /api/draw/status says,
 * when signed in, whether THIS
 * user is entered and their progress. Draw date: to be announced.
 */
import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"

import { useAuth } from "@/contexts/auth-context"
import { getFirebaseAuth } from "@/lib/firebase"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { DrawShareButtons } from "@/components/draw-share-buttons"
import { DrawProgress, type DrawProgressData } from "@/components/draw-progress"
import { IPHONE_18_IMAGE_DATA_URI } from "@/lib/iphone18-image"
import { Smartphone } from "lucide-react"

interface DrawStatus {
  entered: boolean
  progress: DrawProgressData | null
}

export function IphoneDrawPromo() {
  const { user, loading: authLoading } = useAuth()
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
        if (!cancelled) setStatus(response.ok && result ? result : null)
      } catch {
        if (!cancelled) setStatus(null)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  return (
    <section id="lucky-draw" className="scroll-mt-28">
      <div className="overflow-hidden rounded-3xl border border-[#C9A227]/40 bg-gradient-to-br from-[#052E28] via-[#0B2E26] to-[#052E28] text-white">
        <div className="grid items-center gap-6 p-6 sm:p-10 md:grid-cols-[1fr_320px]">
          <div>
            <Badge className="bg-[#E8C15A] text-black hover:bg-[#E8C15A]">{t.draw.title}</Badge>
            <h2 className="mt-4 text-2xl font-bold leading-tight sm:text-3xl">{t.draw.description}</h2>
            <p className="mt-3 inline-flex rounded-full bg-[#E8C15A]/15 px-3 py-1.5 text-sm font-semibold text-[#E8C15A]">{t.draw.prizeLine}</p>
            <p className="mt-3 text-sm leading-relaxed text-white/75">
              {status ? (
                <>
                  <span className="font-semibold text-white">{t.draw.entriesOpen}</span>
                  {" · "}
                  {t.draw.eligibilityExplained}
                </>
              ) : (
                t.draw.eligibilityRequired
              )}
            </p>
            {status?.entered ? (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-400/20 px-3 py-1.5 text-sm font-semibold text-emerald-300">
                <Smartphone className="h-4 w-4" /> {t.draw.entered}
              </p>
          ) : status && user ? (
              <p className="mt-3 text-sm text-white/75">{t.draw.notEntered}</p>
            ) : null}
            {status?.progress && !status.entered ? (
              <DrawProgress progress={status.progress} />
            ) : null}
            <p className="mt-2 text-xs text-white/60">{t.draw.drawDateTba}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {authLoading ? (
                <span aria-hidden="true" className="h-11 w-48 animate-pulse rounded-md bg-white/10" />
              ) : (
                <Button asChild size="lg" className="min-h-11 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]">
                  <Link href={user ? "/performance" : "/invest"}>{user ? t.draw.checkPerformance : t.nav.invest}</Link>
                </Button>
              )}
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-11 border-white/40 bg-transparent font-semibold text-white hover:bg-white/10 hover:text-white"
              >
                <Link href="/iphone-draw">{t.draw.viewOffer}</Link>
              </Button>
              <DrawShareButtons showCopy={false} />
            </div>
          </div>
          <div className="relative mx-auto grid w-full max-w-[320px] grid-cols-2 gap-3">
            <figure>
              <Image
                src="/images/iphone-17-pro-max.webp"
                alt="iPhone 17 Pro Max"
                width={640}
                height={640}
                className="aspect-square h-auto w-full rounded-2xl object-cover"
                priority={false}
              />
              <figcaption className="mt-2 text-center text-xs font-semibold text-white/80">4× iPhone 17 Pro Max</figcaption>
            </figure>
            <figure>
              {/* Plain img: owner photo embedded as data URI until binary upload. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={IPHONE_18_IMAGE_DATA_URI}
                alt="iPhone 18 Pro Max colours"
                width={447}
                height={447}
                className="aspect-square h-auto w-full rounded-2xl object-cover"
              />
              <figcaption className="mt-2 text-center text-xs font-semibold text-white/80">4× iPhone 18 Pro Max</figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  )
}
