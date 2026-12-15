"use client"

/**
 * Admin — Settings (2026-12-04).
 * The Settings page the admin sidebar was missing: deposit settings
 * (minimum deposit, editable — stored in Firestore `settings/deposit`),
 * the TRC20 receiving wallet (read-only: the deposit QR code is a static
 * image generated for that exact address), the tier rates and locked
 * programme facts (read-only), and the signed-in admin account.
 */
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"

import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { collection, doc, getDoc, getDocs, limit, query, where } from "firebase/firestore"
import { verifyBeforeUpdateEmail } from "firebase/auth"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { getZamzamTrc20Wallet, ZAMZAM_PROGRAMME, ZAMZAM_POOLED_MODEL } from "@/lib/zamzam-config"
import { ZAMZAM_TIERS } from "@/lib/zamzam-investment-data"
import { formatCurrency, formatDateTime } from "@/lib/formatting"
import { OtpInput } from "@/components/otp-input"
import { AdminPageHeader, AdminStatusPill } from "@/components/admin/admin-ui"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { Info, Layers, Loader2, Save, ShieldCheck, User, Wallet } from "lucide-react"

const DEFAULT_MIN_DEPOSIT_USDT = 100
const MAX_MIN_DEPOSIT_USDT = 1_000_000

export default function AdminSettingsPage() {
  const router = useRouter()
  const { user } = useAuth()
  const { t } = useZamzamLanguage()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [minDeposit, setMinDeposit] = useState(String(DEFAULT_MIN_DEPOSIT_USDT))
  const [configured, setConfigured] = useState(false)
  // Security section (2026-12-04, item G2): own PIN, email, OTP status, logins.
  const [pinHas, setPinHas] = useState<boolean | null>(null)
  const [pinCurrent, setPinCurrent] = useState("")
  const [pinNew, setPinNew] = useState("")
  const [pinConfirm, setPinConfirm] = useState("")
  const [pinSaving, setPinSaving] = useState(false)
  const [otpLastVerified, setOtpLastVerified] = useState<any>(null)
  const [otpSkipUntil, setOtpSkipUntil] = useState<any>(null)
  const [otpClearing, setOtpClearing] = useState(false)
  const [newEmail, setNewEmail] = useState("")
  const [emailSending, setEmailSending] = useState(false)
  const [loginHistory, setLoginHistory] = useState<any[]>([])

  const wallet = getZamzamTrc20Wallet()

  useEffect(() => {
    if (!user) {
      router.push("/admin-login")
      return
    }
    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }

    const load = async () => {
      try {
        const auth = getFirebaseAuth()
        const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
        if (!token) throw new Error("Admin authentication required")
        const response = await fetch("/api/admin/settings", {
          headers: { Authorization: `Bearer ${token}` },
        })
        const result = await response.json().catch(() => null)
        if (!response.ok) throw new Error(result?.error || "Failed to load settings")
        setMinDeposit(String(result?.settings?.minDepositUsdt ?? DEFAULT_MIN_DEPOSIT_USDT))
        setConfigured(Boolean(result?.settings?.configured))

        // Security section: PIN status + own OTP state + login history.
        const pinResponse = await fetch("/api/admin/pin/status", {
          headers: { Authorization: `Bearer ${token}` },
        })
        const pinResult = await pinResponse.json().catch(() => null)
        if (pinResponse.ok) setPinHas(Boolean(pinResult?.hasPin))

        const firestore = getFirebaseFirestore()
        const uid = user.uid || user.id
        if (firestore && uid) {
          const userSnap = await getDoc(doc(firestore, "users", uid)).catch(() => null)
          if (userSnap?.exists()) {
            const data = userSnap.data() as Record<string, unknown>
            setOtpLastVerified(data.lastOtpVerifiedAt ?? null)
            setOtpSkipUntil(data.otpVerifiedUntil ?? null)
          }
          const logsSnap = await getDocs(
            query(collection(firestore, "security_logs"), where("userId", "==", uid), limit(10)),
          ).catch(() => null)
          if (logsSnap) {
            const toMillis = (value: any): number => {
              if (!value) return 0
              if (typeof value?.toDate === "function") return value.toDate().getTime()
              if (value?.seconds) return value.seconds * 1000
              const parsed = new Date(value).getTime()
              return Number.isFinite(parsed) ? parsed : 0
            }
            setLoginHistory(
              logsSnap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .sort((a, b) => toMillis((b as any).timestamp) - toMillis((a as any).timestamp)),
            )
          }
        }
      } catch (error: any) {
        toast({ title: t.adminSettings.loadFailed, description: error?.message || "", variant: "destructive" })
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [user, router, toast, t.adminSettings.loadFailed])

  const handleSave = async () => {
    const value = Number(minDeposit)
    if (!Number.isFinite(value) || !Number.isInteger(value) || value < DEFAULT_MIN_DEPOSIT_USDT || value > MAX_MIN_DEPOSIT_USDT) {
      toast({
        title: t.adminSettings.saveFailed,
        description: t.adminSettings.minDepositHint,
        variant: "destructive",
      })
      return
    }

    setSaving(true)
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Admin authentication required")
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ minDepositUsdt: value }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || t.adminSettings.saveFailed)
      setMinDeposit(String(result?.settings?.minDepositUsdt ?? value))
      setConfigured(true)
      toast({ title: t.adminSettings.saved })
    } catch (error: any) {
      toast({ title: t.adminSettings.saveFailed, description: error?.message || "", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const handleSavePin = async () => {
    if (pinNew.length !== 6 || pinConfirm.length !== 6) {
      toast({ title: t.adminPin.pinSaveFailed, description: t.adminPin.enterPin, variant: "destructive" })
      return
    }
    if (pinNew !== pinConfirm) {
      toast({ title: t.adminPin.pinSaveFailed, description: t.adminPin.pinMismatch, variant: "destructive" })
      return
    }
    if (pinHas && pinCurrent.length !== 6) {
      toast({ title: t.adminPin.pinSaveFailed, description: t.adminPin.currentPin, variant: "destructive" })
      return
    }
    setPinSaving(true)
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Admin authentication required")
      const response = await fetch("/api/admin/pin/set", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pin: pinNew, currentPin: pinHas ? pinCurrent : undefined }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || t.adminPin.pinSaveFailed)
      setPinHas(true)
      setPinCurrent("")
      setPinNew("")
      setPinConfirm("")
      toast({ title: t.adminPin.pinSaved })
    } catch (error: any) {
      toast({ title: t.adminPin.pinSaveFailed, description: error?.message || "", variant: "destructive" })
    } finally {
      setPinSaving(false)
    }
  }

  const handleClearOtpSkip = async () => {
    setOtpClearing(true)
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Admin authentication required")
      const response = await fetch("/api/admin/security/clear-otp-skip", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || t.adminSecurity.skipClearFailed)
      setOtpLastVerified(null)
      setOtpSkipUntil(null)
      toast({ title: t.adminSecurity.skipCleared })
    } catch (error: any) {
      toast({ title: t.adminSecurity.skipClearFailed, description: error?.message || "", variant: "destructive" })
    } finally {
      setOtpClearing(false)
    }
  }

  const handleChangeEmail = async () => {
    const next = newEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
      toast({ title: t.adminSecurity.verificationFailed, description: t.adminSecurity.newEmail, variant: "destructive" })
      return
    }
    setEmailSending(true)
    try {
      const auth = getFirebaseAuth()
      const firebaseUser = auth?.currentUser
      if (!firebaseUser) throw new Error("Admin authentication required")
      await verifyBeforeUpdateEmail(firebaseUser, next)
      setNewEmail("")
      toast({ title: t.adminSecurity.verificationSent })
    } catch (error: any) {
      console.error("Change email failed:", error)
      toast({ title: t.adminSecurity.verificationFailed, description: error?.message || "", variant: "destructive" })
    } finally {
      setEmailSending(false)
    }
  }

  const otpSkipActive = (() => {
    if (!otpSkipUntil) return false
    const value = otpSkipUntil
    const millis =
      typeof value?.toDate === "function"
        ? value.toDate().getTime()
        : typeof value === "number"
          ? value
          : new Date(value).getTime()
    return Number.isFinite(millis) && millis > Date.now()
  })()

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader title={t.adminSettings.title} description={t.adminSettings.subtitle} accent="indigo" />
      <div className="adm-stagger grid gap-6 lg:grid-cols-2">
        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30"><Wallet className="h-5 w-5" /></span>
              {t.adminSettings.depositTitle}
            </CardTitle>
            <CardDescription>{t.adminSettings.depositDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label className="font-semibold text-slate-700 dark:text-slate-200">{t.adminSettings.walletLabel}</Label>
              <div className="break-all rounded-2xl border-2 border-indigo-300/60 bg-indigo-500/5 px-4 py-3 font-mono text-sm font-semibold text-slate-800 dark:border-indigo-500/30 dark:text-slate-100">
                {wallet}
              </div>
              <p className="text-xs text-muted-foreground">{t.adminSettings.walletHint}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="admin-min-deposit" className="font-semibold text-slate-700 dark:text-slate-200">{t.adminSettings.minDepositLabel}</Label>
              <Input
                id="admin-min-deposit"
                type="number"
                inputMode="numeric"
                min={DEFAULT_MIN_DEPOSIT_USDT}
                max={MAX_MIN_DEPOSIT_USDT}
                step={1}
                value={minDeposit}
                onChange={(e) => setMinDeposit(e.target.value)}
                disabled={loading || saving}
                className="h-12 text-lg font-bold tabular-nums"
              />
              <p className="text-xs text-muted-foreground">{t.adminSettings.minDepositHint}</p>
              {!configured && !loading ? (
                <p className="text-xs text-muted-foreground">Using the built-in default ({formatCurrency(DEFAULT_MIN_DEPOSIT_USDT)}) — no saved setting yet.</p>
              ) : null}
            </div>

            <Button onClick={handleSave} disabled={loading || saving} className="h-11 min-h-11 bg-gradient-to-r from-indigo-600 to-violet-600 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {saving ? t.adminSettings.saving : t.adminSettings.save}
            </Button>
          </CardContent>
        </Card>

        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-lg shadow-cyan-500/30"><User className="h-5 w-5" /></span>{t.adminSettings.accountTitle}</CardTitle>
            <CardDescription>{t.adminSettings.accountDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Email</div>
              <div className="mt-1 break-all font-bold text-slate-900 dark:text-white">{user?.email || "—"}</div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Role</div>
              <div className="mt-1.5">
                <AdminStatusPill status={user?.role || "admin"} label={user?.role || "admin"} />
              </div>
            </div>
            <Button asChild variant="outline" className="h-11 min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:text-indigo-300">
              <Link href="/auth/forgot-password">{t.adminSettings.changePassword}</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-lg shadow-violet-500/30"><Layers className="h-5 w-5" /></span>{t.adminSettings.tiersTitle}</CardTitle>
            <CardDescription>{t.adminSettings.tiersDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {ZAMZAM_TIERS.map((tier, index) => (
                <div
                  key={tier.id}
                  className={`adm-hoverable flex min-h-11 items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-sm ${
                    [
                      "border-cyan-300/60 bg-cyan-500/5 dark:border-cyan-500/30",
                      "border-emerald-300/60 bg-emerald-500/5 dark:border-emerald-500/30",
                      "border-amber-300/60 bg-amber-500/5 dark:border-amber-500/30",
                      "border-rose-300/60 bg-rose-500/5 dark:border-rose-500/30",
                    ][index % 4]
                  }`}
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{tier.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatCurrency(tier.minAmount)} – {formatCurrency(tier.maxAmount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold tabular-nums text-indigo-700 dark:text-indigo-300">
                      {(tier.totalProfitRate * 100) / 2}% {t.adminSettings.perMonth}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {tier.totalProfitRate * 100}% {t.adminSettings.over60Days}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30"><Info className="h-5 w-5" /></span>{t.adminSettings.programmeTitle}</CardTitle>
            <CardDescription>{t.adminSettings.programmeDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3 text-sm">
              <div className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <dt className="text-muted-foreground">{t.adminSettings.minInvest}</dt>
                <dd className="font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(ZAMZAM_PROGRAMME.minInvestUsdt)}</dd>
              </div>
              <div className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <dt className="text-muted-foreground">{t.adminSettings.maxInvest}</dt>
                <dd className="font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(ZAMZAM_PROGRAMME.maxInvestUsdt)}</dd>
              </div>
              <div className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <dt className="text-muted-foreground">{t.adminSettings.duration}</dt>
                <dd className="font-bold tabular-nums text-slate-900 dark:text-white">
                  {ZAMZAM_PROGRAMME.durationDays} days · {ZAMZAM_POOLED_MODEL.plan === "pooled" ? "pooled" : ""}
                </dd>
              </div>
              <div className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <dt className="text-muted-foreground">{t.adminSettings.currency}</dt>
                <dd className="font-bold tabular-nums text-slate-900 dark:text-white">{ZAMZAM_PROGRAMME.currency}</dd>
              </div>
              <div className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <dt className="text-muted-foreground">{t.adminSettings.network}</dt>
                <dd className="font-bold tabular-nums text-slate-900 dark:text-white">{ZAMZAM_PROGRAMME.currencyNetwork}</dd>
              </div>
              <div className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <dt className="text-muted-foreground">{t.adminSettings.domain}</dt>
                <dd className="font-bold tabular-nums text-slate-900 dark:text-white">zamzaminvest.com</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 border-rose-300/60 dark:border-rose-500/30 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30"><ShieldCheck className="h-5 w-5" /></span>{t.adminSecurity.title}</CardTitle>
            <CardDescription>{t.adminSecurity.subtitle}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div className="space-y-4 rounded-3xl border-2 border-indigo-300/60 bg-indigo-500/5 p-4 dark:border-indigo-500/30">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{t.adminPin.title}</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {pinHas === null ? "" : pinHas ? t.adminPin.pinStatusSet : t.adminPin.pinStatusNotSet}
                </p>
                {pinHas === false ? (
                  <p className="mt-2 rounded-2xl border-2 border-amber-400/60 bg-amber-500/10 px-3 py-2.5 text-sm font-medium text-amber-900 dark:text-amber-200">
                    {t.adminSecurity.setPinFirst}
                  </p>
                ) : null}
              </div>
              {pinHas ? (
                <div className="space-y-2">
                  <Label className="font-semibold text-slate-700 dark:text-slate-200">{t.adminPin.currentPin}</Label>
                  <OtpInput value={pinCurrent} onChange={setPinCurrent} onComplete={setPinCurrent} disabled={pinSaving} />
                </div>
              ) : null}
              <div className="space-y-2">
                <Label className="font-semibold text-slate-700 dark:text-slate-200">{t.adminPin.newPin}</Label>
                <OtpInput value={pinNew} onChange={setPinNew} onComplete={setPinNew} disabled={pinSaving} />
              </div>
              <div className="space-y-2">
                <Label className="font-semibold text-slate-700 dark:text-slate-200">{t.adminPin.confirmPin}</Label>
                <OtpInput value={pinConfirm} onChange={setPinConfirm} onComplete={setPinConfirm} disabled={pinSaving} />
              </div>
              <Button onClick={handleSavePin} disabled={pinSaving || loading} className="h-11 min-h-11 bg-gradient-to-r from-indigo-600 to-violet-600 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500">
                {pinSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {t.adminPin.setPin}
              </Button>
              </div>

              <div className="space-y-2 rounded-3xl border-2 border-cyan-300/60 bg-cyan-500/5 p-4 dark:border-cyan-500/30">
                <div className="text-sm font-bold text-slate-900 dark:text-white">{t.adminSecurity.otpTitle}</div>
                <p className="text-sm text-muted-foreground">{t.adminSecurity.otpDescription}</p>
                <p className="text-sm">
                  {otpSkipActive
                    ? `${t.adminSecurity.otpSkipActive} ${formatDateTime(otpSkipUntil)}`
                    : t.adminSecurity.otpRequired}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t.adminSecurity.lastVerified}: {otpLastVerified ? formatDateTime(otpLastVerified) : t.adminSecurity.never}
                </p>
                <Button variant="outline" onClick={handleClearOtpSkip} disabled={otpClearing || !otpSkipActive} className="min-h-11 border-2 border-rose-300 bg-rose-500/5 font-semibold text-rose-600 hover:bg-rose-500/15 hover:text-rose-700 dark:border-rose-500/40 dark:text-rose-400">
                  {otpClearing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {t.adminSecurity.clearSkip}
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2 rounded-3xl border-2 border-violet-300/60 bg-violet-500/5 p-4 dark:border-violet-500/30">
                <div className="text-sm font-bold text-slate-900 dark:text-white">{t.adminSecurity.emailTitle}</div>
                <p className="text-sm text-muted-foreground">{t.adminSecurity.emailDescription}</p>
                <p className="rounded-2xl border-2 border-amber-400/60 bg-amber-500/10 px-3 py-2.5 text-sm font-medium text-amber-900 dark:text-amber-200">
                  {t.adminSecurity.emailWarning}
                </p>
                <Label htmlFor="admin-new-email" className="font-semibold text-slate-700 dark:text-slate-200">{t.adminSecurity.newEmail}</Label>
                <Input
                  id="admin-new-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder={user?.email || ""}
                  disabled={emailSending}
                  className="h-12"
                />
                <Button variant="outline" onClick={handleChangeEmail} disabled={emailSending || !newEmail.trim()} className="h-11 min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:text-indigo-300">
                  {emailSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {t.adminSecurity.sendVerificationLink}
                </Button>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-bold text-slate-900 dark:text-white">{t.adminSecurity.historyTitle}</div>
                {loginHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t.adminSecurity.historyEmpty}</p>
                ) : (
                  <div className="space-y-2">
                    {loginHistory.map((entry) => (
                      <div key={entry.id} className="adm-hoverable flex min-h-11 items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/60 px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900/60">
                        <div>
                          <div className="font-bold capitalize text-slate-900 dark:text-white">{String(entry.event || "login").replace(/_/g, " ")}</div>
                          <div className="text-xs text-muted-foreground">
                            {[entry.location, entry.ipAddress].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(entry.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
