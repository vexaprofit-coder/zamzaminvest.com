"use client"

/**
 * Public video guide page. Anyone can open it without login.
 *
 * OWNER: after uploading each guide video to YouTube, paste its video ID
 * below (the part after "watch?v=" or "youtu.be/" in the YouTube link).
 * Example: signup: { en: "dQw4w9WgXcQ", ur: "", ar: "" }
 * Leave an ID empty ("") and that card shows a clean "Video coming soon"
 * panel instead of a player. No other code change is needed.
 *
 * Optional: VIDEO_MP4_SOURCES is a fallback for hosting a video file
 * directly (full URL or a path under /public). It is only used when the
 * matching YouTube ID above is empty. Leave empty to use YouTube only.
 *
 * UX (2026-12-13 first-time-user check): the player is width-capped and
 * centered so heading + language switch + player fit together on mobile;
 * before play we show the YouTube thumbnail with our own play button and
 * only load the iframe on click (no stretched YouTube play icon or
 * clipped title bar); coming-soon slots never borrow another language's
 * thumbnail (the deposit EN thumbnail shows a QR code); card heading,
 * text and coming-soon message follow the card's selected language.
 */
import { useEffect, useState } from "react"
import Link from "next/link"
import { Clock, Play } from "lucide-react"

import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  getZamzamDictionary,
  isRtlLanguage,
  type ZamzamLanguage,
} from "@/lib/zamzam-i18n"

type VideoTopic = "signup" | "login" | "dashboard" | "deposit" | "withdrawal"

// Paste YouTube video IDs here after uploading (see note at top of file).
const VIDEO_IDS: Record<VideoTopic, Record<ZamzamLanguage, string>> = {
  signup: { en: "kpq95RC1_oo", ur: "eOUWE8ZfsKQ", ar: "zDQyGzfuNxY" },
  login: { en: "HcZ0HgSGHbc", ur: "Lbn2EggYgW4", ar: "jCUSe4Ca8GQ" },
  dashboard: { en: "OAgvFa2A3lk", ur: "1X3YRysT3Kk", ar: "mpiIRPzehng" },
  deposit: { en: "FCVNo79r6S8", ur: "", ar: "" },
  withdrawal: { en: "as6YH12Ahrw", ur: "CwCV9ubxMo8", ar: "LoratM5jtmY" },
}

// Optional direct MP4 fallback per video (used only if the YouTube ID is empty).
const VIDEO_MP4_SOURCES: Record<VideoTopic, Record<ZamzamLanguage, string>> = {
  signup: { en: "", ur: "", ar: "" },
  login: { en: "", ur: "", ar: "" },
  dashboard: { en: "", ur: "", ar: "" },
  deposit: { en: "", ur: "", ar: "" },
  withdrawal: { en: "", ur: "", ar: "" },
}

const LANGUAGE_OPTIONS: { code: ZamzamLanguage; label: string }[] = [
  { code: "en", label: "English" },
  { code: "ur", label: "اردو" },
  { code: "ar", label: "العربية" },
]

const TOPICS: VideoTopic[] = ["signup", "login", "dashboard", "deposit", "withdrawal"]

