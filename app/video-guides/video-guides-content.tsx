"use client"

/**
 * Public video guide page. Anyone can open it without login.
 *
 * OWNER: after uploading each guide video to YouTube, paste its video ID
 * below (the part after "watch?v=" or "youtu.be/" in the YouTube link).
 * Example: signup: { en: "dQw4w9WgXcQ", ur: "", ar: "" }
 * Leave an ID empty ("") and that card shows a "Video coming soon"
 * poster instead of a player. No other code change is needed.
 *
 * Optional: VIDEO_MP4_SOURCES is a fallback for hosting a video file
 * directly (full URL or a path under /public). It is only used when the
 * matching YouTube ID above is empty. Leave empty to use YouTube only.
 */
import { useEffect, useState } from "react"
import Link from "next/link"
import { Play } from "lucide-react"

import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { ZamzamLanguage } from "@/lib/zamzam-i18n"

type VideoTopic = "signup" | "login" | "dashboard" | "deposit" | "withdrawal"

// Paste YouTube video IDs here after uploading (see note at top of file).
const VIDEO_IDS: Record<VideoTopic, Record<ZamzamLanguage, string>> = {
  signup: { en: "kpq95RC1_oo", ur: "eOUWE8ZfsKQ", ar: "zDQyGzfuNxY" },
  login: { en: "HcZ0HgSGHbc", ur: "Lbn2EggYgW4", ar: "jCUSe4Ca8GQ" },
  dashboard: { en: "OAgvFa2A3lk", ur: "1X3YRysT3Kk", ar: "mpiIRPzehng" },
  deposit: { en: "FCVNo79r6S8", ur: "", ar: "" },
  withdrawal: { en: "", ur: "", ar: "" },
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
  { code: "en", label: "EN" },
  { code: "ur", label: "UR" },
  { code: "ar", label: "AR" },
]

function VideoCard({
  topic,
  title,
  text,
}: {
  topic: VideoTopic
  title: string
  text: string
}) {
  const { lang, t } = useZamzamLanguage()
  const [videoLang, setVideoLang] = useState<ZamzamLanguage>(lang)
  const [posterFailed, setPosterFailed] = useState(false)

  // Follow the site language until the visitor picks a video language;
  // a later site-language change re-syncs the card.
  useEffect(() => {
    setVideoLang(lang)
  }, [lang])

  const youtubeId = VIDEO_IDS[topic][videoLang].trim()
  const mp4Src = VIDEO_MP4_SOURCES[topic][videoLang].trim()
  // Poster files are binary and may not be deployed; prefer the YouTube
  // thumbnail of this language's video, else any uploaded language of the
  // same topic (e.g. deposit UR/AR pending upload shows the EN thumbnail).
  const posterVideoId =
    youtubeId ||
    VIDEO_IDS[topic].en.trim() ||
    VIDEO_IDS[topic].ur.trim() ||
    VIDEO_IDS[topic].ar.trim()
  const poster = posterVideoId
    ? `https://i.ytimg.com/vi/${encodeURIComponent(posterVideoId)}/hqdefault.jpg`
    : `/videos/posters/${topic}.jpg`

  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col rounded-3xl border border-[#C9A227]/40 bg-card p-4 sm:p-5"
    >
      <h2 className="text-lg font-bold leading-snug">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>

      <div
        className="mt-4 flex flex-wrap gap-1 self-start rounded-full border border-black/15 bg-black/5 p-1 dark:border-white/25 dark:bg-white/10"
        role="group"
        aria-label={`${t.videoGuides.chooseLanguage}: ${title}`}
      >
        {LANGUAGE_OPTIONS.map((option) => (
          <button
            key={option.code}
            type="button"
            onClick={() => {
              setVideoLang(option.code)
              setPosterFailed(false)
            }}
            aria-pressed={videoLang === option.code}
            className={`min-h-11 min-w-11 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
              videoLang === option.code
                ? "bg-[#E8C15A] text-black shadow-sm"
                : "text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="relative mx-auto mt-4 aspect-[9/16] w-full max-w-[360px] overflow-hidden rounded-2xl bg-[#052E28]">
        {youtubeId ? (
          <iframe
            key={youtubeId}
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?rel=0`}
            title={`${title} (${videoLang.toUpperCase()})`}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : mp4Src ? (
          <video
            key={mp4Src}
            src={mp4Src}
            poster={posterFailed ? undefined : poster}
            controls
            preload="metadata"
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <>
            {!posterFailed ? (
              // Plain img so a missing poster file (binary upload pending)
              // degrades to the green panel below instead of a broken icon.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={poster}
                alt=""
                width={540}
                height={960}
                loading="lazy"
                onError={() => setPosterFailed(true)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : null}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 p-6 text-center text-white">
              <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#E8C15A] text-black">
                <Play className="ms-1 h-8 w-8" aria-hidden="true" />
              </span>
              <p className="text-base font-bold">{t.videoGuides.comingSoon}</p>
              <p className="text-sm text-white/85">{t.videoGuides.comingSoonHint}</p>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

export function VideoGuidesContent() {
  const { t } = useZamzamLanguage()

  const topics: { topic: VideoTopic; title: string; text: string }[] = [
    { topic: "signup", title: t.videoGuides.signupTitle, text: t.videoGuides.signupText },
    { topic: "login", title: t.videoGuides.loginTitle, text: t.videoGuides.loginText },
    { topic: "dashboard", title: t.videoGuides.dashboardTitle, text: t.videoGuides.dashboardText },
    { topic: "deposit", title: t.videoGuides.depositTitle, text: t.videoGuides.depositText },
    { topic: "withdrawal", title: t.videoGuides.withdrawalTitle, text: t.videoGuides.withdrawalText },
  ]

  const helpLinks = [
    { href: "/register", label: t.nav.register },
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
            <Link href="/deposit/guide">{t.videoGuides.depositGuide}</Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {topics.map((item) => (
          <VideoCard key={item.topic} topic={item.topic} title={item.title} text={item.text} />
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
