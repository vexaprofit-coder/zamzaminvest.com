import type { Metadata } from "next"

// Production redirects the apex to www; use the final origin in search signals.
export const SEO_ORIGIN = "https://www.zamzaminvest.com"
export const SITE_NAME = "Zamzam Invest"
const SOCIAL_IMAGE = { url: "/zamzam-logo.png", alt: SITE_NAME }

export const PUBLIC_INDEX_PATHS = [
  "/", "/about", "/zamzam-brothers", "/investment-plan", "/market-guides",
  "/deposit/guide", "/contact", "/compliance", "/risk-disclosure",
  "/help/sign-in", "/help/payment-status",
  "/terms-of-service", "/privacy-policy",
] as const

export function publicMetadata(path: typeof PUBLIC_INDEX_PATHS[number], title: string, description: string): Metadata {
  const url = path === "/" ? `${SEO_ORIGIN}/` : `${SEO_ORIGIN}${path}`
  return {
    title,
    description,
    alternates: { canonical: path === "/" ? new URL("/", SEO_ORIGIN) : url },
    openGraph: { type: "website", url, siteName: SITE_NAME, title, description, images: [SOCIAL_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SOCIAL_IMAGE.url] },
  }
}