function VideoCard({ topic }: { topic: VideoTopic }) {
  const { lang } = useZamzamLanguage()
  const [videoLang, setVideoLang] = useState<ZamzamLanguage>(lang)
  const [playing, setPlaying] = useState(false)

  // Follow the site language until the visitor picks a video language;
  // a later site-language change re-syncs the card.
  useEffect(() => {
    setVideoLang(lang)
    setPlaying(false)
  }, [lang])

  // Card text follows the card's selected language, not the site language.
  const vg = getZamzamDictionary(videoLang).videoGuides
  const title = vg[`${topic}Title`]
  const text = vg[`${topic}Text`]
  const rtl = isRtlLanguage(videoLang)

  const youtubeId = VIDEO_IDS[topic][videoLang].trim()
  const mp4Src = VIDEO_MP4_SOURCES[topic][videoLang].trim()

  const pickLanguage = (code: ZamzamLanguage) => {
    setVideoLang(code)
    setPlaying(false)
  }

  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col rounded-3xl border border-[#C9A227]/40 bg-card p-4 sm:p-5"
    >
      <div dir={rtl ? "rtl" : "ltr"} className={rtl ? "text-right" : undefined}>
        <h2 className="text-lg font-bold leading-snug">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
      </div>

      <div
        dir="ltr"
        className="mt-4 flex max-w-full flex-wrap gap-1 self-start rounded-full border border-black/15 bg-black/5 p-1 dark:border-white/25 dark:bg-white/10"
        role="group"
        aria-label={`${vg.chooseLanguage}: ${title}`}
      >
        {LANGUAGE_OPTIONS.map((option) => (
          <button
            key={option.code}
            type="button"
            onClick={() => pickLanguage(option.code)}
            aria-pressed={videoLang === option.code}
            lang={option.code}
            className={`min-h-11 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
              videoLang === option.code
                ? "bg-[#E8C15A] text-black shadow-sm"
                : "text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="relative mx-auto mt-4 aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-2xl bg-[#052E28]">
        {youtubeId && playing ? (
          <iframe
            key={youtubeId}
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?rel=0&autoplay=1&mute=1&playsinline=1`}
            title={`${title} (${LANGUAGE_OPTIONS.find((o) => o.code === videoLang)?.label ?? videoLang})`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : youtubeId ? (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`${vg.playVideo}: ${title}`}
            className="group absolute inset-0 h-full w-full cursor-pointer"
          >
            {/* YouTube thumbnail facade; iframe loads only on click. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/hqdefault.jpg`}
              alt=""
              width={480}
              height={360}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <span className="absolute inset-0 bg-black/25 transition-colors group-hover:bg-black/35" aria-hidden="true" />
            <span
              className="absolute left-1/2 top-1/2 inline-flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#E8C15A] text-black shadow-lg transition-transform group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              aria-hidden="true"
            >
              <Play className="ms-1 h-8 w-8 fill-current" />
            </span>
          </button>
        ) : mp4Src ? (
          <video
            key={mp4Src}
            src={mp4Src}
            controls
            preload="metadata"
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            dir={rtl ? "rtl" : "ltr"}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#0B2E26] to-[#052E28] p-6 text-center text-white"
          >
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full border border-[#E8C15A]/60 bg-white/5 text-[#E8C15A]">
              <Clock className="h-8 w-8" aria-hidden="true" />
            </span>
            <p className="text-base font-bold">{vg.comingSoon}</p>
            <p className="text-sm text-white/85">{vg.comingSoonHint}</p>
          </div>
        )}
      </div>
    </section>
  )
}

export function VideoGuidesContent() {
  const { user, loading: authLoading } = useAuth()
  const { t } = useZamzamLanguage()

  // Signed-in users get a dashboard CTA, never Create account; while
  // auth resolves the account link is omitted so guest CTAs don't flash.
  const helpLinks = [
    ...(authLoading
      ? []
      : [user ? { href: "/dashboard", label: t.nav.dashboard } : { href: "/register", label: t.nav.register }]),
    { href: "/deposit/guide", label: t.videoGuides.depositGuide },
    { href: "/help/sign-in", label: t.videoGuides.signInHelp },
    { href: "/help/payment-status", label: t.videoGuides.paymentHelp },
    { href: "/iphone-draw", label: t.draw.footerLabel },
  ]

  return (
    <article className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8">
      <header className="overflow-hidden rounded-3xl border border-[#C9A227]/40 bg-gradient-to-br from-[#052E28] via-[#0B2E26] to-[#052E28] p-6 text-white sm:p-10">
        <Badge className="bg-[#E8C15A] text-black hover:bg-[#E8C15A]">
          {t.videoGuides.footerLabel}
        </Badge>
        <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">
          {t.videoGuides.title}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
          {t.videoGuides.intro}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          {authLoading ? (
            <span aria-hidden="true" className="h-11 w-48 animate-pulse rounded-md bg-white/10" />
          ) : (
            <Button
              asChild
              size="lg"
              className="min-h-11 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
            >
              {user ? (
                <Link href="/dashboard">{t.nav.dashboard}</Link>
              ) : (
                <Link href="/register">{t.nav.register}</Link>
              )}
            </Button>
          )}
          <Button
            asChild
            size="lg"
            variant="outline"
            className="min-h-11 border-white/40 bg-transparent font-semibold text-white hover:bg-white/10 hover:text-white"
          >
            <Link href="/deposit/guide">{t.videoGuides.depositGuide}</Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {TOPICS.map((topic) => (
          <VideoCard key={topic} topic={topic} />
        ))}
      </div>

      <section
        aria-labelledby="video-guides-help"
        className="space-y-3 rounded-3xl border border-[#C9A227]/40 bg-card p-6 sm:p-8"
      >
        <h2 id="video-guides-help" className="text-2xl font-bold">
          {t.videoGuides.moreHelpTitle}
        </h2>
        <div className="flex flex-wrap gap-2">
          {helpLinks.map((link) => (
            <Button
              key={link.href}
              asChild
              variant="outline"
              className="min-h-11 font-semibold"
            >
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
        </div>
      </section>
    </article>
  )
}
