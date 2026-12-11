"use client"

/**
 * Share controls for the public iPhone draw offer page. The link opens
 * without login, so anyone can view the offer from WhatsApp/Facebook.
 */
import { useEffect, useRef, useState } from "react"
import { Check, Link2, MessageCircle } from "lucide-react"

import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { Button } from "@/components/ui/button"
import { SEO_ORIGIN } from "@/lib/seo"

export const DRAW_SHARE_URL = `${SEO_ORIGIN}/iphone-draw`

export function DrawShareButtons({ showCopy = true }: { showCopy?: boolean }) {
  const { t } = useZamzamLanguage()
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${t.draw.shareText} ${DRAW_SHARE_URL}`)}`

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(DRAW_SHARE_URL)
    } catch {
      // Clipboard can be unavailable in some in-app browsers; fall back
      // to a temporary textarea so the tap still does something useful.
      const textarea = document.createElement("textarea")
      textarea.value = DRAW_SHARE_URL
      textarea.style.position = "fixed"
      textarea.style.opacity = "0"
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand("copy")
      } catch {
        // Leave the visible URL text for manual copying.
      }
      document.body.removeChild(textarea)
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 2500)
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        asChild
        size="lg"
        className="min-h-11 bg-[#128C4B] font-semibold text-white hover:bg-[#0E7A3F]"
      >
        <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          {t.draw.shareWhatsApp}
        </a>
      </Button>
      {showCopy ? (
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={copyLink}
          aria-live="polite"
          className="min-h-11 border-[#C9A227]/60 font-semibold"
        >
          {copied ? (
            <Check className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Link2 className="h-5 w-5" aria-hidden="true" />
          )}
          {copied ? t.draw.linkCopied : t.draw.copyLink}
        </Button>
      ) : null}
    </div>
  )
}
