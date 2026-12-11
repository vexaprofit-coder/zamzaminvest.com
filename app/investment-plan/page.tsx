import Link from "next/link"
import { Button } from "@/components/ui/button"
import { publicMetadata } from "@/lib/seo"

export const metadata = publicMetadata(
  "/investment-plan",
  "Zamzam Invest Pooled Plan: 60 Days, USDT and Risks",
  "Read how the Zamzam Brothers pooled investment plan works: tier targets, the 60-day capital lock, USDT funding, withdrawals, referrals and risks.",
)

const tiers = [
  { name: "Starter", range: "100–999 USDT", monthly: "30% per month", total: "60% over 60 days" },
  { name: "Growth", range: "1,000–9,999 USDT", monthly: "40% per month", total: "80% over 60 days" },
  { name: "Premium", range: "10,000–99,999 USDT", monthly: "50% per month", total: "100% over 60 days" },
  { name: "Elite", range: "100,000–1,000,000 USDT", monthly: "60% per month", total: "120% over 60 days" },
]

export default function InvestmentPlanPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <header className="space-y-3">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Zamzam Invest · Plan guide</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">How the Zamzam Invest pooled plan works</h1>
        <p className="max-w-2xl text-muted-foreground">
          The Zamzam Brothers platform offers a single 60-day pooled plan. Zamzam determines how funds are allocated
          across its businesses; investors do not choose individual businesses or buy a specific property. The minimum
          investment is 100 USDT and the maximum is 1,000,000 USDT.
        </p>
      </header>

      <section className="space-y-4" aria-labelledby="tiers">
        <h2 id="tiers" className="text-2xl font-bold">Expected target returns by tier</h2>
        <p className="text-muted-foreground">
          Profit is credited daily during the 60-day term, and invested capital is locked until day 60. These figures
          are expected targets, not guaranteed returns. Actual profit can be lower, and capital is at risk.
        </p>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-border">
              <tr>
                <th className="px-4 py-3 font-semibold">Tier</th>
                <th className="px-4 py-3 font-semibold">Investment range</th>
                <th className="px-4 py-3 font-semibold">Monthly target</th>
                <th className="px-4 py-3 font-semibold">60-day target</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((tier) => (
                <tr key={tier.name} className="border-b border-border/60 last:border-0">
                  <th className="px-4 py-3 font-semibold">{tier.name}</th>
                  <td className="px-4 py-3">{tier.range}</td>
                  <td className="px-4 py-3">{tier.monthly}</td>
                  <td className="px-4 py-3">{tier.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Homepage calculator figures are hypothetical illustrations based on these targets. They are not a quote,
          a payout promise or evidence of actual client earnings.
        </p>
      </section>

      <div className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-7">
        <section>
          <h2 className="text-xl font-semibold">USDT deposits</h2>
          <p className="mt-2 text-muted-foreground">
            Funding is in USDT only. Use only the deposit instructions displayed in your own account and check the
            network carefully before sending, because a transfer on the wrong network can be irreversible.
          </p>
          <Link className="mt-2 inline-block underline underline-offset-4" href="/deposit/guide">Read the USDT deposit guide</Link>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Withdrawals</h2>
          <p className="mt-2 text-muted-foreground">
            The minimum withdrawal request is 10 USDT. A 1 USDT fee is deducted from the requested amount, so a
            10 USDT request pays out 9 USDT after approval. You will receive your withdrawal within 24 hours after
            it is approved. Invested capital itself cannot be withdrawn before day 60.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Referral bonuses</h2>
          <p className="mt-2 text-muted-foreground">
            Referral bonuses pay 5% / 2% / 1% of referred users’ profit at levels 1–3. They are based on profit,
            not on the capital those users invest, and are credited daily with their daily profit.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">Can I lose my investment?</h2>
          <p className="mt-2 text-muted-foreground">
            Yes. Returns can be lower than the target and you can lose some or all of your capital. This is not a bank
            deposit, and citizenship advice is a separate service that is not included in the pooled plan. Read the
            full disclosure and terms before deciding.
          </p>
        </section>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild><Link href="/risk-disclosure">Read the risk disclosure</Link></Button>
        <Button asChild variant="outline"><Link href="/#calculator">Open the hypothetical calculator</Link></Button>
        <Button asChild variant="outline"><Link href="/terms-of-service">Read the terms</Link></Button>
      </div>
    </article>
  )
}
