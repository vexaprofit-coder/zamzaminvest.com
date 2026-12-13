import Link from "next/link"
import { publicMetadata } from "@/lib/seo"

export const metadata = publicMetadata(
  "/help/payment-status",
  "Zamzam Invest Deposit and Withdrawal Status Help",
  "Find out what pending review means, where to find your transaction ID, and what to check if your USDT deposit or withdrawal hasn’t appeared.",
)

export default function PaymentStatusPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-7 px-4 py-8">
      <header className="space-y-3">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Zamzam Invest · Payment help</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Check a Zamzam Invest deposit or withdrawal</h1>
        <p className="text-muted-foreground">A confirmed USDT transfer and a completed Zamzam Invest account entry are different things. Here’s what to check before contacting support.</p>
      </header>
      <div className="space-y-6 rounded-2xl border bg-card p-5 sm:p-7">
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Why is my USDT deposit pending?</h2>
          <p className="text-muted-foreground">Pending means the proof hasn’t been approved. In your <Link className="underline underline-offset-4" href="/deposits">deposit history</Link>, check the submitted amount and transaction ID. Your wallet or exchange shows the transaction ID and network in its transfer history. Keep your payment screenshot and transaction ID if you have one, because support may ask for them while reviewing the request. Do not send a second payment to clear the first.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Where can I see my withdrawal status?</h2>
          <p className="text-muted-foreground">Open <Link className="underline underline-offset-4" href="/withdrawals">Withdrawals</Link> in your account. A pending request is awaiting review, not a completed on-chain payout. The minimum request is 10 USDT and the 1 USDT network fee is deducted from the requested amount. For example, a 10 USDT request shows a net 9 USDT payout. You will receive your withdrawal within 24 hours after it is approved. Always check the recipient wallet and network before submitting.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">What should I send support?</h2>
          <p className="text-muted-foreground">Use the <Link className="underline underline-offset-4" href="/contact">contact form</Link> with your registered email, request type, transaction ID if available, date and amount. Never share your password, one-time code, wallet recovery phrase or private key. If you are preparing a transfer, read the <Link className="underline underline-offset-4" href="/deposit/guide">USDT deposit guide</Link> and check the receiving address in your account.</p>
        </section>
      </div>
      <p className="text-sm text-muted-foreground">Prefer to watch? <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/video-guides">Watch the video guides</Link> in English, اردو or العربية.</p>
    </article>
  )
}
