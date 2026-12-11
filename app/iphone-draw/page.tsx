import { publicMetadata } from "@/lib/seo"
import { IphoneDrawContent } from "./iphone-draw-content"

export const metadata = publicMetadata(
  "/iphone-draw",
  "iPhone 17 Pro Max Lucky Draw | Zamzam Invest",
  "The first 10 Zamzam Invest Level 3 customers ($10,000+ invested in total) are entered automatically into the iPhone 17 Pro Max lucky draw. No login needed to see the offer — share it with anyone.",
  { url: "/images/iphone-17-pro-max.webp", alt: "iPhone 17 Pro Max" },
)

export default function IphoneDrawPage() {
  return <IphoneDrawContent />
}
