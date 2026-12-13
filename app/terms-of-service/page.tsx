import type { Metadata } from "next"
import { publicMetadata } from "@/lib/seo"
import Link from "next/link"
import { ArrowLeft, Clock, DollarSign, Shield, Users } from "lucide-react"

export const metadata: Metadata = publicMetadata(
  "/terms-of-service",
  "Terms of Service | Zamzam Invest",
  "Read the terms for Zamzam Invest accounts, the pooled plan, deposits, withdrawals, referrals and account responsibilities.",
)

const SECTIONS: { title: string; paragraphs: string[] }[] = [
  {
    title: "1. The service",
    paragraphs: [
      "Zamzam Invest (zamzaminvest.com) is the pooled investment platform of Zamzam Brothers, Dubai. The platform offers ONE pooled investment plan: an investor invests once in Zamzam Invest overall (100 to 1,000,000 USDT), and the company allocates the money across its businesses — Property, Mobile & Electronics Trading, Trading and Perfumes.",
      "Dual Nationality / Citizenship is a separate service with its own programme prices and process. It is not part of the 60-day pooled plan.",
    ],
  },
  {
    title: "2. The pooled plan",
    paragraphs: [
      "The pooled plan has a fixed term of 60 days. The expected / target return is 60% to 120% in total over the 60 days (about 1.00% to 2.00% per day, depending on your tier). The return is a target, not a guarantee — actual returns may be lower, and capital is at risk. See the Risk Disclosure.",
      "Daily profit is credited daily to the investor's earning wallet. Invested capital is locked for 60 days and is returned on day 60, together with the profit earned.",
    ],
  },
  {
    title: "3. Deposits and withdrawals",
    paragraphs: [
      "Deposits are made in USDT only, to the wallet address published on the Deposit page. A deposit is credited to the investor's main wallet after the investor submits the transaction ID and the payment is verified on the blockchain (automatic approval), or after an admin approves it manually.",
      "Withdrawals are requested in USDT to the investor's own wallet address and are subject to admin review. A $1 network fee applies per withdrawal (deducted from the withdrawal amount). Locked capital cannot be withdrawn before its 60-day term ends.",
    ],
  },
  {
    title: "4. Your account",
    paragraphs: [
      "You must be at least 18 years old to use Zamzam Invest. You are responsible for keeping your login credentials and one-time codes private, and for all activity under your account.",
      "One account per person. Providing false information, or using the platform for fraud, money laundering or any unlawful purpose, may lead to suspension or closure of your account.",
    ],
  },
  {
    title: "5. Referrals",
    paragraphs: [
      "You may share your referral link. Signups through your link are tracked on your Referrals page. Referral bonus rates and payout rules are still being finalised by Zamzam — no referral bonus amount is promised until the rates are confirmed and published.",
    ],
  },
  {
    title: "6. Changes, suspension and liability",
    paragraphs: [
      "Zamzam Invest may update these terms, the plan terms or the platform at any time; material changes will be published on this site. The platform is provided as-is. To the fullest extent permitted by law, Zamzam Invest is not liable for losses arising from market movements, network failures, incorrect wallet addresses supplied by the investor, or unauthorised access caused by the investor sharing credentials.",
      "Nothing in these terms guarantees any return. The Risk Disclosure forms part of these terms.",
    ],
  },
  {
    title: "7. Contact",
    paragraphs: [
      "For questions about these terms, use the Contact page. Support email and phone details are to be confirmed by Zamzam.",
    ],
  },
]

export default function TermsOfService() {
  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <div className="mx-auto max-w-4xl">
          <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-600 dark:text-emerald-400">
              Zamzam Invest · Dubai
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Terms of Service</h1>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
              These terms govern your use of zamzaminvest.com and the Zamzam Invest pooled investment plan. By
              creating an account or investing, you agree to them — and to the Risk Disclosure.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <Users className="h-3.5 w-3.5" /> 18+ only
            </span>
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <Clock className="h-3.5 w-3.5" /> 60-day fixed term
            </span>
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <DollarSign className="h-3.5 w-3.5" /> USDT only
            </span>
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <Shield className="h-3.5 w-3.5" /> 20% is a target, not a guarantee
            </span>
          </div>

          <div className="mt-8 space-y-8">
            {SECTIONS.map((section) => (
              <section key={section.title}>
                <h2 className="text-xl font-semibold">{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)} className="mt-2 leading-relaxed text-muted-foreground">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>

          <p className="mt-10 border-t border-border pt-6 text-sm text-muted-foreground">
            Related: <Link href="/risk-disclosure" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Risk Disclosure</Link>
            {" · "}
            <Link href="/privacy-policy" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Privacy Policy</Link>
            {" · "}
            <Link href="/contact" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Contact</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
