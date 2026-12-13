import type { Metadata } from "next"

// Production redirects the apex to www; use the final origin in search signals.
export const SEO_ORIGIN = "https://www.zamzaminvest.com"
export const SITE_NAME = "Zamzam Invest"
const SOCIAL_IMAGE = { url: "/zamzam-logo.png", alt: SITE_NAME }

export const PUBLIC_INDEX_PATHS = [
  "/", "/about", "/zamzam-brothers", "/investment-plan", "/iphone-draw", "/market-guides",
  "/deposit/guide", "/contact", "/compliance", "/risk-disclosure",
  "/help/sign-in", "/help/payment-status", "/video-guides",
  "/terms-of-service", "/privacy-policy",
] as const

export function publicMetadata(
  path: typeof PUBLIC_INDEX_PATHS[number],
  title: string,
  description: string,
  image?: { url: string; alt: string },
): Metadata {
  const url = path === "/" ? `${SEO_ORIGIN}/` : `${SEO_ORIGIN}${path}`
  const socialImage = image ?? SOCIAL_IMAGE
  return {
    title,
    description,
    alternates: { canonical: path === "/" ? new URL("/", SEO_ORIGIN) : url },
    openGraph: { type: "website", url, siteName: SITE_NAME, title, description, images: [socialImage] },
    twitter: { card: "summary_large_image", title, description, images: [socialImage.url] },
  }
}
