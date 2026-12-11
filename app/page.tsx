import type { Metadata } from "next"
import HomeContent from "./home-content"
import { SEO_ORIGIN, SITE_NAME } from "@/lib/seo"

const title = "Zamzam Invest - Invest in Zamzam Brothers Projects | Dubai"
const description =
  "Invest in Zamzam Brothers projects in Dubai and the Gulf — Property, Mobile & Electronics Trading, Trading, Perfumes and Dual Nationality / Citizenship. Expected target return 60% to 120% over 60 days depending on your tier. Returns are not guaranteed and capital is at risk."
const socialDescription = description

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title,
    description: socialDescription,
    images: [{ url: "/zamzam-logo.png", width: 1200, height: 630, alt: "Zamzam Invest Logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: socialDescription,
    images: ["/zamzam-logo.png"],
    creator: "@zamzaminvest",
  },
}

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SEO_ORIGIN}/#website`,
  url: `${SEO_ORIGIN}/`,
  name: SITE_NAME,
  alternateName: "Zam Zam Invest",
  inLanguage: "en",
}

export default function HomePage() {
  return (
    <>
      {/* Next metadata normalises the root URL by removing the trailing
          slash; explicit tags keep canonical/OG aligned with sitemap/JSON-LD. */}
      <link rel="canonical" href={`${SEO_ORIGIN}/`} />
      <meta property="og:url" content={`${SEO_ORIGIN}/`} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(website).replace(/</g, "\\u003c") }}
      />
      <HomeContent />
    </>
  )
}
