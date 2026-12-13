"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useToast } from "@/components/ui/use-toast"
import { Bell, Eye, EyeOff, Globe, Loader2, Lock, Save, Sun, User } from "lucide-react"
import {
  changePassword,
  saveUserProfile,
  type UserSettings,
} from "@/lib/user-settings-service"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { doc, getDoc } from "firebase/firestore"
import { getUserInvestments } from "@/lib/investment-service"
import { levelTotalInvested, getLevel } from "@/lib/levels"
import { formatCurrency } from "@/lib/formatting"
import { resolveAvatarSrc } from "@/lib/avatar"
import { AvatarPicker } from "@/components/avatar-picker"
import { LevelCard } from "@/components/level-card"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import { ZAMZAM_LANGUAGES } from "@/lib/zamzam-i18n"
import { ThemeToggle } from "@/components/theme-toggle"
import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton } from "@/components/ui/page-skeletons"
import { Skeleton } from "@/components/ui/skeleton"
import { ZamzamLogo } from "@/components/zamzam-logo"
import EmailActivationManager from "@/components/email-activation-manager"

/**
 * Settings — restyled 2026-12-04 to the Zamzam green/gold design (the old
 * page was still the generic VexaProfit look).
 *
 * Notification preferences now save via POST /api/user/settings (Admin SDK).
 * Client-side writes to `userSettings` were denied by the Firestore rules
 * (no rule existed for that collection), which is why every toggle failed
 * with "Could not save preference" in the 2026-12-04 live test.
 */
const GOLD_BUTTON =
  "bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]"

