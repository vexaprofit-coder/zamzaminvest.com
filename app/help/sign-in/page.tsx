import Link from "next/link"
import { publicMetadata } from "@/lib/seo"

export const metadata = publicMetadata(
  "/help/sign-in",
  "Zamzam Invest Login Help: Email Code and Password Reset",
  "Didn’t receive your Zamzam Invest email code? Learn what to check, when to request another code and how to reset your password safely.",
)

export default function SignInHelpPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-7 px-4 py-8">
      <header className="space-y-3">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Zamzam Invest · Account help</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Zamzam Invest sign-in and email code help</h1>
        <p className="text-muted-foreground">Use this guide if you can’t sign in, your one-time code hasn’t arrived or you need to reset your password.</p>
      </header>
      <div className="space-y-6 rounded-2xl border bg-card p-5 sm:p-7">
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">How do I sign in?</h2>
          <p className="text-muted-foreground">Open the <Link className="underline underline-offset-4" href="/login">Zamzam Invest login page</Link> and use the email address you registered with. When asked for a six-digit code, enter it only on the sign-in page. A password reset email and a sign-in code are not interchangeable.</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">What if the email code doesn’t arrive?</h2>
          <ol className="list-decimal space-y-2 ps-5 text-muted-foreground">
            <li>Check the email address for typos, then review your spam or junk folder.</li>
            <li>If the page says a code was sent, wait at least one minute before requesting another. Use the newest code; sign-in codes expire after ten minutes.</li>
            <li>If the page says it couldn’t send a code, wait and retry sign-in. If the problem persists, <Link className="underline underline-offset-4" href="/contact">contact Zamzam Invest</Link> with the time and the on-screen error. Do not include any password, code or reset link.</li>
          </ol>
        </section>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">How do I reset my password?</h2>
          <p className="text-muted-foreground">Use the <Link className="underline underline-offset-4" href="/forgot-password">password reset form</Link> and follow the email instructions. If you didn’t request a password reset or code, don’t share it. Open Zamzam Invest directly instead of following a link from a message you don’t trust.</p>
        </section>
      </div>
      <p className="text-sm text-muted-foreground">Prefer to watch? <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/video-guides">Watch the video guides</Link> in English, اردو or العربية.</p>
    </article>
  )
}
