import type { ReactNode } from "react"
import { publicMetadata } from "@/lib/seo"

export const metadata = publicMetadata(
  "/contact",
  "Contact Zamzam Invest | Dubai Support and Enquiries",
  "Contact Zamzam Invest about the pooled investment plan, a deposit, a withdrawal or a separate citizenship consultation.",
)

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children
}
