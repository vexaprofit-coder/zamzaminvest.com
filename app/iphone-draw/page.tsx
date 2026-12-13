import { publicMetadata } from "@/lib/seo"
import { IphoneDrawContent } from "./iphone-draw-content"

export const metadata = publicMetadata(
  "/iphone-draw",
  "New Year Offer iPhone Lucky Draw — 8 Phones to Win | Zamzam Invest",
  "New Year Offer, for a limited time: activate a 100 USDT plan with Zamzam Invest (invest $100 or more in total), or bring 5 paid referrals (referrals who invested), and you are entered automatically into the lucky draw. 8 phones to win — 4 iPhone 17 Pro Max and 4 iPhone 18 Pro Max, in different colours. 8 winners. Every eligible customer is entered. Draw date to be announced. No login needed to see the offer — share it with anyone.",
  { url: "/images/iphone-17-pro-max.webp", alt: "iPhone 17 Pro Max" },
)

export default function IphoneDrawPage() {
  return <IphoneDrawContent />
}
