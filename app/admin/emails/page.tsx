"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { ADMIN_ACCENTS, AdminPageHeader, AdminStatCard, AdminStatusPill } from "@/components/admin/admin-ui"
import { getFirebaseAuth } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import {
  BadgeDollarSign,
  Briefcase,
  Crown,
  Mail,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react"

type EmailTemplateKey = "reactivation" | "job_offer" | "withdrawal_winback" | "vip_return"
type AudiencePresetKey = "all_active" | "paid_users" | "withdrawn_users" | "active_investors"

interface EmailCampaignFilters {
  accountStatus: "all" | "active" | "pending_verification" | "pending_activation" | "suspended" | "banned"
  olderThanDays: number
  minApprovedDeposit: number
  hasActiveInvestment: boolean
  hasCompletedWithdrawal: boolean
  searchTerm: string
}

interface CampaignAudienceUser {
  userId: string
  email: string
  firstName: string
  lastName: string
  displayName: string
  accountStatus: string
  accountAgeDays: number
  approvedDepositTotal: number
  approvedDepositCount: number
  hasActiveInvestment: boolean
  completedWithdrawalCount: number
  totalWithdrawn: number
}

interface CampaignPreview {
  users: CampaignAudienceUser[]
  totalRecipients: number
  summary: {
    activeUsers: number
    paidUsers: number
    activeInvestors: number
    completedWithdrawers: number
    totalApprovedDeposits: number
  }
}

const TEMPLATE_OPTIONS: Array<{
  key: EmailTemplateKey
  label: string
  description: string
  defaultSubject: string
  defaultMessage: string
}> = [
  {
    key: "reactivation",
    label: "Reactivation Campaign",
    description: "General return campaign for users who already know zamzaminvest.com.",
    defaultSubject: "Account update from zamzaminvest.com",
    defaultMessage:
      "Your zamzaminvest.com account is still active and available.\n\nYou can sign in to review your account, check the latest pages, and continue from where you stopped.",
  },
  {
    key: "job_offer",
    label: "Referral Return Offer",
    description: "Promote referral growth and team-building return offer. (Jobs page removed — no jobs feature in Zamzam Invest.)",
    defaultSubject: "Referral updates are available on zamzaminvest.com",
    defaultMessage:
      "Your zamzaminvest.com account can still be used for referral activity and team growth.\n\nIf you want to build your team again, now is a good time to log in, review your referrals, and continue with your account activity.",
  },
  {
    key: "withdrawal_winback",
    label: "Withdrawal Winback",
    description: "Reach users who already withdrew before and invite them back.",
    defaultSubject: "A quick account update from zamzaminvest.com",
    defaultMessage:
      "You already have successful account history on zamzaminvest.com, including earlier wallet activity and withdrawals.\n\nMany users come back after an earlier withdrawal to continue using the wallet, referrals, and current account tools they already know.",
  },
  {
    key: "vip_return",
    label: "VIP Return Offer",
    description: "Premium comeback message for stronger deposit and paid users.",
    defaultSubject: "Important account update from zamzaminvest.com",
    defaultMessage:
      "We are reaching out because your account already shows meaningful activity on zamzaminvest.com.\n\nThis is a good time to log in again, review your current account position, and continue using the platform.",
  },
  {
    key: "announcement",
    label: "Zamzam Announcement",
    description: "Branded Zamzam announcement (green header + gold-Z logo) — your message sent as-is.",
    defaultSubject: "News from Zamzam Invest",
    defaultMessage:
      "We have an update for you from Zamzam Invest.\n\nLog in to your dashboard to see the latest news and continue from where you stopped.",
  },
]

const PRESET_OPTIONS: Array<{
  key: AudiencePresetKey
  label: string
  description: string
  icon: typeof Users
  apply: EmailCampaignFilters
}> = [
  {
    key: "all_active",
    label: "Active Users",
    description: "All active accounts with no minimum deposit restriction.",
    icon: Users,
    apply: {
      accountStatus: "active",
      olderThanDays: 0,
      minApprovedDeposit: 0,
      hasActiveInvestment: false,
      hasCompletedWithdrawal: false,
      searchTerm: "",
    },
  },
  {
    key: "paid_users",
    label: "Paid Users",
    description: "Users with at least $100 in approved deposits (pooled plan minimum).",
    icon: BadgeDollarSign,
    apply: {
      accountStatus: "active",
      olderThanDays: 0,
      minApprovedDeposit: 100,
      hasActiveInvestment: false,
      hasCompletedWithdrawal: false,
      searchTerm: "",
    },
  },
  {
    key: "withdrawn_users",
    label: "Withdrawn Users",
    description: "Users who already completed at least one withdrawal.",
    icon: Wallet,
    apply: {
      accountStatus: "all",
      olderThanDays: 0,
      minApprovedDeposit: 0,
      hasActiveInvestment: false,
      hasCompletedWithdrawal: true,
      searchTerm: "",
    },
  },
  {
    key: "active_investors",
    label: "Active Investors",
    description: "Users with an active investment running right now.",
    icon: TrendingUp,
    apply: {
      accountStatus: "active",
      olderThanDays: 0,
      minApprovedDeposit: 0,
      hasActiveInvestment: true,
      hasCompletedWithdrawal: false,
      searchTerm: "",
    },
  },
]

const DEFAULT_FILTERS: EmailCampaignFilters = {
  accountStatus: "all",
  olderThanDays: 0,
  minApprovedDeposit: 0,
  hasActiveInvestment: false,
  hasCompletedWithdrawal: false,
  searchTerm: "",
}

const formatMoney = (value: number) => `$${Number(value || 0).toFixed(2)}`

const parseManualEmails = (value: string) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return Array.from(
    new Set(
      value
        .split(/[\n,; ]+/)
        .map((email) => email.trim().toLowerCase())
        .filter((email) => emailRegex.test(email)),
    ),
  )
}

