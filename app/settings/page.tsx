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
import { Eye, EyeOff, Loader2, Lock, Save, User } from "lucide-react"
import {
  changePassword,
  getUserSettings,
  saveUserProfile,
  updateUserSettings,
  type UserSettings,
} from "@/lib/user-settings-service"
import { useZamzamLanguage, ZamzamLanguageSwitcher } from "@/components/zamzam-language-provider"
import { PageShell } from "@/components/ui/page-shell"
import EmailActivationManager from "@/components/email-activation-manager"

export default function SettingsPage() {
  const { user, refreshUser, loading: authLoading } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const { lang } = useZamzamLanguage()

  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)

  const [displayName, setDisplayName] = useState("")
  const [phone, setPhone] = useState("")
  const [settings, setSettings] = useState<UserSettings | null>(null)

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
    const load = async () => {
      try {
        const uid = user.uid || user.id
        const s = await getUserSettings(uid)
        setSettings(s)
        setDisplayName(user.displayName || s.displayName || "")
        setPhone(user.phone || s.phone || "")
      } catch (error) {
        console.error("Failed to load settings:", error)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user, authLoading, router])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await saveUserProfile({ displayName: displayName.trim(), phone: phone.trim() })
      await refreshUser()
      toast({ title: "Profile saved", description: "Your profile has been updated." })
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
      await updateUserSettings(user.uid || user.id, { [key]: value } as Partial<UserSettings>)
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

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>Loading settings…</CardTitle>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <PageShell eyebrow="Account" title="Settings" description="Profile, language, notifications and security." className="max-w-4xl">
      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-emerald-500" /> Profile
          </CardTitle>
          <CardDescription>Your name and phone number as shown on your account.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarImage src={user?.photoURL || ""} alt={user?.displayName || user?.email || ""} />
                <AvatarFallback className="text-xl">
                  {user?.displayName?.charAt(0) || user?.email?.charAt(0) || "U"}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold">{user?.displayName || "Investor"}</p>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                {user?.referralCode ? (
                  <p className="text-xs text-muted-foreground">Referral code: <span className="font-mono">{user.referralCode}</span></p>
                ) : null}
              </div>
            </div>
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
            <Button type="submit" disabled={savingProfile} className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
              {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save profile
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>Language</CardTitle>
          <CardDescription>English, Arabic and Urdu — Arabic and Urdu use right-to-left layout.</CardDescription>
        </CardHeader>
        <CardContent>
          <ZamzamLanguageSwitcher />
          <p className="mt-3 text-xs text-muted-foreground">Current language: {lang.toUpperCase()}</p>
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>Choose which updates you receive. {savingPrefs ? "Saving…" : ""}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {(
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
            <Lock className="h-5 w-5 text-emerald-500" /> Change password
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
              <Button type="submit" disabled={changingPassword} variant="outline">
                {changingPassword ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Change password
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowPasswords(!showPasswords)}>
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
