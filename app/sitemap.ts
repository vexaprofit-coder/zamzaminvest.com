import type { MetadataRoute } from "next"
import { PUBLIC_INDEX_PATHS, SEO_ORIGIN } from "@/lib/seo"

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_INDEX_PATHS.map((path) => ({ url: `${SEO_ORIGIN}${path}` }))
}
