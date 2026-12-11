import type { ReactNode } from "react"
import { publicMetadata } from "@/lib/seo"

export const metadata = publicMetadata(
  "/deposit/guide",
  "USDT TRC20 Deposit Guide | Zamzam Invest",
  "Learn how USDT on the TRON network works, where to find your deposit instructions and why your transaction ID matters.",
)

export default function GuideLayout({ children }: { children: ReactNode }) {
  return children
}
