import { publicMetadata } from "@/lib/seo"
import { VideoGuidesContent } from "./video-guides-content"

export const metadata = publicMetadata(
  "/video-guides",
  "Zamzam Invest Video Guides: Signup, Deposit and Withdrawal",
  "Watch short Zamzam Invest video guides in English, Urdu and Arabic: create your account, log in, use your dashboard, deposit USDT and request a withdrawal.",
)

export default function VideoGuidesPage() {
  return <VideoGuidesContent />
}