const fetchSettings = async (): Promise<UserSettings> => {
  const auth = getFirebaseAuth()
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
  if (!token) throw new Error("Sign-in required")
  const res = await fetch("/api/user/settings", {
    headers: { Authorization: `Bearer ${token}` },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || "Could not load settings")
  return data.settings as UserSettings
}

const saveSettings = async (updates: Partial<UserSettings>): Promise<UserSettings> => {
  const auth = getFirebaseAuth()
  const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
  if (!token) throw new Error("Sign-in required")
  const res = await fetch("/api/user/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(updates),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || "Could not save settings")
  return data.settings as UserSettings
}

export default function SettingsPage() {
  const { user, refreshUser, loading: authLoading } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const { lang, t } = useZamzamLanguage()

  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)

  const [displayName, setDisplayName] = useState("")
  const [phone, setPhone] = useState("")
  const [settings, setSettings] = useState<UserSettings | null>(null)
  // Profile photo / preset avatar + level (2026-12-04, Task F).
  const [avatar, setAvatar] = useState<string | null>(null)
  const [levelTotal, setLevelTotal] = useState(0)
  const [extrasLoading, setExtrasLoading] = useState(true)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPasswords, setShowPasswords] = useState(false)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    // (E) The settings fetch and the avatar/level fetch used to run
    // SEQUENTIALLY (avatar waited for settings) — now they run in
    // parallel, and neither blocks first paint: the shell renders
    // immediately with skeletons (see below).
    const load = async () => {
      try {
        const s = await fetchSettings()
        setSettings(s)
        setDisplayName(user.displayName || s.displayName || "")
        setPhone(user.phone || s.phone || "")
      } catch (error) {
        console.error("Failed to load settings:", error)
        toast({ title: "Could not load settings", variant: "destructive" })
      } finally {
        setLoading(false)
      }
    }
    const loadExtras = async () => {
      // Avatar preset + level total load independently of settings prefs.
      try {
        const uid = user.uid || user.id
        const db = getFirebaseFirestore()
        if (db && uid) {
          const snap = await getDoc(doc(db, "users", uid))
          const a = snap.data()?.avatar
          if (typeof a === "string") setAvatar(a)
        }
        const inv = await getUserInvestments(uid)
        setLevelTotal(levelTotalInvested(inv as { amount?: unknown; status?: string }[]))
      } catch (error) {
        console.error("Failed to load avatar/level:", error)
      } finally {
        setExtrasLoading(false)
      }
    }
    load()
    loadExtras()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await saveUserProfile({ displayName: displayName.trim(), phone: phone.trim() })
      await refreshUser()
      toast({ title: t.user.profileSaved, description: "Your profile has been updated." })
    } catch (error: unknown) {
      toast({
        title: "Could not save profile",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setSavingProfile(false)
    }
  }

  const togglePref = async (key: keyof UserSettings, value: boolean) => {
    if (!user || !settings) return
    const next = { ...settings, [key]: value }
    setSettings(next)
    setSavingPrefs(true)
    try {
      const saved = await saveSettings({ [key]: value } as Partial<UserSettings>)
      setSettings(saved)
    } catch (error) {
      console.error("Failed to save preference:", error)
      setSettings(settings)
      toast({ title: "Could not save preference", variant: "destructive" })
    } finally {
      setSavingPrefs(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      toast({ title: "Password too short", description: "New password must be at least 8 characters.", variant: "destructive" })
      return
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" })
      return
    }
    setChangingPassword(true)
    try {
      await changePassword(currentPassword, newPassword)
      toast({ title: "Password changed", description: "Your password has been updated." })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    } catch (error: unknown) {
      toast({
        title: "Could not change password",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setChangingPassword(false)
    }
  }

  // (E) Shell-first: header + static cards (language, appearance,
  // password, email) render immediately. Data-driven areas show skeletons
  // until their fetch lands; the profile inputs stay skeleton until the
  // settings fetch fills them, so typed text is never clobbered by a
  // late fetch.
  const isLoading = authLoading || loading

  return (
    <PageShell eyebrow="Account" title={t.user.settingsTitle} description={t.user.settingsSubtitle} className="max-w-4xl">
      {/* Zamzam identity header */}
      {authLoading || !user ? (
        <Card className="overflow-hidden border border-[#C9A227]/30 bg-white dark:bg-[#0B2E26]">
          <CardContent className="flex flex-wrap items-center gap-4 p-5 sm:p-6">
            <Skeleton className="h-16 w-16 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-56" />
            </div>
          </CardContent>
        </Card>
      ) : (
      <Card className="overflow-hidden border border-[#C9A227]/30 bg-white text-black dark:bg-[#0B2E26] dark:text-white">
        <CardContent className="flex flex-wrap items-center gap-4 p-5 sm:p-6">
          <Avatar className="h-16 w-16 border-2 border-[#E8C15A]/60">
            <AvatarImage src={resolveAvatarSrc(user?.photoURL, avatar)} alt={user?.displayName || user?.email || ""} />
            <AvatarFallback className="bg-[#E8C15A] text-xl font-bold text-black">
              {user?.displayName?.charAt(0) || user?.email?.charAt(0) || "U"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold">{user?.displayName || "Investor"}</p>
            <p className="truncate text-sm text-black/70 dark:text-white/70">{user?.email}</p>
            {user?.referralCode ? (
              <p className="mt-1 text-xs text-black/60 dark:text-white/60">
                Referral code: <span className="font-mono font-semibold text-[#b98a2f] dark:text-[#E8C15A]">{user.referralCode}</span>
              </p>
            ) : null}
            {/* Level at the top of the profile (2026-12-04, item I1). */}
            {(() => {
              const levelInfo = getLevel(levelTotal)
              const levelName =
                levelInfo.levelNameKey === "level1"
                  ? t.user.level1
                  : levelInfo.levelNameKey === "level2"
                    ? t.user.level2
                    : levelInfo.levelNameKey === "level3"
                      ? t.user.level3
                      : null
              // (I2) Map ALL next-level keys: the old ternary only checked
              // level2 and fell through to Level 3, so a $0 user (next =
              // Level 1) was told "Invest more to reach Level 3: $100.00".
              const nextLevelName =
                levelInfo.nextLevelNameKey === "level1"
                  ? t.user.level1
                  : levelInfo.nextLevelNameKey === "level2"
                    ? t.user.level2
                    : levelInfo.nextLevelNameKey === "level3"
                      ? t.user.level3
                      : null
              return (
                <div className="mt-3 max-w-sm">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227] px-2.5 py-1 font-bold text-black">
                      {levelName ?? t.user.levelTitle}
                    </span>
                    <span className="text-black/70 dark:text-white/70">
                      {levelInfo.level >= 3
                        ? `${formatCurrency(levelTotal)} ${t.user.levelTotalInvested.toLowerCase()}`
                        : `${t.performance.investMoreToReach} ${nextLevelName}: ${formatCurrency(levelInfo.amountToNext)}`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E8C15A] to-[#C9A227]"
                      style={{ width: `${Math.round(levelInfo.progress * 100)}%` }}
                    />
                  </div>
                </div>
              )
            })()}
          </div>
          <span className="rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            Verified &amp; Active
          </span>
        </CardContent>
      </Card>
      )}

      {/* Profile photo + preset avatars (2026-12-04, Task F). */}
      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-emerald-500" /> {t.user.profilePhoto}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {user ? (
            <AvatarPicker
              userId={user.uid || user.id}
              photoURL={user.photoURL ?? null}
              avatar={avatar}
              displayName={user.displayName || user.email || ""}
              onPhotoChange={() => refreshUser()}
              onAvatarChange={(id) => setAvatar(id)}
            />
          ) : (
            <RowsSkeleton count={2} />
          )}
        </CardContent>
      </Card>

      {/* Investor level (2026-12-04, Task F). */}
      {extrasLoading ? <Skeleton className="h-[76px] w-full rounded-2xl" /> : <LevelCard totalInvested={levelTotal} />}

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-emerald-500" /> {t.user.profile}
          </CardTitle>
          <CardDescription>Your name and phone number as shown on your account.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
              <Skeleton className="h-11 w-36" />
            </div>
          ) : (
          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="settings-name">Full name</Label>
                <Input id="settings-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-2 h-11" />
              </div>
              <div>
                <Label htmlFor="settings-phone">Phone</Label>
                <Input id="settings-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+971 …" className="mt-2 h-11" />
              </div>
            </div>
            <Button type="submit" disabled={savingProfile} className={GOLD_BUTTON}>
              {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {t.user.saveProfile}
            </Button>
          </form>
          )}
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-emerald-500" /> {t.user.language}
          </CardTitle>
          <CardDescription>English, اردو and العربية — اردو and العربية use right-to-left layout.</CardDescription>
        </CardHeader>
        {/* Language switcher lives ONLY in the navbar (F-SETTINGS): this
            card shows the current language as read-only text. */}
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Current language: {ZAMZAM_LANGUAGES.find((l) => l.code === lang)?.nativeLabel ?? lang}
          </p>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sun className="h-5 w-5 text-emerald-500" /> {t.user.appearance}
          </CardTitle>
          <CardDescription>{t.user.appearanceHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <p className="text-sm text-muted-foreground">{t.user.appearance}</p>
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-emerald-500" /> {t.user.notifications}
          </CardTitle>
          <CardDescription>Choose which updates you receive. {savingPrefs ? "Saving…" : ""}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <RowsSkeleton count={3} />
          ) : (
            [
              { key: "emailNotifications", label: "Email notifications", hint: "Deposit, withdrawal and profit updates by email." },
              { key: "withdrawalNotifications", label: "Withdrawal notifications", hint: "Status changes on your withdrawal requests." },
              { key: "referralNotifications", label: "Referral notifications", hint: "When someone joins with your link." },
            ] as { key: keyof UserSettings; label: string; hint: string }[]
          ).map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-4 rounded-2xl border border-border/60 bg-muted/20 p-4">
              <div>
                <p className="text-sm font-medium">{row.label}</p>
                <p className="text-xs text-muted-foreground">{row.hint}</p>
              </div>
              <Switch
                checked={Boolean(settings?.[row.key])}
                onCheckedChange={(v) => togglePref(row.key, v)}
                aria-label={row.label}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-emerald-500" /> {t.user.changePassword}
          </CardTitle>
          <CardDescription>You will need your current password to set a new one.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <Label htmlFor="settings-current-password">Current password</Label>
              <Input
                id="settings-current-password"
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-2 h-11"
                autoComplete="current-password"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="settings-new-password">New password</Label>
                <Input
                  id="settings-new-password"
                  type={showPasswords ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-2 h-11"
                  autoComplete="new-password"
                />
              </div>
              <div>
                <Label htmlFor="settings-confirm-password">Confirm new password</Label>
                <Input
                  id="settings-confirm-password"
                  type={showPasswords ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-2 h-11"
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={changingPassword} className={GOLD_BUTTON}>
                {changingPassword ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {t.user.changePassword}
              </Button>
              <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => setShowPasswords(!showPasswords)}>
                {showPasswords ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
                {showPasswords ? "Hide passwords" : "Show passwords"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Email verification — resend the Resend verification mail, check status. */}
      <EmailActivationManager />
    </PageShell>
  )
}
