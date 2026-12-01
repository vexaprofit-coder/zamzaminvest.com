"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { formatCurrency, formatDateTime } from "@/lib/formatting"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, User, Calendar, Mail, Clock, Shield, ArrowLeft } from "lucide-react"
import { useRouter } from "next/navigation"
import { FixDepositDatesButton } from "@/components/admin/fix-deposit-dates-button"

interface UserDetailsProps {
  params: {
    id: string
  }
}

export default function UserDetailsPage({ params }: UserDetailsProps) {
  const { user: currentUser } = useAuth()
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [userStats, setUserStats] = useState<any>(null)
  const [userReferrals, setUserReferrals] = useState<any[]>([])
  const [userTransactions, setUserTransactions] = useState<any[]>([])

  useEffect(() => {
    if (currentUser?.role !== "admin") {
      router.push("/admin-login")
      return
    }

    const fetchUser = async () => {
      try {
        setLoading(true)
        const firestore = getFirebaseFirestore()
        if (!firestore) {
          setLoading(false)
          return
        }

        const userDoc = await getDoc(doc(firestore, "users", params.id))

        if (userDoc.exists()) {
          setUser({
            id: userDoc.id,
            ...userDoc.data(),
          })
        } else {
          router.push("/admin/users")
        }

        // Wallets (userStats) + referrals + transactions for this user.
        const [statsSnap, referralsSnap, transactionsSnap] = await Promise.all([
          getDoc(doc(firestore, "userStats", params.id)),
          getDocs(query(collection(firestore, "referrals"), where("referrerId", "==", params.id), limit(50))),
          getDocs(
            query(collection(firestore, "transactions"), where("userId", "==", params.id), orderBy("createdAt", "desc"), limit(50)),
          ),
        ])
        if (statsSnap.exists()) setUserStats(statsSnap.data())
        setUserReferrals(referralsSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setUserTransactions(transactionsSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
      } catch (error) {
        console.error("Error fetching user:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchUser()
  }, [currentUser, params.id, router])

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
              <TabsList className="mb-4">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="referrals">Referrals</TabsTrigger>
                <TabsTrigger value="transactions">Transactions</TabsTrigger>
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

              <TabsContent value="referrals">
                {userReferrals.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>No referrals from this user yet.</p>
                    <p className="mt-1 text-xs">Referral bonus rates are unconfirmed — do not pay bonuses on unconfirmed rates.</p>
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
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