export default function AdminEmailsPage() {
  const [templateKey, setTemplateKey] = useState<EmailTemplateKey>("reactivation")
  const [subject, setSubject] = useState(TEMPLATE_OPTIONS[0].defaultSubject)
  const [message, setMessage] = useState(TEMPLATE_OPTIONS[0].defaultMessage)
  const [filters, setFilters] = useState<EmailCampaignFilters>(DEFAULT_FILTERS)
  const [activePreset, setActivePreset] = useState<AudiencePresetKey>("all_active")
  const [preview, setPreview] = useState<CampaignPreview | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [htmlPreview, setHtmlPreview] = useState("")
  const [loadingHtmlPreview, setLoadingHtmlPreview] = useState(false)
  const [sending, setSending] = useState(false)
  const [manualEmails, setManualEmails] = useState("")
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>([])
  const { toast } = useToast()
  const router = useRouter()
  const { user } = useAuth()

  useEffect(() => {
    // Admin only — the admin layout also gates, this is the page-level check.
    if (!user) {
      router.push("/admin-login")
      return
    }
    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }
  }, [user, router])

  const activeTemplate = useMemo(
    () => TEMPLATE_OPTIONS.find((template) => template.key === templateKey) || TEMPLATE_OPTIONS[0],
    [templateKey],
  )

  const parsedManualEmails = useMemo(() => parseManualEmails(manualEmails), [manualEmails])

  const previewUsers = preview?.users || []
  const selectedPreviewUsers = useMemo(
    () => previewUsers.filter((user) => selectedRecipientIds.includes(user.userId)),
    [previewUsers, selectedRecipientIds],
  )

  const syncedEmails = useMemo(
    () => Array.from(new Set([...selectedPreviewUsers.map((user) => user.email), ...parsedManualEmails])),
    [selectedPreviewUsers, parsedManualEmails],
  )

  const runCampaignAction = async (
    action: "preview" | "send",
    options?: {
      showToast?: boolean
    },
  ) => {
    const auth = getFirebaseAuth()
    const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
    if (!token) {
      throw new Error("Missing admin auth token")
    }

    const response = await fetch("/api/admin/email-campaigns", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action,
        templateKey,
        subject,
        message,
        filters,
        selectedUserIds: action === "send" ? selectedRecipientIds : [],
        manualEmails: parsedManualEmails,
      }),
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(data?.error || `Failed to ${action} campaign`)
    }

    if (data?.preview) {
      setPreview(data.preview)
      setSelectedRecipientIds((current) => {
        const validCurrent = current.filter((id) => data.preview.users.some((user: CampaignAudienceUser) => user.userId === id))
        return validCurrent
      })
    }

    if (options?.showToast && action === "preview") {
      toast({
        title: "Audience synced",
        description: `${data?.preview?.totalRecipients || 0} users matched. Select the recipients you want before sending.`,
      })
    }

    return data
  }

  // Live HTML preview of the selected template (debounced, admin only).
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        setLoadingHtmlPreview(true)
        const auth = getFirebaseAuth()
        const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
        if (!token) return
        const response = await fetch("/api/admin/email-preview", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ templateKey, subject, message }),
        })
        const data = await response.json().catch(() => ({}))
        if (response.ok && data?.html) setHtmlPreview(String(data.html))
      } catch {
        // preview is best-effort
      } finally {
        setLoadingHtmlPreview(false)
      }
    }, 600)
    return () => window.clearTimeout(timer)
  }, [templateKey, subject, message])

  useEffect(() => {
    setSubject(activeTemplate.defaultSubject)
    setMessage(activeTemplate.defaultMessage)
  }, [activeTemplate])

  useEffect(() => {
    const preset = PRESET_OPTIONS.find((option) => option.key === activePreset)
    if (!preset) return
    setFilters(preset.apply)
  }, [activePreset])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      runCampaignAction("preview").catch((error: any) => {
        console.error("Audience preview failed:", error)
      })
    }, 250)

    return () => window.clearTimeout(timer)
  }, [filters])

  const handlePreview = async () => {
    try {
      setLoadingPreview(true)
      await runCampaignAction("preview", { showToast: true })
    } catch (error: any) {
      toast({
        title: "Preview failed",
        description: error?.message || "Try again.",
        variant: "destructive",
      })
    } finally {
      setLoadingPreview(false)
    }
  }

  const handleSend = async () => {
    if (selectedRecipientIds.length === 0 && parsedManualEmails.length === 0) {
      toast({
        title: "No recipients selected",
        description: "Select users from the preview list or add manual emails before sending.",
        variant: "destructive",
      })
      return
    }

    try {
      setSending(true)
      const data = await runCampaignAction("send")
      toast({
        title: "Campaign sent",
        description: `${data?.sentCount || 0} emails sent${data?.failedCount ? `, ${data.failedCount} failed` : ""}.`,
      })
    } catch (error: any) {
      toast({
        title: "Send failed",
        description: error?.message || "Try again.",
        variant: "destructive",
      })
    } finally {
      setSending(false)
    }
  }

  const handleToggleRecipient = (userId: string) => {
    setSelectedRecipientIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    )
  }

  const handleSelectAllPreview = () => {
    setSelectedRecipientIds(previewUsers.map((user) => user.userId))
  }

  const handleClearSelected = () => {
    setSelectedRecipientIds([])
  }

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        title="Email Campaigns"
        description="Select real users from Firestore, auto-sync their emails, choose a polished template, and send a Zamzam Invest comeback campaign."
        accent="rose"
        actions={(
          <>
            <Button variant="outline" onClick={() => router.push("/admin/announcements")} className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:text-indigo-300">
              Announcements
            </Button>
            <Button variant="outline" onClick={handlePreview} disabled={loadingPreview || sending} className="min-h-11 border-2 border-rose-300 bg-rose-500/5 font-semibold text-rose-700 hover:bg-rose-500/15 hover:text-rose-800 dark:border-rose-500/40 dark:text-rose-300">
              {loadingPreview ? "Refreshing..." : "Refresh Audience"}
              <RefreshCw className="ml-2 h-4 w-4" />
            </Button>
            <Button onClick={handleSend} disabled={sending || loadingPreview || syncedEmails.length === 0} className="min-h-11 bg-gradient-to-r from-indigo-600 to-violet-600 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500">
              {sending ? "Sending..." : "Send Campaign"}
              <Send className="ml-2 h-4 w-4" />
            </Button>
          </>
        )}
      />

      <div className="adm-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PRESET_OPTIONS.map((preset, index) => {
          const Icon = preset.icon
          const isActive = activePreset === preset.key
          const accent = ADMIN_ACCENTS[(["rose", "amber", "violet", "emerald"] as const)[index % 4]]

          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => setActivePreset(preset.key)}
              aria-pressed={isActive}
              className={`adm-hoverable min-h-11 rounded-3xl border-2 p-5 text-left backdrop-blur transition-colors ${
                isActive
                  ? `${accent.border} ${accent.soft} shadow-lg`
                  : "border-slate-200/80 bg-white/80 hover:border-rose-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-rose-500/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${accent.chip}`}>
                  <Icon className="h-5 w-5" />
                </div>
                {isActive ? <Badge className={`${accent.bar} text-white hover:opacity-90`}>Active preset</Badge> : null}
              </div>
              <p className="mt-4 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">{preset.label}</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{preset.description}</p>
            </button>
          )
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.12fr,0.88fr]">
        <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30">
                <Mail className="h-5 w-5" />
              </span>
              <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Campaign Builder</CardTitle>
            </div>
            <CardDescription>
              Select a template and the message body will be generated automatically. You can still edit everything manually before sending.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label className="font-semibold text-slate-700 dark:text-slate-200">Email template</Label>
              <Select value={templateKey} onValueChange={(value) => setTemplateKey(value as EmailTemplateKey)}>
                <SelectTrigger className="min-h-11 border-2 font-semibold">
                  <SelectValue placeholder="Select template" />
                </SelectTrigger>
                <SelectContent>
                  {TEMPLATE_OPTIONS.map((option) => (
                    <SelectItem key={option.key} value={option.key}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{activeTemplate.description}</p>
            </div>

            <div className="space-y-2">
              <Label className="font-semibold text-slate-700 dark:text-slate-200" htmlFor="email-subject">Subject</Label>
              <Input id="email-subject" value={subject} onChange={(event) => setSubject(event.target.value)} />
            </div>

            <div className="space-y-2">
              <Label className="font-semibold text-slate-700 dark:text-slate-200" htmlFor="email-message">Generated message</Label>
              <Textarea
                id="email-message"
                rows={10}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Template body will appear here."
              />
              <p className="text-xs text-muted-foreground">
                The generated text already includes updated platform messaging and return-copy. (No bonus offer is promised — bonus rates are unconfirmed.)
              </p>
            </div>

            <div className="space-y-2">
              <Label className="font-semibold text-slate-700 dark:text-slate-200">Live email preview</Label>
              <p className="text-xs text-muted-foreground">
                This is the exact email your recipients will receive (sample recipient shown).
              </p>
              <div className="overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-inner dark:border-slate-700">
                {loadingHtmlPreview && !htmlPreview ? (
                  <p className="p-4 text-sm text-muted-foreground">Building preview…</p>
                ) : htmlPreview ? (
                  <iframe title="Email preview" srcDoc={htmlPreview} className="h-[420px] w-full" sandbox="" />
                ) : (
                  <p className="p-4 text-sm text-muted-foreground">Preview unavailable — check the template and try again.</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <Label className="font-semibold text-slate-700 dark:text-slate-200" htmlFor="manual-emails">Manual email addresses</Label>
                <Textarea
                  id="manual-emails"
                  rows={6}
                  value={manualEmails}
                  onChange={(event) => setManualEmails(event.target.value)}
                  placeholder="Paste one or more emails separated by commas or new lines."
                />
                <p className="text-xs text-muted-foreground">
                  Use this when you want to manually send to someone outside the selected audience list.
                </p>
              </div>

              <div className="space-y-2">
                <Label className="font-semibold text-slate-700 dark:text-slate-200">Auto-synced recipient emails</Label>
                <Textarea
                  rows={6}
                  value={syncedEmails.join("\n")}
                  readOnly
                  placeholder="Selected user emails will appear here automatically."
                />
                <p className="text-xs text-muted-foreground">
                  This list combines selected Firestore users and any manual addresses you entered.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-lg shadow-cyan-500/30">
                  <Target className="h-5 w-5" />
                </span>
                <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Audience Filters</CardTitle>
              </div>
              <CardDescription>
                Narrow the audience by active users, paid users, withdrawn users, active investors, or a direct
                user/email search.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label className="font-semibold text-slate-700 dark:text-slate-200" htmlFor="search-term">Search user or email</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="search-term"
                    className="pl-9"
                    value={filters.searchTerm}
                    onChange={(event) => setFilters((current) => ({ ...current, searchTerm: event.target.value }))}
                    placeholder="Search by user name or email"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="font-semibold text-slate-700 dark:text-slate-200">Account status</Label>
                  <Select
                    value={filters.accountStatus}
                    onValueChange={(value) =>
                      setFilters((current) => ({
                        ...current,
                        accountStatus: value as EmailCampaignFilters["accountStatus"],
                      }))
                    }
                  >
                    <SelectTrigger className="min-h-11 border-2 font-semibold">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All statuses</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="pending_verification">Pending verification</SelectItem>
                      <SelectItem value="pending_activation">Pending activation</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                      <SelectItem value="banned">Banned</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="font-semibold text-slate-700 dark:text-slate-200" htmlFor="older-than">Older than days</Label>
                  <Input
                    id="older-than"
                    type="number"
                    min={0}
                    value={filters.olderThanDays}
                    onChange={(event) =>
                      setFilters((current) => ({ ...current, olderThanDays: Number(event.target.value || 0) }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="font-semibold text-slate-700 dark:text-slate-200" htmlFor="min-deposit">Minimum approved deposit</Label>
                <Input
                  id="min-deposit"
                  type="number"
                  min={0}
                  value={filters.minApprovedDeposit}
                  onChange={(event) =>
                    setFilters((current) => ({ ...current, minApprovedDeposit: Number(event.target.value || 0) }))
                  }
                />
              </div>

              <div className="space-y-3 rounded-3xl border-2 border-rose-300/50 bg-rose-500/5 p-4 dark:border-rose-500/25">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Only users with active investments</p>
                    <p className="text-xs text-muted-foreground">Useful when you want to target current market users.</p>
                  </div>
                  <Switch
                    checked={filters.hasActiveInvestment}
                    onCheckedChange={(checked) => setFilters((current) => ({ ...current, hasActiveInvestment: checked }))}
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Only users with completed withdrawals</p>
                    <p className="text-xs text-muted-foreground">Useful for comeback emails to users who already cashed out before.</p>
                  </div>
                  <Switch
                    checked={filters.hasCompletedWithdrawal}
                    onCheckedChange={(checked) =>
                      setFilters((current) => ({ ...current, hasCompletedWithdrawal: checked }))
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/30">
                  <Sparkles className="h-5 w-5" />
                </span>
                <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Selection Summary</CardTitle>
              </div>
              <CardDescription>Real-time sync of users and email addresses for this campaign.</CardDescription>
            </CardHeader>
            <CardContent className="adm-stagger grid gap-4 sm:grid-cols-2">
              <div className="adm-hoverable rounded-3xl border-2 border-rose-300/60 bg-rose-500/5 p-4 dark:border-rose-500/30">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-700 dark:text-rose-300">Matched audience</p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">{preview?.totalRecipients || 0}</p>
                <p className="mt-1 text-sm text-muted-foreground">Users currently matched by the selected filters.</p>
              </div>
              <div className="adm-hoverable rounded-3xl border-2 border-violet-300/60 bg-violet-500/5 p-4 dark:border-violet-500/30">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700 dark:text-violet-300">Emails ready</p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">{syncedEmails.length}</p>
                <p className="mt-1 text-sm text-muted-foreground">Selected user emails plus manual recipients.</p>
              </div>
              <div className="adm-hoverable rounded-3xl border-2 border-amber-300/60 bg-amber-500/5 p-4 dark:border-amber-500/30">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-amber-300">Paid users</p>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">{preview?.summary.paidUsers || 0}</p>
                <p className="mt-1 text-sm text-muted-foreground">Approved deposits of $100 or more.</p>
              </div>
              <div className="adm-hoverable rounded-3xl border-2 border-cyan-300/60 bg-cyan-500/5 p-4 dark:border-cyan-500/30">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-700 dark:text-cyan-300">Withdrawers</p>
                <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">{preview?.summary.completedWithdrawers || 0}</p>
                <p className="mt-1 text-sm text-muted-foreground">Users who already completed withdrawals.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="adm-stagger grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <AdminStatCard label="Recipients" value={preview?.totalRecipients || 0} icon={Mail} accent="rose" />
        <AdminStatCard label="Active Users" value={preview?.summary.activeUsers || 0} icon={UserCheck} accent="cyan" />
        <AdminStatCard label="Paid Users" value={preview?.summary.paidUsers || 0} icon={Crown} accent="amber" />
        <AdminStatCard label="Active Investors" value={preview?.summary.activeInvestors || 0} icon={TrendingUp} accent="emerald" />
        <AdminStatCard label="Withdrawers" value={preview?.summary.completedWithdrawers || 0} icon={Wallet} accent="violet" />
      </div>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Audience and Recipient Picker</CardTitle>
            <CardDescription>
              Select exact users from Firestore, review their email addresses, then send to the selected list or add manual addresses.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleSelectAllPreview} disabled={previewUsers.length === 0} className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:text-indigo-300">
              Select all preview users
            </Button>
            <Button variant="outline" onClick={handleClearSelected} disabled={selectedRecipientIds.length === 0} className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:text-indigo-300">
              Clear selected users
            </Button>
            <Badge variant="secondary" className="min-h-11 w-fit rounded-full border border-violet-300/70 bg-violet-500/10 px-4 font-bold text-violet-700 dark:border-violet-500/40 dark:text-violet-300">
              <Briefcase className="mr-1 h-3 w-3" />
              {activeTemplate.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="preview">
            <TabsList className="mb-4 h-auto flex-wrap rounded-full border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-800/80">
              <TabsTrigger value="preview" className="min-h-11 rounded-full px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white">Preview Users</TabsTrigger>
              <TabsTrigger value="selected" className="min-h-11 rounded-full px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white">Selected Emails</TabsTrigger>
              <TabsTrigger value="manual" className="min-h-11 rounded-full px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white">Manual Emails</TabsTrigger>
            </TabsList>

            <TabsContent value="preview">
              {previewUsers.length === 0 ? (
                <div className="rounded-3xl border-2 border-dashed border-rose-300/60 bg-rose-500/5 p-8 text-center text-sm text-slate-500 dark:border-rose-500/25 dark:text-slate-400">
                  No users match the current filters yet.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Select</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Age</TableHead>
                      <TableHead>Approved Deposits</TableHead>
                      <TableHead>Withdrawals</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewUsers.map((user) => {
                      const checked = selectedRecipientIds.includes(user.userId)
                      return (
                        <TableRow key={user.userId}>
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleRecipient(user.userId)}
                              className="h-5 w-5 rounded accent-indigo-600"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{user.displayName || user.firstName || user.email}</div>
                            <div className="text-xs text-muted-foreground">{user.email}</div>
                          </TableCell>
                          <TableCell>
                            <AdminStatusPill status={user.accountStatus} label={user.accountStatus} />
                          </TableCell>
                          <TableCell>{user.accountAgeDays} days</TableCell>
                          <TableCell>
                            <div className="font-medium">{formatMoney(user.approvedDepositTotal)}</div>
                            <div className="text-xs text-muted-foreground">{user.approvedDepositCount} deposits</div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{user.completedWithdrawalCount}</div>
                            <div className="text-xs text-muted-foreground">{formatMoney(user.totalWithdrawn)}</div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </TabsContent>

            <TabsContent value="selected">
              {syncedEmails.length === 0 ? (
                <div className="rounded-3xl border-2 border-dashed border-rose-300/60 bg-rose-500/5 p-8 text-center text-sm text-slate-500 dark:border-rose-500/25 dark:text-slate-400">
                  No selected user emails yet.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {syncedEmails.map((email) => (
                      <div key={email} className="adm-hoverable truncate rounded-2xl border border-violet-300/50 bg-violet-500/5 px-4 py-3 text-sm font-medium dark:border-violet-500/25">
                        {email}
                      </div>
                    ))}
                  </div>
                  <Textarea rows={10} readOnly value={syncedEmails.join("\n")} />
                </div>
              )}
            </TabsContent>

            <TabsContent value="manual">
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-amber-300/60 bg-amber-500/5 p-4 text-sm text-slate-600 dark:border-amber-500/30 dark:text-slate-300">
                  Manual addresses are also included in the final send list. Current valid manual emails: {parsedManualEmails.length}
                </div>
                <Textarea rows={10} value={manualEmails} onChange={(event) => setManualEmails(event.target.value)} />
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
