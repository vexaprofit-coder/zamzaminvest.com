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
import { PageShell } from "@/components/ui/page-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { Loader2, Save, Wallet } from "lucide-react"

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
    <PageShell title={t.adminSettings.title} description={t.adminSettings.subtitle}>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              {t.adminSettings.depositTitle}
            </CardTitle>
            <CardDescription>{t.adminSettings.depositDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>{t.adminSettings.walletLabel}</Label>
              <div className="break-all rounded-lg border border-border/60 bg-muted/40 px-3 py-2 font-mono text-sm">
                {wallet}
              </div>
              <p className="text-xs text-muted-foreground">{t.adminSettings.walletHint}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="admin-min-deposit">{t.adminSettings.minDepositLabel}</Label>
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
                className="h-12"
              />
              <p className="text-xs text-muted-foreground">{t.adminSettings.minDepositHint}</p>
              {!configured && !loading ? (
                <p className="text-xs text-muted-foreground">Using the built-in default ({formatCurrency(DEFAULT_MIN_DEPOSIT_USDT)}) — no saved setting yet.</p>
              ) : null}
            </div>

            <Button onClick={handleSave} disabled={loading || saving} className="h-11">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {saving ? t.adminSettings.saving : t.adminSettings.save}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.adminSettings.accountTitle}</CardTitle>
            <CardDescription>{t.adminSettings.accountDescription}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="text-sm text-muted-foreground">Email</div>
              <div className="mt-1 break-all font-medium">{user?.email || "—"}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">Role</div>
              <Badge className="mt-1" variant="secondary">
                {user?.role || "admin"}
              </Badge>
            </div>
            <Button asChild variant="outline" className="h-11">
              <Link href="/auth/forgot-password">{t.adminSettings.changePassword}</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.adminSettings.tiersTitle}</CardTitle>
            <CardDescription>{t.adminSettings.tiersDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {ZAMZAM_TIERS.map((tier) => (
                <div key={tier.id} className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm">
                  <div>
                    <div className="font-medium">{tier.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatCurrency(tier.minAmount)} – {formatCurrency(tier.maxAmount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium">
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

        <Card>
          <CardHeader>
            <CardTitle>{t.adminSettings.programmeTitle}</CardTitle>
            <CardDescription>{t.adminSettings.programmeDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">{t.adminSettings.minInvest}</dt>
                <dd className="font-medium">{formatCurrency(ZAMZAM_PROGRAMME.minInvestUsdt)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">{t.adminSettings.maxInvest}</dt>
                <dd className="font-medium">{formatCurrency(ZAMZAM_PROGRAMME.maxInvestUsdt)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">{t.adminSettings.duration}</dt>
                <dd className="font-medium">
                  {ZAMZAM_PROGRAMME.durationDays} days · {ZAMZAM_POOLED_MODEL.plan === "pooled" ? "pooled" : ""}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">{t.adminSettings.currency}</dt>
                <dd className="font-medium">{ZAMZAM_PROGRAMME.currency}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">{t.adminSettings.network}</dt>
                <dd className="font-medium">{ZAMZAM_PROGRAMME.currencyNetwork}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">{t.adminSettings.domain}</dt>
                <dd className="font-medium">zamzaminvest.com</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t.adminSecurity.title}</CardTitle>
            <CardDescription>{t.adminSecurity.subtitle}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <div className="text-sm font-medium">{t.adminPin.title}</div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {pinHas === null ? "" : pinHas ? t.adminPin.pinStatusSet : t.adminPin.pinStatusNotSet}
                </p>
                {pinHas === false ? (
                  <p className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
                    {t.adminSecurity.setPinFirst}
                  </p>
                ) : null}
              </div>
              {pinHas ? (
                <div className="space-y-2">
                  <Label>{t.adminPin.currentPin}</Label>
                  <OtpInput value={pinCurrent} onChange={setPinCurrent} onComplete={setPinCurrent} disabled={pinSaving} />
                </div>
              ) : null}
              <div className="space-y-2">
                <Label>{t.adminPin.newPin}</Label>
                <OtpInput value={pinNew} onChange={setPinNew} onComplete={setPinNew} disabled={pinSaving} />
              </div>
              <div className="space-y-2">
                <Label>{t.adminPin.confirmPin}</Label>
                <OtpInput value={pinConfirm} onChange={setPinConfirm} onComplete={setPinConfirm} disabled={pinSaving} />
              </div>
              <Button onClick={handleSavePin} disabled={pinSaving || loading} className="h-11">
                {pinSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                {t.adminPin.setPin}
              </Button>

              <div className="space-y-2 border-t pt-4">
                <div className="text-sm font-medium">{t.adminSecurity.otpTitle}</div>
                <p className="text-sm text-muted-foreground">{t.adminSecurity.otpDescription}</p>
                <p className="text-sm">
                  {otpSkipActive
                    ? `${t.adminSecurity.otpSkipActive} ${formatDateTime(otpSkipUntil)}`
                    : t.adminSecurity.otpRequired}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t.adminSecurity.lastVerified}: {otpLastVerified ? formatDateTime(otpLastVerified) : t.adminSecurity.never}
                </p>
                <Button variant="outline" onClick={handleClearOtpSkip} disabled={otpClearing || !otpSkipActive}>
                  {otpClearing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {t.adminSecurity.clearSkip}
                </Button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-sm font-medium">{t.adminSecurity.emailTitle}</div>
                <p className="text-sm text-muted-foreground">{t.adminSecurity.emailDescription}</p>
                <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
                  {t.adminSecurity.emailWarning}
                </p>
                <Label htmlFor="admin-new-email">{t.adminSecurity.newEmail}</Label>
                <Input
                  id="admin-new-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder={user?.email || ""}
                  disabled={emailSending}
                  className="h-12"
                />
                <Button variant="outline" onClick={handleChangeEmail} disabled={emailSending || !newEmail.trim()} className="h-11">
                  {emailSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {t.adminSecurity.sendVerificationLink}
                </Button>
              </div>

              <div className="space-y-2 border-t pt-4">
                <div className="text-sm font-medium">{t.adminSecurity.historyTitle}</div>
                {loginHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t.adminSecurity.historyEmpty}</p>
                ) : (
                  <div className="space-y-2">
                    {loginHistory.map((entry) => (
                      <div key={entry.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm">
                        <div>
                          <div className="font-medium capitalize">{String(entry.event || "login").replace(/_/g, " ")}</div>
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
    </PageShell>
  )
}
