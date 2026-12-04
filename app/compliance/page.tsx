import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, CheckCircle, FileText, Lock, Shield } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ZAMZAM_CONTACT } from "@/lib/zamzam-config"

export const metadata: Metadata = {
  title: "Compliance & Regulatory Information - Zamzam Invest",
  description:
    "How Zamzam Invest handles compliance, security and transparency. Business details are published as they are confirmed by Zamzam.",
  keywords: "zamzam invest compliance, regulatory information, security, transparency",
}

export default function CompliancePage() {
  return (
    <div className="container mx-auto max-w-5xl space-y-10 px-4 py-12">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-600 dark:text-emerald-400">
          Zamzam Invest · Dubai
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Compliance &amp; Transparency</h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
          Zamzam Invest is the pooled investment platform of Zamzam Brothers, Dubai. This page states plainly what
          is in place today — and what is still being confirmed. Nothing here is a licence claim or a regulatory
          approval unless it says so.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="border border-border/70 bg-card/85">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield className="h-5 w-5 text-emerald-500" /> What is in place
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
              <li className="flex items-start gap-2">
                <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                Email-verified accounts with Firebase Authentication and one-time-code login.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                Manual admin review of every deposit proof and withdrawal request before funds move.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                USDT only — deposits and withdrawals are on-chain and traceable by transaction hash.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                A published risk disclosure: returns of 60% to 120% are expected / target returns depending on your tier, never a guarantee.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="border border-emerald-500/25 bg-emerald-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-emerald-500" /> Still to be confirmed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
              <li>Business registration / licence details for the Zamzam Invest platform entity — to be published once Zamzam confirms them.</li>
              <li>Referral bonus rates and payout rules — not yet confirmed; no referral earnings are promised until they are published.</li>
              <li>Support email and phone / WhatsApp — to be confirmed by Zamzam.</li>
              <li>Real client earning proof — the figures on the homepage are illustrative until Zamzam provides real proof.</li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-emerald-500" /> Anti-fraud and fair use
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <p>One account per person. False information, fake deposit proofs, multiple accounts to game referrals, or any unlawful use may lead to suspension or closure of the account and forfeiture of unpaid bonuses.</p>
          <p>Zamzam Invest never asks for your password or one-time codes by chat, email or phone. The only official deposit wallet is the one published on the Deposit page — never send USDT to an address sent to you by chat or social media.</p>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-emerald-500" /> Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <p>Passwords are handled by Firebase Authentication and are never stored by Zamzam Invest in readable form. Admin tools are restricted to authorised staff. Deposit screenshots are stored securely and used only for verification.</p>
          <p>Office (per zamzam-properties.com):{" "}{ZAMZAM_CONTACT.propertyOffice}.</p>
          <p className="pt-2">
            Related: <Link href="/risk-disclosure" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Risk Disclosure</Link>
            {" · "}
            <Link href="/terms-of-service" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Terms of Service</Link>
            {" · "}
            <Link href="/privacy-policy" className="font-medium text-emerald-600 hover:underline dark:text-emerald-400">Privacy Policy</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
