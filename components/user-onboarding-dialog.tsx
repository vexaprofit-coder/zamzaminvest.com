"use client"

/**
 * First-login onboarding — restyled 2026-12-04 to the Zamzam green/gold
 * design, with short content (three points + the risk line).
 *
 * Dismissal fix: the old dialog was a controlled Radix Dialog with no
 * onOpenChange, so Close/Escape/overlay-click did nothing and users were
 * trapped until they ticked + Agreed (2026-12-04 live test). X, Escape and
 * overlay-click now dismiss it for the session (sessionStorage flag);
 * "Agree and Continue" still records the acknowledgement server-side, so
 * the dialog only stops appearing once the user actually agrees.
 */
import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { CheckCircle2, ShieldAlert, Wallet, X } from "lucide-react"
import { doc, getDoc } from "firebase/firestore"

import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { auth, db } from "@/lib/firebase"
import { ZamzamLogo } from "@/components/zamzam-logo"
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
const DISMISSED_KEY = "zamzam-onboarding-dismissed"

export function UserOnboardingDialog() {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  const { t } = useZamzamLanguage()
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
        const dismissed =
          typeof window !== "undefined" && window.sessionStorage.getItem(DISMISSED_KEY) === "1"
        if (dismissed) {
          if (!cancelled) setOpen(false)
          return
        }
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

  /** Dismiss for this session only — the dialog returns next session until the user agrees. */
  const dismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISSED_KEY, "1")
    } catch {
      // ignore storage errors
    }
    setOpen(false)
  }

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

      try {
        window.sessionStorage.setItem(DISMISSED_KEY, "1")
      } catch {
        // ignore storage errors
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
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) dismiss()
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto border border-[#C9A227]/40 bg-card p-0">
        <div className="bg-white px-5 pb-5 pt-5 text-black dark:bg-[#0B2E26] dark:text-white">
          <div className="flex items-start justify-between gap-3">
            <ZamzamLogo size="sm" showText={true} variant="colored" />
            <button
              type="button"
              onClick={dismiss}
              aria-label={t.user.dismiss}
              className="rounded-full p-1.5 text-black/70 transition-colors hover:bg-black/5 hover:text-black dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <DialogHeader className="mt-4 space-y-2 text-start">
            <DialogTitle className="text-2xl font-bold">{t.user.onboardingTitle}</DialogTitle>
            <DialogDescription className="text-sm leading-6 text-black/70 dark:text-white/75">{t.user.onboardingShort}</DialogDescription>
          </DialogHeader>
        </div>

        <div className="space-y-3 px-5 py-5">
          {[
            { icon: Wallet, text: t.user.onboardingPoint1 },
            { icon: CheckCircle2, text: t.user.onboardingPoint2 },
            { icon: ShieldAlert, text: t.user.onboardingPoint3 },
          ].map((row) => (
            <div key={row.text} className="flex items-start gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
              <row.icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
              <p className="text-sm leading-6 text-muted-foreground">{row.text}</p>
            </div>
          ))}

          <p className="text-sm leading-6 text-muted-foreground">
            Read the{" "}
            <Link href="/invest" className="font-semibold text-[#b98a2f] underline underline-offset-4" onClick={dismiss}>
              Invest page
            </Link>{" "}
            first, then deposit and invest from your wallet.
          </p>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-[#C9A227]/40 bg-[#E8C15A]/5 p-4 text-sm transition-colors hover:border-[#C9A227]/70">
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => setChecked(event.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-2 focus:ring-emerald-500"
            />
            <span className="font-medium leading-6">I have read and understood this onboarding guide.</span>
          </label>

          {error ? <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p> : null}
        </div>

        <DialogFooter className="flex-col gap-2 border-t border-border/60 px-5 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={dismiss} className="w-full sm:w-auto">
            {t.user.dismiss}
          </Button>
          <Button
            onClick={handleAccept}
            disabled={!checked || submitting}
            className="h-11 w-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37] sm:w-auto"
          >
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {submitting ? "Saving..." : t.user.agreeContinue}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default UserOnboardingDialog
