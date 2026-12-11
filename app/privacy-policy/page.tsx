import type { Metadata } from "next"
import { publicMetadata } from "@/lib/seo"
import Link from "next/link"
import { ArrowLeft, Database, Eye, Lock, Shield, Users } from "lucide-react"

export const metadata: Metadata = publicMetadata(
  "/privacy-policy",
  "Privacy Policy | Zamzam Invest",
  "Learn how Zamzam Invest collects, uses, protects and retains account, payment, support and technical data.",
)

const SECTIONS: { title: string; paragraphs: string[] }[] = [
  {
    title: "1. Data we collect",
    paragraphs: [
      "Account data: your name, email address, phone number (if provided), referral code and account status. Authentication is handled by Firebase Authentication.",
      "Financial records: your wallet balances, deposits (amount, transaction hash, screenshot proof), investments, daily profit credits and withdrawal requests. These records are needed to operate the platform and to review deposits and withdrawals.",
      "Support messages: anything you send through the Contact page, including your name, email and message text.",
      "Technical data: basic usage and device data collected by the hosting platform (for example, pages visited and error logs) to keep the service running and secure.",
    ],
  },
  {
    title: "2. How we use it",
    paragraphs: [
      "To create and secure your account, credit deposits, run the pooled investment plan, credit daily profit, process withdrawals, and respond to support messages.",
      "We do not sell your personal data. We do not share it with advertisers. Data is shared only with the service providers needed to run the platform (Firebase / Google for authentication, database and storage; email delivery for account and transaction emails) and with authorities where the law requires it.",
    ],
  },
  {
    title: "3. Your choices and rights",
    paragraphs: [
      "You can update your name and phone number in Settings, and change your password there too. You can ask for a copy of your account data, or for your account to be closed, by contacting support through the Contact page. Closing an account with an active 60-day investment does not cancel the investment term — capital still returns on day 60 under the plan rules.",
      "Deposit screenshots may contain wallet addresses and transaction details. Only upload proof for your own transactions.",
    ],
  },
  {
    title: "4. Security and retention",
    paragraphs: [
      "Passwords are handled by Firebase Authentication and are never stored by Zamzam Invest in readable form. Access to admin tools is restricted. Financial records are kept for as long as the account exists and as required for accounting and anti-fraud purposes.",
    ],
  },
  {
    title: "5. Contact",
    paragraphs: [
      "Questions about this policy: use the Contact page. Support email and phone details are to be confirmed by Zamzam.",
    ],
  },
]

export default function PrivacyPolicy() {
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
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
              What Zamzam Invest collects, why, and what you can do about it — in plain language.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <Shield className="h-3.5 w-3.5" /> We never sell your data
            </span>
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <Lock className="h-3.5 w-3.5" /> Passwords handled by Firebase Auth
            </span>
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <Eye className="h-3.5 w-3.5" /> No advertising trackers
            </span>
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <Database className="h-3.5 w-3.5" /> Records kept for accounting &amp; anti-fraud
            </span>
            <span className="flex items-center gap-1 rounded-full border border-border bg-muted/40 px-3 py-1.5">
              <Users className="h-3.5 w-3.5" /> One account per person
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
            Related: <Link href="/terms-of-service" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Terms of Service</Link>
            {" · "}
            <Link href="/risk-disclosure" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Risk Disclosure</Link>
            {" · "}
            <Link href="/contact" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Contact</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
