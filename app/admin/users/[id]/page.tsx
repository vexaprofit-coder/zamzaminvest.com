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
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, User, Calendar, Mail, Clock, Shield, ArrowLeft, MessageCircle, Activity, Copy, Check } from "lucide-react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import { FixDepositDatesButton } from "@/components/admin/fix-deposit-dates-button"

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
      <div className="container mx-auto py-8 flex justify-center items-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
          <p className="mt-4 text-gray-600">Loading user details...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>User Not Found</CardTitle>
            <CardDescription>The requested user could not be found.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push("/admin/users")}>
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
    <div className="container mx-auto py-8">
      <div className="mb-6">
        <Button variant="outline" onClick={() => router.push("/admin/users")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Users
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center">
              <User className="mr-2 h-5 w-5" />
              User Profile
            </CardTitle>
            <CardDescription>{user.email || "User account details"}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-16 w-16">
                  <AvatarImage src={resolveAvatarSrc(user.photoURL, user.avatar)} alt={displayName} />
                  <AvatarFallback>{initials || "U"}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <div className="truncate font-semibold">{displayName}</div>
                  <div className="truncate text-sm text-muted-foreground">{user.email}</div>
                  <Badge variant={isOnline ? "default" : "outline"} className="mt-1">
                    {isOnline ? "Online now" : "Offline"}
                  </Badge>
                </div>
              </div>

              <div className="rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Level {levelInfo.level}</span>
                  <span className="text-muted-foreground">{formatCurrency(totalInvested)} invested</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(levelInfo.progress * 100)}%` }} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {levelInfo.level >= 3
                    ? "Top level reached."
                    : `${formatCurrency(levelInfo.amountToNext)} more to reach Level ${levelInfo.level + 1}.`}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="text-xs text-muted-foreground">Wallet</div>
                  <div className="font-medium">{formatCurrency(Number(userStats?.balance || 0))}</div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="text-xs text-muted-foreground">Profit</div>
                  <div className="font-medium">{formatCurrency(Number(userStats?.earning_wallet || 0))}</div>
                </div>
                <div className="rounded-lg bg-muted/40 p-2">
                  <div className="text-xs text-muted-foreground">Locked</div>
                  <div className="font-medium">{formatCurrency(Number(userStats?.locked_wallet || 0))}</div>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-500">Email</div>
                <div className="flex items-center mt-1">
                  <Mail className="h-4 w-4 mr-2 text-gray-400" />
                  <span>{user.email}</span>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-500">User ID</div>
                <div className="mt-1 break-all text-sm text-gray-600">{user.id}</div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-500">Role</div>
                <div className="flex items-center mt-1">
                  <Shield className="h-4 w-4 mr-2 text-gray-400" />
                  <span className="capitalize">{user.role || "user"}</span>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-500">Created At</div>
                <div className="flex items-center mt-1">
                  <Calendar className="h-4 w-4 mr-2 text-gray-400" />
                  <span>{formatDate(user.createdAt)}</span>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-gray-500">Last Active</div>
                <div className="flex items-center mt-1">
                  <Clock className="h-4 w-4 mr-2 text-gray-400" />
                  <span>{formatDate(user.lastActive)}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-200">
                <FixDepositDatesButton userId={user.id} />
              </div>

              <div className="pt-4 border-t border-gray-200">
                <Button asChild className="w-full">
                  <Link href={`/admin/chats?user=${encodeURIComponent(user.id)}`}>
                    <MessageCircle className="mr-2 h-4 w-4" />
                    Open support chat
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>User Data</CardTitle>
            <CardDescription>Detailed information about this user</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="details">
              <TabsList className="mb-4 flex flex-wrap h-auto">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="investments">Investments</TabsTrigger>
                <TabsTrigger value="deposits">Deposits</TabsTrigger>
                <TabsTrigger value="withdrawals">Withdrawals</TabsTrigger>
                <TabsTrigger value="referrals">Referrals</TabsTrigger>
                <TabsTrigger value="transactions">Transactions</TabsTrigger>
                <TabsTrigger value="chat">Chat</TabsTrigger>
                <TabsTrigger value="activity">Activity</TabsTrigger>
                <TabsTrigger value="security">Security</TabsTrigger>
              </TabsList>

              <TabsContent value="details">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gray-50 p-4 rounded-md">
                      <div className="text-sm font-medium text-gray-500">Display Name</div>
                      <div className="mt-1 font-medium">{user.displayName || "Not set"}</div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-md">
                      <div className="text-sm font-medium text-gray-500">Phone Number</div>
                      <div className="mt-1 font-medium">{user.phoneNumber || "Not set"}</div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-md">
                      <div className="text-sm font-medium text-gray-500">Referral Code</div>
                      <div className="mt-1 font-medium">{user.referralCode || "Not set"}</div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-md">
                      <div className="text-sm font-medium text-gray-500">Referred By</div>
                      <div className="mt-1 font-medium">{user.referredBy || "None"}</div>
                    </div>
                  </div>

                  <div className="bg-gray-50 p-4 rounded-md">
                    <div className="text-sm font-medium text-gray-500">User Data</div>
                    <pre className="mt-2 p-2 bg-gray-100 rounded text-xs overflow-auto max-h-60">
                      {JSON.stringify(user, null, 2)}
                    </pre>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="investments">
                {userInvestments.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>No investments for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userInvestments.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between rounded-lg bg-gray-50 p-3 text-sm">
                        <div>
                          <div className="font-medium capitalize">{String(inv.tier || inv.tierId || inv.plan || "Investment")}</div>
                          <div className="text-xs text-gray-500">{formatDate(inv.createdAt)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium">{formatCurrency(Number(inv.amount || 0))}</div>
                          <div className="text-xs text-gray-500">
                            {inv.status || "-"} · {formatCurrency(Number(inv.dailyProfit || 0))}/day
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="deposits">
                {userDeposits.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>No deposits for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userDeposits.map((dep) => (
                      <div key={dep.id} className="flex items-center justify-between rounded-lg bg-gray-50 p-3 text-sm">
                        <div>
                          <div className="font-medium">{String(dep.method || "TRC20")}</div>
                          <div className="text-xs text-gray-500">{formatDate(dep.createdAt || dep.submittedAt)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium">{formatCurrency(Number(dep.amount || 0))}</div>
                          <div className="text-xs text-gray-500">{dep.status || "-"}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="withdrawals">
                {userWithdrawals.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>No withdrawals for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userWithdrawals.map((wd) => (
                      <div key={wd.id} className="flex items-center justify-between rounded-lg bg-gray-50 p-3 text-sm">
                        <div>
                          <div className="font-medium">{String(wd.method || wd.walletType || "USDT")}</div>
                          <div className="text-xs text-gray-500">{formatDate(wd.createdAt)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium">{formatCurrency(Number(wd.amount || 0))}</div>
                          <div className="text-xs text-gray-500">{wd.status || "-"}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="referrals">
                <div className="mb-4 space-y-3">
                  <div className="rounded-lg bg-muted/40 p-3">
                    <div className="text-sm font-medium">Referral link</div>
                    {referralLink ? (
                      <div className="mt-1 flex items-center gap-2">
                        <span className="min-w-0 flex-1 break-all text-sm text-muted-foreground">{referralLink}</span>
                        <Button variant="outline" size="sm" onClick={copyReferralLink}>
                          {linkCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          {linkCopied ? "Copied" : "Copy"}
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">No referral code on this account.</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-xs text-muted-foreground">Level 1 · 5%</div>
                      <div className="font-medium">{formatCurrency(bonusTotals.level1)}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-xs text-muted-foreground">Level 2 · 2%</div>
                      <div className="font-medium">{formatCurrency(bonusTotals.level2)}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-xs text-muted-foreground">Level 3 · 1%</div>
                      <div className="font-medium">{formatCurrency(bonusTotals.level3)}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-xs text-muted-foreground">Total earned</div>
                      <div className="font-medium">{formatCurrency(bonusTotals.total)}</div>
                    </div>
                  </div>
                </div>
                {userReferrals.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>No referrals from this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userReferrals.map((ref) => (
                      <div key={ref.id} className="flex items-center justify-between rounded-lg bg-gray-50 p-3 text-sm">
                        <div>
                          <div className="font-medium">{ref.referredUserEmail || ref.referredUserId || "Unknown"}</div>
                          <div className="text-xs text-gray-500">Code: {ref.referralCode || "-"}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium">{ref.status || "unknown"}</div>
                          <div className="text-xs text-gray-500">
                            Bonus: {ref.bonusPaid ? formatCurrency(Number(ref.bonusAmount || 0)) + " (paid)" : "not paid"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="transactions">
                <div className="mb-4 grid grid-cols-3 gap-3 text-sm">
                  <div className="rounded-lg bg-gray-50 p-3">
                    <div className="text-gray-500">Main wallet</div>
                    <div className="font-medium">{formatCurrency(Number(userStats?.balance || 0))}</div>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-3">
                    <div className="text-gray-500">Profit wallet</div>
                    <div className="font-medium">{formatCurrency(Number(userStats?.earning_wallet || 0))}</div>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-3">
                    <div className="text-gray-500">Locked wallet</div>
                    <div className="font-medium">{formatCurrency(Number(userStats?.locked_wallet || 0))}</div>
                  </div>
                </div>
                {userTransactions.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>No transactions for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userTransactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between rounded-lg bg-gray-50 p-3 text-sm">
                        <div>
                          <div className="font-medium capitalize">{String(tx.type || "transaction").replace(/_/g, " ")}</div>
                          <div className="text-xs text-gray-500">{formatDateTime(tx.createdAt || tx.date)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-medium">{formatCurrency(Number(tx.amount || 0))}</div>
                          <div className="text-xs text-gray-500">{tx.status || "-"}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
              <TabsContent value="chat">
                {!chatThread && chatMessages.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>No support chat for this user yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {chatThread ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 p-3 text-sm">
                        <span className="font-medium">Thread</span>
                        <Badge variant={chatThread.status === "closed" ? "outline" : "secondary"}>
                          {chatThread.status || "open"}
                        </Badge>
                        {chatThread.needsHuman ? <Badge variant="destructive">Needs human</Badge> : null}
                        <span className="text-xs text-muted-foreground">
                          Last message: {formatDate(chatThread.lastMessageAt || chatThread.updatedAt)}
                        </span>
                      </div>
                    ) : null}
                    {chatMessages.length === 0 ? (
                      <p className="py-4 text-center text-sm text-gray-500">Thread exists but has no messages yet.</p>
                    ) : (
                      chatMessages.map((msg) => (
                        <div key={msg.id} className="rounded-lg bg-gray-50 p-3 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-medium capitalize">{String(msg.sender || msg.role || "user")}</span>
                            <span className="text-xs text-gray-500">{formatDate(msg.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap">
                            {String(msg.text ?? msg.message ?? msg.content ?? "")}
                          </p>
                        </div>
                      ))
                    )}
                    <Button asChild variant="outline" className="w-full">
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
                  <div className="text-center py-8 text-gray-500">
                    <p>No activity recorded for this user in the last 30 days.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userActivities.slice(0, 30).map((act) => (
                      <div key={act.id} className="flex items-start gap-3 rounded-lg bg-gray-50 p-3 text-sm">
                        <Activity className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium capitalize">{String(act.activityType || "activity").replace(/_/g, " ")}</div>
                          <div className="text-muted-foreground">{act.description || ""}</div>
                          {act.location || act.ipAddress ? (
                            <div className="text-xs text-gray-500">
                              {[act.location, act.ipAddress].filter(Boolean).join(" · ")}
                            </div>
                          ) : null}
                        </div>
                        <span className="shrink-0 text-xs text-gray-500">{formatDate(act.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
              <TabsContent value="security">
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-xs text-muted-foreground">Email verified</div>
                      <div className="font-medium">{user.emailVerified === false ? "No" : "Yes"}</div>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-xs text-muted-foreground">OTP skip</div>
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
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-xs text-muted-foreground">Account status</div>
                      <div className="font-medium capitalize">{String(user.accountStatus || "active")}</div>
                      {user.isBanned ? <Badge variant="destructive" className="mt-1">Banned</Badge> : null}
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <div className="text-xs text-muted-foreground">Level</div>
                      <div className="font-medium">Level {levelInfo.level}</div>
                      <div className="text-xs text-muted-foreground">{formatCurrency(totalInvested)} invested</div>
                    </div>
                  </div>

                  {securityMessage ? (
                    <p className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-sm">{securityMessage}</p>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="security-reason">Reason (required to lock or ban)</Label>
                    <Input
                      id="security-reason"
                      value={securityReason}
                      onChange={(e) => setSecurityReason(e.target.value)}
                      placeholder="e.g. Suspicious withdrawals"
                      disabled={securityBusy !== null}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => runSecurityAction("reset-otp-skip")} disabled={securityBusy !== null}>
                      {securityBusy === "reset-otp-skip" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Reset OTP skip
                    </Button>
                    <Button variant="outline" onClick={() => runSecurityAction("force-password-reset")} disabled={securityBusy !== null}>
                      {securityBusy === "force-password-reset" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                      Force password reset
                    </Button>
                    {user.accountStatus === "suspended" ? (
                      <Button variant="outline" onClick={() => runSecurityAction("unlock")} disabled={securityBusy !== null}>
                        {securityBusy === "unlock" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Unlock account
                      </Button>
                    ) : (
                      <Button variant="outline" onClick={() => runSecurityAction("lock")} disabled={securityBusy !== null}>
                        {securityBusy === "lock" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Lock account
                      </Button>
                    )}
                    {user.isBanned ? (
                      <Button variant="outline" onClick={() => runSecurityAction("unban")} disabled={securityBusy !== null}>
                        {securityBusy === "unban" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Unban account
                      </Button>
                    ) : (
                      <Button variant="destructive" onClick={() => runSecurityAction("ban")} disabled={securityBusy !== null}>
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
