"use client"

import { usePathname } from "next/navigation"
import { Footer } from "./footer"

export function ConditionalFooter() {
  const pathname = usePathname()
  const footerRoutes = ["/", "/invest", "/market-guides", "/guides", "/referrals", "/risk-disclosure", "/about", "/contact", "/zamzam-brothers", "/investment-plan", "/iphone-draw", "/help/sign-in", "/help/payment-status", "/video-guides", "/deposit/guide", "/compliance", "/terms-of-service", "/privacy-policy"]

  if (!footerRoutes.includes(pathname)) {
    return null
  }

  return <Footer />
}
