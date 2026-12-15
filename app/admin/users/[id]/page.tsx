"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from "firebase/firestore"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { formatCurrency, formatDateTime } from "@/lib/formatting"
import { resolveAvatarSrc } from "@/lib/avatar"
import { getLevel, levelTotalInvested } from "@/lib/levels"
import { getReferralBonusTotals, getUserReferralLink, type ReferralBonusTotals } from "@/lib/referral-service"
import { getUserActivitiesByUserId, type UserActivity } from "@/lib/user-activities-service"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, User, Calendar, Mail, Clock, Shield, ArrowLeft, MessageCircle, Activity, Copy, Check } from "lucide-react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import { FixDepositDatesButton } from "@/components/admin/fix-deposit-dates-button"
import { AdminPageHeader, AdminStatusPill } from "@/components/admin/admin-ui"

// NOTE (2026-12-04): this page used to read the user id from the `params`
// prop (`params.id`). In Next.js 15+ `params` is a Promise, so `params.id`
// is undefined at render time and every lookup failed with "User Not Found"
// even though the user doc exists. The id now comes from useParams().

export default function UserDetailsPage() {
  const { user: currentUser } = useAuth()
  const router = useRouter()
  const routeParams = useParams()
  const id = typeof routeParams.id === "string" ? routeParams.id : ""
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [userStats, setUserStats] = useState<any>(null)
  const [userReferrals, setUserReferrals] = useState<any[]>([])
  const [userTransactions, setUserTransactions] = useState<any[]>([])
  const [userInvestments, setUserInvestments] = useState<any[]>([])
  const [userDeposits, setUserDeposits] = useState<any[]>([])
  const [userWithdrawals, setUserWithdrawals] = useState<any[]>([])
  // E2 (2026-12-04) — full user view: activity, login/OTP history, chat, referral earnings.
  const [userActivities, setUserActivities] = useState<UserActivity[]>([])
  const [securityLogs, setSecurityLogs] = useState<any[]>([])
  const [chatThread, setChatThread] = useState<any>(null)
  const [chatMessages, setChatMessages] = useState<any[]>([])
  const [bonusTotals, setBonusTotals] = useState<ReferralBonusTotals>({ level1: 0, level2: 0, level3: 0, total: 0 })
  const [linkCopied, setLinkCopied] = useState(false)
  // G3 (2026-12-04) — user security management: state + admin actions.
  const [securityBusy, setSecurityBusy] = useState<string | null>(null)
  const [securityReason, setSecurityReason] = useState("")
  const [securityMessage, setSecurityMessage] = useState("")

  useEffect(() => {
    if (currentUser?.role !== "admin") {
      router.push("/admin-login")
      return
    }

    const fetchUser = async () => {
      try {
        setLoading(true)
        const firestore = getFirebaseFirestore()
        if (!firestore || !id) {
          setLoading(false)
          return
        }

        const userDoc = await getDoc(doc(firestore, "users", id))

        if (!userDoc.exists()) {
          // Unknown id — back to the list (the "User Not Found" card below
          // only shows if the redirect itself is interrupted).
          router.push("/admin/users")
          setLoading(false)
          return
        }

        setUser({
          id: userDoc.id,
          ...userDoc.data(),
        })

        // Wallets (userStats) + referrals + transactions + investments +
        // deposits + withdrawals for this user, plus (E2) activity history,
        // login/OTP history (security_logs), support chat thread + messages,
        // and referral bonus totals. Where-only queries (no orderBy) so no
        // composite index is needed; sorting is done client-side below.
        const [statsSnap, referralsSnap, transactionsSnap, investmentsSnap, depositsSnap, withdrawalsSnap, activities, securitySnap, chatSnap, chatMessagesSnap, totals] =
          await Promise.all([
            getDoc(doc(firestore, "userStats", id)),
            getDocs(query(collection(firestore, "referrals"), where("referrerId", "==", id), limit(50))),
            getDocs(
              query(collection(firestore, "transactions"), where("userId", "==", id), orderBy("createdAt", "desc"), limit(50)),
            ),
            getDocs(
              query(collection(firestore, "investments"), where("userId", "==", id), orderBy("createdAt", "desc"), limit(50)),
            ),
            getDocs(
              query(collection(firestore, "deposits"), where("userId", "==", id), orderBy("createdAt", "desc"), limit(50)),
            ),
            getDocs(
              query(collection(firestore, "withdrawals"), where("userId", "==", id), orderBy("createdAt", "desc"), limit(50)),
            ),
            getUserActivitiesByUserId(id, 30),
            getDocs(query(collection(firestore, "security_logs"), where("userId", "==", id), limit(30))),
            getDoc(doc(firestore, "chats", id)),
            getDocs(query(collection(firestore, "chatMessages"), where("userId", "==", id), limit(20))),
            getReferralBonusTotals(id),
          ])
        if (statsSnap.exists()) setUserStats(statsSnap.data())
        setUserReferrals(referralsSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setUserTransactions(transactionsSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setUserInvestments(investmentsSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setUserDeposits(depositsSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setUserWithdrawals(withdrawalsSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setUserActivities(activities)
        setBonusTotals(totals)
        const toMillis = (value: any): number => {
          if (!value) return 0
          if (typeof value?.toDate === "function") return value.toDate().getTime()
          if (value?.seconds) return value.seconds * 1000
          const parsed = new Date(value).getTime()
          return Number.isFinite(parsed) ? parsed : 0
        }
        setSecurityLogs(
          securitySnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => toMillis((b as any).timestamp) - toMillis((a as any).timestamp)),
        )
        if (chatSnap.exists()) setChatThread({ id: chatSnap.id, ...chatSnap.data() })
        setChatMessages(
          chatMessagesSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => toMillis((b as any).createdAt) - toMillis((a as any).createdAt))
            .slice(0, 10),
        )
      } catch (error) {
        console.error("Error fetching user:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchUser()
  }, [currentUser, id, router])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center py-8">
        <div className="text-center">
          <Loader2 className="mx-auto h-14 w-14 animate-spin text-indigo-600 dark:text-indigo-400" />
          <p className="mt-4 font-medium text-slate-500 dark:text-slate-400">Loading user details...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="adm-page py-2">
        <Card className="rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
          <CardHeader>
            <CardTitle>User Not Found</CardTitle>
            <CardDescription>The requested user could not be found.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push("/admin/users")} className="min-h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Users
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const formatDate = (date: any) => {
    if (!date) return "N/A"

    try {
      if (date.toDate) {
        return date.toDate().toLocaleString()
      }

      if (date.seconds) {
        return new Date(date.seconds * 1000).toLocaleString()
      }

      return new Date(date).toLocaleString()
    } catch (error) {
      return "Invalid Date"
    }
  }

  // E2 — level + online status, computed from the loaded data.
  const totalInvested = levelTotalInvested(userInvestments)
  const levelInfo = getLevel(totalInvested)
  const lastSeenMillis = (() => {
    const value = user.lastSeenAt || user.lastActive
    if (!value) return 0
    if (typeof value?.toDate === "function") return value.toDate().getTime()
    if (value?.seconds) return value.seconds * 1000
    const parsed = new Date(value).getTime()
    return Number.isFinite(parsed) ? parsed : 0
  })()
  const isOnline = lastSeenMillis > 0 && Date.now() - lastSeenMillis < 5 * 60 * 1000
  const displayName =
    user.displayName || [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "User"
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase())
    .join("")
  const referralLink = user.referralCode ? getUserReferralLink(user.referralCode) : ""

  const copyReferralLink = async () => {
    if (!referralLink) return
    try {
      await navigator.clipboard.writeText(referralLink)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2000)
    } catch {
      // Clipboard unavailable — the link text is still visible to copy by hand.
    }
  }

  // G3 — run one security action on this user (server route, admin-only,
  // logged to admin_logs). Force password reset sends the mail through the
  // existing forgot-password flow, then logs the action.
  const runSecurityAction = async (action: string) => {
    if (!user) return
    const needsReason = action === "ban" || action === "lock"
    if (needsReason && !securityReason.trim()) {
      setSecurityMessage("A reason is required for this action.")
      return
    }
    if ((action === "ban" || action === "lock") && !window.confirm(`Are you sure you want to ${action} ${user.email}?`)) {
      return
    }
    setSecurityBusy(action)
    setSecurityMessage("")
    try {
      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      if (!token) throw new Error("Admin authentication required")

      if (action === "force-password-reset") {
        const resetResponse = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: user.email }),
        })
        if (!resetResponse.ok) throw new Error("Could not send the password reset email.")
      }

      const response = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/security`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action, reason: securityReason.trim() || undefined }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || "Security action failed.")

      // Refresh the user doc so the new state shows immediately.
      const firestore = getFirebaseFirestore()
      if (firestore) {
        const fresh = await getDoc(doc(firestore, "users", user.id))
        if (fresh.exists()) setUser({ id: fresh.id, ...fresh.data() })
      }
      setSecurityReason("")
      setSecurityMessage(
        action === "force-password-reset"
          ? "Password reset email sent to the user."
          : `Action "${action}" completed.`,
      )
    } catch (error: any) {
      setSecurityMessage(error?.message || "Security action failed.")
    } finally {
      setSecurityBusy(null)
    }
  }

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        title={displayName}
        description={user.email || "User account details"}
        accent="indigo"
        actions={(
          <Button variant="outline" onClick={() => router.push("/admin/users")} className="min-h-11 rounded-xl border-2 border-indigo-300/80 bg-white/70 font-semibold text-indigo-700 hover:bg-indigo-500/10 hover:text-indigo-800 dark:border-indigo-500/40 dark:bg-slate-900/60 dark:text-indigo-300">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Users
          </Button>
        )}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 md:col-span-1">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 to-violet-500" />
          <CardHeader>
            <CardTitle className="flex items-center text-lg font-bold text-slate-900 dark:text-white">
              <span className="mr-2.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
                <User className="h-5 w-5" />
              </span>
              User Profile
            </CardTitle>
            <CardDescription>{user.email || "User account details"}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-16 w-16 ring-4 ring-indigo-500/20">
                  <AvatarImage src={resolveAvatarSrc(user.photoURL, user.avatar)} alt={displayName} />
                  <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-extrabold text-white">{initials || "U"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="truncate text-lg font-extrabold text-slate-900 dark:text-white">{displayName}</div>
                  <div className="truncate text-sm text-muted-foreground">{user.email}</div>
                  <span className="mt-1.5 inline-block">
                    <AdminStatusPill status={isOnline ? "active" : "closed"} label={isOnline ? "Online now" : "Offline"} />
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border-2 border-indigo-300/60 bg-indigo-500/10 p-4 dark:border-indigo-500/30">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-extrabold text-indigo-700 dark:text-indigo-300">Level {levelInfo.level}</span>
                  <span className="text-muted-foreground">{formatCurrency(totalInvested)} invested</span>
                </div>
                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="adm-bar h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${Math.round(levelInfo.progress * 100)}%` }} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {levelInfo.level >= 3
                    ? "Top level reached."
                    : `${formatCurrency(levelInfo.amountToNext)} more to reach Level ${levelInfo.level + 1}.`}
                </div>
              </div>

              <div className="adm-stagger grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-2xl border border-sky-300/60 bg-sky-500/10 p-3 dark:border-sky-500/30">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">Wallet</div>
                  <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(userStats?.balance || 0))}</div>
                </div>
                <div className="rounded-2xl border border-emerald-300/60 bg-emerald-500/10 p-3 dark:border-emerald-500/30">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Profit</div>
                  <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(userStats?.earning_wallet || 0))}</div>
                </div>
                <div className="rounded-2xl border border-violet-300/60 bg-violet-500/10 p-3 dark:border-violet-500/30">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">Locked</div>
                  <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(userStats?.locked_wallet || 0))}</div>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Email</div>
                <div className="flex items-center mt-1">
                  <Mail className="mr-2 h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                  <span>{user.email}</span>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">User ID</div>
                <div className="mt-1 break-all font-mono text-xs text-slate-500 dark:text-slate-400">{user.id}</div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Role</div>
                <div className="flex items-center mt-1">
                  <Shield className="mr-2 h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                  <span className="capitalize">{user.role || "user"}</span>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Created At</div>
                <div className="flex items-center mt-1">
                  <Calendar className="mr-2 h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                  <span>{formatDate(user.createdAt)}</span>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Last Active</div>
                <div className="flex items-center mt-1">
                  <Clock className="mr-2 h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                  <span>{formatDate(user.lastActive)}</span>
                </div>
              </div>

              <div className="border-t border-slate-200/80 pt-4 dark:border-slate-800">
                <FixDepositDatesButton userId={user.id} />
              </div>

              <div className="border-t border-slate-200/80 pt-4 dark:border-slate-800">
                <Button asChild className="w-full min-h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500">
                  <Link href={`/admin/chats?user=${encodeURIComponent(user.id)}`}>
                    <MessageCircle className="mr-2 h-4 w-4" />
                    Open support chat
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 md:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-slate-900 dark:text-white">User Data</CardTitle>
            <CardDescription>Detailed information about this user</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="details">
              <TabsList className="mb-5 flex h-auto flex-wrap gap-1 rounded-2xl bg-slate-100/90 p-1.5 dark:bg-slate-800/60">
                <TabsTrigger value="details" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Details</TabsTrigger>
                <TabsTrigger value="investments" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Investments</TabsTrigger>
                <TabsTrigger value="deposits" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Deposits</TabsTrigger>
                <TabsTrigger value="withdrawals" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Withdrawals</TabsTrigger>
                <TabsTrigger value="referrals" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Referrals</TabsTrigger>
                <TabsTrigger value="transactions" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Transactions</TabsTrigger>
                <TabsTrigger value="chat" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Chat</TabsTrigger>
                <TabsTrigger value="activity" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Activity</TabsTrigger>
                <TabsTrigger value="security" className="min-h-11 rounded-xl px-4 font-semibold data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-indigo-500/30">Security</TabsTrigger>
              </TabsList>

              <TabsContent value="details">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Display Name</div>
                      <div className="mt-1 font-medium">{user.displayName || "Not set"}</div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Phone Number</div>
                      <div className="mt-1 font-medium">{user.phoneNumber || "Not set"}</div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Referral Code</div>
                      <div className="mt-1 font-medium">{user.referralCode || "Not set"}</div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Referred By</div>
                      <div className="mt-1 font-medium">{user.referredBy || "None"}</div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">User Data</div>
                    <pre className="mt-2 max-h-60 overflow-auto rounded-2xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                      {JSON.stringify(user, null, 2)}
                    </pre>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="investments">
                {userInvestments.length === 0 ? (
                  <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-slate-500/5 px-6 py-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <p>No investments for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userInvestments.map((inv) => (
                      <div key={inv.id} className="adm-hoverable flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                        <div>
                          <div className="font-medium capitalize">{String(inv.tier || inv.tierId || inv.plan || "Investment")}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{formatDate(inv.createdAt)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(inv.amount || 0))}</div>
                          <div className="mt-1 flex items-center justify-end gap-2">
                            <AdminStatusPill status={String(inv.status || "unknown")} label={String(inv.status || "-")} />
                            <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                              {formatCurrency(Number(inv.dailyProfit || 0))}/day
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="deposits">
                {userDeposits.length === 0 ? (
                  <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-slate-500/5 px-6 py-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <p>No deposits for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userDeposits.map((dep) => (
                      <div key={dep.id} className="adm-hoverable flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                        <div>
                          <div className="font-medium">{String(dep.method || "TRC20")}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{formatDate(dep.createdAt || dep.submittedAt)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(dep.amount || 0))}</div>
                          <div className="mt-1">
                            <AdminStatusPill status={String(dep.status || "unknown")} label={String(dep.status || "-")} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="withdrawals">
                {userWithdrawals.length === 0 ? (
                  <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-slate-500/5 px-6 py-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <p>No withdrawals for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userWithdrawals.map((wd) => (
                      <div key={wd.id} className="adm-hoverable flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                        <div>
                          <div className="font-medium">{String(wd.method || wd.walletType || "USDT")}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{formatDate(wd.createdAt)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(wd.amount || 0))}</div>
                          <div className="mt-1">
                            <AdminStatusPill status={String(wd.status || "unknown")} label={String(wd.status || "-")} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="referrals">
                <div className="mb-4 space-y-3">
                  <div className="rounded-2xl border-2 border-fuchsia-300/60 bg-fuchsia-500/10 p-4 dark:border-fuchsia-500/30">
                    <div className="text-sm font-bold text-fuchsia-700 dark:text-fuchsia-300">Referral link</div>
                    {referralLink ? (
                      <div className="mt-1 flex items-center gap-2">
                        <span className="min-w-0 flex-1 break-all text-sm text-muted-foreground">{referralLink}</span>
                        <Button variant="outline" onClick={copyReferralLink} className="min-h-11 rounded-xl border-2 border-indigo-300/80 bg-white/70 font-semibold text-indigo-700 hover:bg-indigo-500/10 hover:text-indigo-800 dark:border-indigo-500/40 dark:bg-slate-900/60 dark:text-indigo-300 shrink-0">
                          {linkCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          {linkCopied ? "Copied" : "Copy"}
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">No referral code on this account.</p>
                    )}
                  </div>
                  <div className="adm-stagger grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                    <div className="rounded-2xl border border-violet-300/60 bg-violet-500/10 p-3.5 dark:border-violet-500/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">Level 1 · 5%</div>
                      <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(bonusTotals.level1)}</div>
                    </div>
                    <div className="rounded-2xl border border-fuchsia-300/60 bg-fuchsia-500/10 p-3.5 dark:border-fuchsia-500/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-fuchsia-700 dark:text-fuchsia-300">Level 2 · 2%</div>
                      <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(bonusTotals.level2)}</div>
                    </div>
                    <div className="rounded-2xl border border-cyan-300/60 bg-cyan-500/10 p-3.5 dark:border-cyan-500/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">Level 3 · 1%</div>
                      <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(bonusTotals.level3)}</div>
                    </div>
                    <div className="rounded-2xl border border-emerald-300/60 bg-emerald-500/10 p-3.5 dark:border-emerald-500/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Total earned</div>
                      <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(bonusTotals.total)}</div>
                    </div>
                  </div>
                </div>
                {userReferrals.length === 0 ? (
                  <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-slate-500/5 px-6 py-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <p>No referrals from this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userReferrals.map((ref) => (
                      <div key={ref.id} className="adm-hoverable flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                        <div>
                          <div className="font-medium">{ref.referredUserEmail || ref.referredUserId || "Unknown"}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Code: {ref.referralCode || "-"}</div>
                        </div>
                        <div className="text-right">
                          <AdminStatusPill status={String(ref.status || "unknown")} label={String(ref.status || "unknown")} />
                          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Bonus: {ref.bonusPaid ? formatCurrency(Number(ref.bonusAmount || 0)) + " (paid)" : "not paid"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="transactions">
                <div className="adm-stagger mb-4 grid grid-cols-3 gap-3 text-sm">
                  <div className="rounded-2xl border border-sky-300/60 bg-sky-500/10 p-3.5 dark:border-sky-500/30">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">Main wallet</div>
                    <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(userStats?.balance || 0))}</div>
                  </div>
                  <div className="rounded-2xl border border-emerald-300/60 bg-emerald-500/10 p-3.5 dark:border-emerald-500/30">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Profit wallet</div>
                    <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(userStats?.earning_wallet || 0))}</div>
                  </div>
                  <div className="rounded-2xl border border-violet-300/60 bg-violet-500/10 p-3.5 dark:border-violet-500/30">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">Locked wallet</div>
                    <div className="mt-0.5 font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(userStats?.locked_wallet || 0))}</div>
                  </div>
                </div>
                {userTransactions.length === 0 ? (
                  <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-slate-500/5 px-6 py-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <p>No transactions for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userTransactions.map((tx) => (
                      <div key={tx.id} className="adm-hoverable flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                        <div>
                          <div className="font-medium capitalize">{String(tx.type || "transaction").replace(/_/g, " ")}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(tx.createdAt || tx.date)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(Number(tx.amount || 0))}</div>
                          <div className="mt-1">
                            <AdminStatusPill status={String(tx.status || "unknown")} label={String(tx.status || "-")} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
              <TabsContent value="chat">
                {!chatThread && chatMessages.length === 0 ? (
                  <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-slate-500/5 px-6 py-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <p>No support chat for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {chatThread ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-cyan-300/60 bg-cyan-500/10 p-3.5 text-sm dark:border-cyan-500/30">
                        <span className="font-medium">Thread</span>
                        <AdminStatusPill
                          status={String(chatThread.status || "open")}
                          label={String(chatThread.status || "open")}
                        />
                        {chatThread.needsHuman ? <AdminStatusPill status="rejected" label="Needs human" /> : null}
                        <span className="text-xs text-muted-foreground">
                          Last message: {formatDate(chatThread.lastMessageAt || chatThread.updatedAt)}
                        </span>
                      </div>
                    ) : null}
                    {chatMessages.length === 0 ? (
                      <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">Thread exists but has no messages yet.</p>
                    ) : (
                      chatMessages.map((msg) => (
                        <div key={msg.id} className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                          <div className="flex items-center justify-between">
                            <span className="font-medium capitalize">{String(msg.sender || msg.role || "user")}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{formatDate(msg.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap">
                            {String(msg.text ?? msg.message ?? msg.content ?? "")}
                          </p>
                        </div>
                      ))
                    )}
                    <Button asChild variant="outline" className="w-full min-h-11 rounded-xl border-2 border-indigo-300/80 bg-white/70 font-semibold text-indigo-700 hover:bg-indigo-500/10 hover:text-indigo-800 dark:border-indigo-500/40 dark:bg-slate-900/60 dark:text-indigo-300">
                      <Link href={`/admin/chats?user=${encodeURIComponent(user.id)}`}>
                        <MessageCircle className="mr-2 h-4 w-4" />
                        Open full thread in Chats
                      </Link>
                    </Button>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="activity">
                {userActivities.length === 0 ? (
                  <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-slate-500/5 px-6 py-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <p>No activity recorded for this user in the last 30 days.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userActivities.slice(0, 30).map((act) => (
                      <div key={act.id} className="adm-hoverable flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-lg shadow-cyan-500/30"><Activity className="h-4 w-4" /></span>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium capitalize">{String(act.activityType || "activity").replace(/_/g, " ")}</div>
                          <div className="text-muted-foreground">{act.description || ""}</div>
                          {act.location || act.ipAddress ? (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {[act.location, act.ipAddress].filter(Boolean).join(" · ")}
                            </div>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{formatDate(act.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
              <TabsContent value="security">
                <div className="space-y-4">
                  <div className="adm-stagger grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                    <div className="rounded-2xl border border-sky-300/60 bg-sky-500/10 p-3.5 dark:border-sky-500/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">Email verified</div>
                      <div className="font-medium">{user.emailVerified === false ? "No" : "Yes"}</div>
                    </div>
                    <div className="rounded-2xl border border-cyan-300/60 bg-cyan-500/10 p-3.5 dark:border-cyan-500/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">OTP skip</div>
                      <div className="font-medium">
                        {(() => {
                          const until = user.otpVerifiedUntil
                          const millis =
                            until?.toDate?.() ? until.toDate().getTime() : until?.seconds ? until.seconds * 1000 : new Date(until).getTime()
                          return Number.isFinite(millis) && millis > Date.now() ? `Active until ${formatDate(until)}` : "Required on login"
                        })()}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Last verified: {user.lastOtpVerifiedAt ? formatDate(user.lastOtpVerifiedAt) : "Never"}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-amber-300/60 bg-amber-500/10 p-3.5 dark:border-amber-500/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Account status</div>
                      <div className="font-medium capitalize">{String(user.accountStatus || "active")}</div>
                      {user.isBanned ? (
                        <span className="mt-1 inline-block">
                          <AdminStatusPill status="banned" label="Banned" />
                        </span>
                      ) : null}
                    </div>
                    <div className="rounded-2xl border border-violet-300/60 bg-violet-500/10 p-3.5 dark:border-violet-500/30">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">Level</div>
                      <div className="font-medium">Level {levelInfo.level}</div>
                      <div className="text-xs text-muted-foreground">{formatCurrency(totalInvested)} invested</div>
                    </div>
                  </div>

                  {securityMessage ? (
                    <p className="rounded-2xl border-2 border-indigo-300/60 bg-indigo-500/10 px-4 py-3 text-sm font-medium text-indigo-900 dark:border-indigo-500/30 dark:text-indigo-100">{securityMessage}</p>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="security-reason" className="text-sm font-semibold text-slate-700 dark:text-slate-200">Reason (required to lock or ban)</Label>
                    <Input
                      id="security-reason"
                      value={securityReason}
                      onChange={(e) => setSecurityReason(e.target.value)}
                      placeholder="e.g. Suspicious withdrawals"
                      disabled={securityBusy !== null}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => runSecurityAction("reset-otp-skip")} disabled={securityBusy !== null} className="min-h-11 rounded-xl border-2 border-sky-300/80 bg-white/70 font-semibold text-sky-700 hover:bg-sky-500/10 hover:text-sky-800 dark:border-sky-500/40 dark:bg-slate-900/60 dark:text-sky-300">
                      {securityBusy === "reset-otp-skip" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Reset OTP skip
                    </Button>
                    <Button variant="outline" onClick={() => runSecurityAction("force-password-reset")} disabled={securityBusy !== null} className="min-h-11 rounded-xl border-2 border-cyan-300/80 bg-white/70 font-semibold text-cyan-700 hover:bg-cyan-500/10 hover:text-cyan-800 dark:border-cyan-500/40 dark:bg-slate-900/60 dark:text-cyan-300">
                      {securityBusy === "force-password-reset" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Force password reset
                    </Button>
                    {user.accountStatus === "suspended" ? (
                      <Button variant="outline" onClick={() => runSecurityAction("unlock")} disabled={securityBusy !== null} className="min-h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 font-semibold text-white shadow-lg shadow-emerald-500/30 hover:from-emerald-500 hover:to-teal-500 hover:text-white">
                        {securityBusy === "unlock" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Unlock account
                      </Button>
                    ) : (
                      <Button variant="outline" onClick={() => runSecurityAction("lock")} disabled={securityBusy !== null} className="min-h-11 rounded-xl border-2 border-amber-300/80 bg-white/70 font-semibold text-amber-700 hover:bg-amber-500/10 hover:text-amber-800 dark:border-amber-500/40 dark:bg-slate-900/60 dark:text-amber-300">
                        {securityBusy === "lock" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Lock account
                      </Button>
                    )}
                    {user.isBanned ? (
                      <Button variant="outline" onClick={() => runSecurityAction("unban")} disabled={securityBusy !== null} className="min-h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 font-semibold text-white shadow-lg shadow-emerald-500/30 hover:from-emerald-500 hover:to-teal-500 hover:text-white">
                        {securityBusy === "unban" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Unban account
                      </Button>
                    ) : (
                      <Button variant="destructive" onClick={() => runSecurityAction("ban")} disabled={securityBusy !== null} className="min-h-11 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 font-semibold text-white shadow-lg shadow-rose-500/30 hover:from-rose-500 hover:to-red-500">
                        {securityBusy === "ban" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Ban account
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Every action is admin-only and written to the admin audit log (admin_logs).
                  </p>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
