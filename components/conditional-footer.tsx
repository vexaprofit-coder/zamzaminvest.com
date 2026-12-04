"use client"

import { usePathname } from "next/navigation"
import { Footer } from "./footer"

export function ConditionalFooter() {
  const pathname = usePathname()
  const footerRoutes = ["/", "/invest", "/market-guides", "/guides", "/referrals", "/risk-disclosure", "/about", "/contact"]

  if (!footerRoutes.includes(pathname)) {
    return null
  }

  return <Footer />
}
