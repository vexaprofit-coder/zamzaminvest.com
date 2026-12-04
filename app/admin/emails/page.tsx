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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Email Campaigns</h1>
          <p className="text-sm text-muted-foreground">
            Select real users from Firestore, auto-sync their emails, choose a polished template, and send a Zamzam Invest comeback campaign.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => router.push("/admin/announcements")}>
            Announcements
          </Button>
          <Button variant="outline" onClick={handlePreview} disabled={loadingPreview || sending}>
            {loadingPreview ? "Refreshing..." : "Refresh Audience"}
            <RefreshCw className="ml-2 h-4 w-4" />
          </Button>
          <Button onClick={handleSend} disabled={sending || loadingPreview || syncedEmails.length === 0}>
            {sending ? "Sending..." : "Send Campaign"}
            <Send className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PRESET_OPTIONS.map((preset) => {
          const Icon = preset.icon
          const isActive = activePreset === preset.key

          return (
            <button
              key={preset.key}
              type="button"
              onClick={() => setActivePreset(preset.key)}
              className={`rounded-3xl border p-5 text-left transition ${
                isActive
                  ? "border-emerald-500 bg-emerald-500/10 shadow-lg shadow-emerald-950/20"
                  : "border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-950/70 hover:border-emerald-400/40 hover:shadow-md"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="rounded-2xl bg-emerald-500/10 p-3 text-emerald-600">
                  <Icon className="h-5 w-5" />
                </div>
                {isActive ? <Badge>Active preset</Badge> : null}
              </div>
              <p className="mt-4 text-lg font-semibold">{preset.label}</p>
              <p className="mt-1 text-sm text-muted-foreground">{preset.description}</p>
            </button>
          )
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.12fr,0.88fr]">
        <Card className="border-border bg-card shadow-xl">
          <CardHeader>
            <div className="flex items-center gap-2 text-emerald-600">
              <Mail className="h-5 w-5" />
              <CardTitle>Campaign Builder</CardTitle>
            </div>
            <CardDescription>
              Select a template and the message body will be generated automatically. You can still edit everything manually before sending.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>Email template</Label>
              <Select value={templateKey} onValueChange={(value) => setTemplateKey(value as EmailTemplateKey)}>
                <SelectTrigger>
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
              <Label htmlFor="email-subject">Subject</Label>
              <Input id="email-subject" value={subject} onChange={(event) => setSubject(event.target.value)} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email-message">Generated message</Label>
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
              <Label>Live email preview</Label>
              <p className="text-xs text-muted-foreground">
                This is the exact email your recipients will receive (sample recipient shown).
              </p>
              <div className="overflow-hidden rounded-lg border border-border bg-white">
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
                <Label htmlFor="manual-emails">Manual email addresses</Label>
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
                <Label>Auto-synced recipient emails</Label>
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
          <Card className="border-border bg-card shadow-xl">
            <CardHeader>
              <div className="flex items-center gap-2 text-emerald-600">
                <Target className="h-5 w-5" />
                <CardTitle>Audience Filters</CardTitle>
              </div>
              <CardDescription>
                Narrow the audience by active users, paid users, withdrawn users, active investors, or a direct
                user/email search.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="search-term">Search user or email</Label>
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
                  <Label>Account status</Label>
                  <Select
                    value={filters.accountStatus}
                    onValueChange={(value) =>
                      setFilters((current) => ({
                        ...current,
                        accountStatus: value as EmailCampaignFilters["accountStatus"],
                      }))
                    }
                  >
                    <SelectTrigger>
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
                  <Label htmlFor="older-than">Older than days</Label>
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
                <Label htmlFor="min-deposit">Minimum approved deposit</Label>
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

              <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 p-4">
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

          <Card className="border-border bg-card shadow-xl">
            <CardHeader>
              <div className="flex items-center gap-2 text-emerald-600">
                <Sparkles className="h-5 w-5" />
                <CardTitle>Selection Summary</CardTitle>
              </div>
              <CardDescription>Real-time sync of users and email addresses for this campaign.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Matched audience</p>
                <p className="mt-2 text-3xl font-bold">{preview?.totalRecipients || 0}</p>
                <p className="mt-1 text-sm text-muted-foreground">Users currently matched by the selected filters.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Emails ready</p>
                <p className="mt-2 text-3xl font-bold">{syncedEmails.length}</p>
                <p className="mt-1 text-sm text-muted-foreground">Selected user emails plus manual recipients.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Paid users</p>
                <p className="mt-2 text-2xl font-bold">{preview?.summary.paidUsers || 0}</p>
                <p className="mt-1 text-sm text-muted-foreground">Approved deposits of $100 or more.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Withdrawers</p>
                <p className="mt-2 text-2xl font-bold">{preview?.summary.completedWithdrawers || 0}</p>
                <p className="mt-1 text-sm text-muted-foreground">Users who already completed withdrawals.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-2xl bg-emerald-500/10 p-3 text-emerald-600">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Recipients</p>
              <p className="text-2xl font-bold">{preview?.totalRecipients || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-2xl bg-blue-500/10 p-3 text-blue-600">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Active Users</p>
              <p className="text-2xl font-bold">{preview?.summary.activeUsers || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-2xl bg-violet-500/10 p-3 text-violet-600">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Paid Users</p>
              <p className="text-2xl font-bold">{preview?.summary.paidUsers || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-2xl bg-emerald-500/10 p-3 text-emerald-600">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Active Investors</p>
              <p className="text-2xl font-bold">{preview?.summary.activeInvestors || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-2xl bg-rose-500/10 p-3 text-rose-600">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Withdrawers</p>
              <p className="text-2xl font-bold">{preview?.summary.completedWithdrawers || 0}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border bg-card shadow-xl">
        <CardHeader className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <CardTitle>Audience and Recipient Picker</CardTitle>
            <CardDescription>
              Select exact users from Firestore, review their email addresses, then send to the selected list or add manual addresses.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleSelectAllPreview} disabled={previewUsers.length === 0}>
              Select all preview users
            </Button>
            <Button variant="outline" onClick={handleClearSelected} disabled={selectedRecipientIds.length === 0}>
              Clear selected users
            </Button>
            <Badge variant="secondary" className="w-fit">
              <Briefcase className="mr-1 h-3 w-3" />
              {activeTemplate.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="preview">
            <TabsList className="mb-4">
              <TabsTrigger value="preview">Preview Users</TabsTrigger>
              <TabsTrigger value="selected">Selected Emails</TabsTrigger>
              <TabsTrigger value="manual">Manual Emails</TabsTrigger>
            </TabsList>

            <TabsContent value="preview">
              {previewUsers.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-8 text-center text-sm text-muted-foreground">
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
                              className="h-4 w-4 rounded border-border"
                            />
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{user.displayName || user.firstName || user.email}</div>
                            <div className="text-xs text-muted-foreground">{user.email}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={user.accountStatus === "active" ? "secondary" : "outline"}>{user.accountStatus}</Badge>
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
                <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-8 text-center text-sm text-muted-foreground">
                  No selected user emails yet.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {syncedEmails.map((email) => (
                      <div key={email} className="rounded-2xl border border-border bg-muted/20 px-4 py-3 text-sm">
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
                <div className="rounded-2xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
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
