"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { BriefcaseBusiness, CheckCircle2, ShieldCheck, Sparkles, Wallet, Users } from "lucide-react"
import { doc, getDoc } from "firebase/firestore"

import { useAuth } from "@/contexts/auth-context"
import { auth, db } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const ONBOARDING_VERSION = 1

export function UserOnboardingDialog() {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [checked, setChecked] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    const isAuthPage =
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/admin-login" ||
      pathname.startsWith("/admin")

    const loadStatus = async () => {
      if (loading) return
      if (!user?.id || user.role === "admin" || !db || isAuthPage) {
        if (!cancelled) {
          setOpen(false)
          setChecking(false)
        }
        return
      }

      try {
        const userSnap = await getDoc(doc(db, "users", user.id))
        const userData = userSnap.data() || {}
        const accepted =
          userData.onboardingAccepted === true &&
          Number(userData.onboardingVersion || 0) >= ONBOARDING_VERSION &&
          Boolean(userData.onboardingAcceptedAt)

        if (!cancelled) {
          setOpen(!accepted)
        }
      } catch (error) {
        console.error("Failed to load onboarding status:", error)
        if (!cancelled) {
          setOpen(false)
        }
      } finally {
        if (!cancelled) {
          setChecking(false)
        }
      }
    }

    loadStatus()
    return () => {
      cancelled = true
    }
  }, [user, loading, pathname])

  const handleAccept = async () => {
    if (!checked || !auth?.currentUser) return

    try {
      setError("")
      setSubmitting(true)
      const token = await auth.currentUser.getIdToken()
      const response = await fetch("/api/onboarding/acknowledge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error("Failed to save onboarding agreement")
      }

      setOpen(false)
    } catch (error) {
      console.error("Failed to accept onboarding:", error)
      setError("We could not save your acknowledgement. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  if (
    loading ||
    checking ||
    !user?.id ||
    user.role === "admin" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/admin-login" ||
    pathname.startsWith("/admin")
  ) {
    return null
  }

  return (
    <Dialog open={open}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden border-emerald-200 bg-gradient-to-br from-white via-emerald-50 to-cyan-50 p-0 text-slate-900 dark:border-emerald-900/40 dark:from-slate-950 dark:via-slate-900 dark:to-emerald-950/40 dark:text-slate-100">
        <div className="max-h-[90vh] overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
          <div className="space-y-4 pb-24">
            <DialogHeader className="space-y-3">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs uppercase tracking-[0.28em] text-emerald-700 dark:text-emerald-300">
                First Login Briefing
              </div>
              <DialogTitle className="text-3xl font-semibold tracking-tight">
                Understand how Zamzam Invest works before you continue
              </DialogTitle>
              <DialogDescription className="max-w-3xl text-base leading-7 text-slate-600 dark:text-slate-300">
                This short onboarding explains the wallet, deposits, investments, referrals, and platform rules so new users can move forward with clear expectations.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-3xl border border-slate-200/70 bg-white/70 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="mb-3 flex items-center gap-3">
                  <Wallet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-lg font-semibold">Platform overview</h3>
                </div>
                <p className="text-base leading-7 text-slate-600 dark:text-slate-300">
                  Users submit deposits, admins review and approve them, wallet balances update, and then users can activate investment plans and track profit and principal-return timelines.
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200/70 bg-white/70 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="mb-3 flex items-center gap-3">
                  <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-lg font-semibold">Referral and team work</h3>
                </div>
                <p className="text-base leading-7 text-slate-600 dark:text-slate-300">
                  When someone joins with your referral code, you can track that user, their approved deposits, and bonus activity. Some rewards depend on referral conditions and approval status.
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200/70 bg-white/70 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="mb-3 flex items-center gap-3">
                  <BriefcaseBusiness className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                  <h3 className="text-lg font-semibold">Pooled investment</h3>
                </div>
                <p className="text-base leading-7 text-slate-600 dark:text-slate-300">
                  You invest once in Zamzam Invest overall (100\u20131,000,000 USDT). The company allocates your funds across its Dubai businesses \u2014 Property, Mobile &amp; Electronics Trading, Trading Fund and Perfumes \u2014 and pays an expected target return of 15% to 30% over a fixed 60 days depending on your tier. The return is a target, not a guarantee, and capital is at risk.
                </p>
              </div>

              <div className="rounded-3xl border border-slate-200/70 bg-white/70 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
                <div className="mb-3 flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-lg font-semibold">Before you continue</h3>
                </div>
                <p className="text-base leading-7 text-slate-600 dark:text-slate-300">
                  Read wallet balances, approval states, duration rules, referral conditions, and notifications carefully. If anything feels unclear, review the Invest and Referrals pages first.
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/10 p-6 dark:border-emerald-400/20 dark:bg-emerald-400/10">
              <div className="mb-3 flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
                <Sparkles className="h-4 w-4" />
                <span className="text-base font-semibold">Recommended next step</span>
              </div>
              <p className="text-base leading-7 text-slate-700 dark:text-slate-200">
                Read the <Link href="/invest" className="font-semibold underline underline-offset-4">Invest page</Link> first and then the <Link href="/referrals" className="font-semibold underline underline-offset-4">Referrals page</Link>. After that, continue to deposit, invest, and wallet actions.
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-4 rounded-2xl border-2 border-emerald-200 bg-white/85 p-5 text-base text-slate-800 shadow-sm transition-colors hover:border-emerald-400 dark:border-emerald-900/60 dark:bg-slate-900/80 dark:text-slate-100 dark:hover:border-emerald-500">
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => setChecked(event.target.checked)}
                className="mt-1 h-5 w-5 rounded border-slate-300 text-emerald-600 focus:ring-2 focus:ring-emerald-500"
              />
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-50">I have read and understood this onboarding guide.</p>
                <p className="leading-7 text-slate-600 dark:text-slate-300">
                  I understand the Zamzam Invest platform flow and the deposit, investment, referral, and notification rules before continuing.
                </p>
              </div>
            </label>

            {error ? <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p> : null}
          </div>
          <DialogFooter className="sticky bottom-0 mt-4 flex-col gap-3 border-t border-emerald-200/70 bg-white/95 pt-4 backdrop-blur sm:flex-row sm:justify-between dark:border-emerald-900/40 dark:bg-slate-950/95">
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href="/invest">
                <BriefcaseBusiness className="mr-2 h-4 w-4" />
                Open Invest Page
              </Link>
            </Button>
            <Button onClick={handleAccept} disabled={!checked || submitting} className="h-12 min-w-[220px] w-full text-base font-semibold sm:w-auto">
              <CheckCircle2 className="mr-2 h-4 w-4" />
              {submitting ? "Saving..." : "Agree and Continue"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default UserOnboardingDialog
