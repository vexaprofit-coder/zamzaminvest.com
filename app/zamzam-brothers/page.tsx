import Link from "next/link"
import { publicMetadata } from "@/lib/seo"

export const metadata = publicMetadata(
  "/zamzam-brothers",
  "Zamzam Brothers Dubai: Businesses and Zamzam Invest",
  "Looking for Zam Zam Brothers, Zamzam Properties, Zamzam Electronics, Perfumes or Citizenship? See what each business does and how Zamzam Invest is different.",
)

const businesses = [
  { name: "Zamzam Properties", text: "The Dubai real estate business. Property buyer enquiries, project details and property ownership are separate from participation in the Zamzam Invest pool." },
  { name: "Zamzam Electronics", text: "The electronics business associated with the brothers, known for mobile phones and consumer electronics. Shopping or wholesale enquiries are distinct from making a pooled investment." },
  { name: "Zamzam Perfumes", text: "The fragrance business. Buying a perfume is a retail transaction, not an investment, and the pooled plan does not give you ownership of an individual fragrance brand." },
  { name: "Zamzam Citizenship", text: "A separate advisory service for people exploring second citizenship. It is not part of the investment pool. Investing here does not make you eligible for citizenship, a visa or residency." },
]

export default function ZamzamBrothersPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <header className="space-y-3">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Zamzam Invest · Dubai, UAE</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Zamzam Brothers in Dubai</h1>
        <p className="max-w-2xl text-muted-foreground">
          Zamzam Brothers, also written Zam Zam Brothers, is the name associated with a group of businesses in Dubai.
          Zamzam Invest is the pooled investment platform. This guide helps you identify which business or service
          you are looking for and what a Zamzam Invest account does and does not provide.
        </p>
      </header>
      <section className="space-y-4" aria-labelledby="brands">
        <h2 id="brands" className="text-2xl font-bold">Zamzam businesses and services</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {businesses.map(({ name, text }) => (
            <section key={name} className="space-y-2 rounded-2xl border border-border bg-card p-5">
              <h3 className="font-semibold">{name}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
            </section>
          ))}
        </div>
      </section>
      <section className="space-y-3" aria-labelledby="difference">
        <h2 id="difference" className="text-2xl font-bold">What is Zamzam Brothers’ investment platform?</h2>
        <p className="text-muted-foreground">
          Zamzam Invest offers one pooled plan. You do not pick an individual property, electronics deal or perfume business.
          This site is not a storefront, property listing portal or passport application service. The plan involves risk,
          including loss of the amount invested.
        </p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li><Link className="underline underline-offset-4" href="/investment-plan">How the pooled investment plan works</Link></li>
          <li><Link className="underline underline-offset-4" href="/compliance">Compliance and disclosures</Link></li>
          <li><Link className="underline underline-offset-4" href="/contact">Contact Zamzam Invest</Link></li>
        </ul>
      </section>
    </article>
  )
}
