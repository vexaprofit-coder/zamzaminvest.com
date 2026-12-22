"use client"

import type React from "react"
import Link from "next/link"
import { useState } from "react"
import { CheckCircle2, Clock, Loader2, Mail, MapPin, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ZAMZAM_BRAND, ZAMZAM_CONTACT } from "@/lib/zamzam-config"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"

const TOPICS = ["General question", "Deposit help", "Investment question", "Withdrawal help", "Citizenship consultation", "Other"]

export default function ContactPage() {
  const { t, lang } = useZamzamLanguage()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [topic, setTopic] = useState(TOPICS[0])
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [sentName, setSentName] = useState("")
  const [sentEmail, setSentEmail] = useState("")
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), topic, message: message.trim(), language: lang }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || "Could not send your message. Please email support@zamzaminvest.com directly.")
      setSentName(name.trim())
      setSentEmail(email.trim())
      setSent(true)
      setName("")
      setEmail("")
      setMessage("")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send your message. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-600 dark:text-emerald-400">
          {ZAMZAM_BRAND.operator}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">Contact{" "}{ZAMZAM_BRAND.name}</h1>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
          Questions about the pooled plan, a deposit, a withdrawal — or a citizenship consultation? Send a message
          and the Zamzam team will get back to you.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-4">
          <Card className="border border-border/70 bg-card/85">
            <CardContent className="flex items-start gap-3 p-5">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
              <div>
                <p className="font-semibold">Office</p>
                <p className="mt-1 text-sm text-muted-foreground">{ZAMZAM_CONTACT.propertyOffice}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border border-border/70 bg-card/85">
            <CardContent className="p-5">
              <p className="font-semibold">Quick help</p>
              <div className="mt-2 grid gap-1 text-sm">
                <Link href="/help/sign-in" className="inline-flex min-h-11 items-center underline underline-offset-4">
                  Sign-in or email code help
                </Link>
                <Link href="/help/payment-status" className="inline-flex min-h-11 items-center underline underline-offset-4">
                  Deposit or withdrawal status help
                </Link>
              </div>
            </CardContent>
          </Card>
          <Card className="border border-border/70 bg-card/85">
            <CardContent className="flex items-start gap-3 p-5">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
              <div>
                <p className="font-semibold">{t.contact.emailPhoneTitle}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t.contact.emailPhoneText}</p>
                <a href="mailto:support@zamzaminvest.com" className="mt-2 inline-block font-semibold text-emerald-600 underline underline-offset-4 dark:text-emerald-400" dir="ltr">
                  support@zamzaminvest.com
                </a>
              </div>
            </CardContent>
          </Card>
          <Card className="border border-border/70 bg-card/85">
            <CardContent className="flex items-start gap-3 p-5">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
              <div>
                <p className="font-semibold">What to include</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  For deposit or withdrawal help, include your registered email and the transaction hash if you have
                  one. Never share your password.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border border-border/70 bg-card/85">
          <CardHeader>
            <CardTitle>Send a message</CardTitle>
            <CardDescription>We reply to the email address you provide.</CardDescription>
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-6 text-center" role="status">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <p className="mt-3 text-lg font-semibold">{t.contact.successTitle}</p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                  {t.contact.successText.replace("{name}", sentName).replace("{email}", sentEmail)}
                </p>
                <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                  {t.contact.successEmailNote}{" "}
                  <a href="mailto:support@zamzaminvest.com" className="font-semibold text-emerald-600 underline underline-offset-4 dark:text-emerald-400" dir="ltr">
                    support@zamzaminvest.com
                  </a>
                </p>
                <Button variant="outline" className="mt-5 min-h-11" onClick={() => setSent(false)}>
                  {t.contact.sendAnother}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="contact-name">Your name</Label>
                    <Input id="contact-name" autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="mt-2 h-11" required />
                  </div>
                  <div>
                    <Label htmlFor="contact-email">Email</Label>
                    <Input id="contact-email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 h-11" required />
                  </div>
                </div>
                <div>
                  <Label htmlFor="contact-topic">Topic</Label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {TOPICS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={6}
                    maxLength={3000}
                    placeholder="Write your question here…"
                    className="mt-2"
                    required
                  />
                </div>
                {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
                <Button
                  type="submit"
                  disabled={loading}
                  className="h-12 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"
                >
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  Send message
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
