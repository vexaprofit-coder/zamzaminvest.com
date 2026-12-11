import type { MetadataRoute } from "next"
import { SEO_ORIGIN } from "@/lib/seo"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Let crawlers see noindex on account routes.
      disallow: ["/api/"],
    },
    sitemap: `${SEO_ORIGIN}/sitemap.xml`,
  }
}
