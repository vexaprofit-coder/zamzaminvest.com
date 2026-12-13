"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import { useRouter } from "next/navigation"
import { PageShell } from "@/components/ui/page-shell"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { collection, orderBy, query, onSnapshot } from "firebase/firestore"
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase"
import { CheckCircle, XCircle, Clock, CreditCard, User, Calendar } from "lucide-react"
import Image from "next/image"
import { formatCurrency, formatDateTime, pickTimelineDate } from "@/lib/formatting"
import { getUserDirectory, type UserDirectoryEntry } from "@/lib/firestore-service"
import { getZamzamTrc20Wallet } from "@/lib/zamzam-config"

/**
 * TRC20 deposit wallet — single source of truth, getZamzamTrc20Wallet()
 * (lib/zamzam-config.ts ZAMZAM_DEPOSIT + env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET).
 * LIVE wallet reused per Gamca 2026-12-01 14:35: TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS
 * (Gamca's own public wallet). Never hard-code an address here.
 */
const ZAMZAM_TRC20_WALLET = getZamzamTrc20Wallet()

interface Deposit {
  id: string
  userId: string
  userEmail?: string
  amount: number
  status: "pending" | "approved" | "rejected"
  createdAt?: any
  submittedAt?: any
  processedAt?: any
  processedBy?: string
  notes?: string
  packageActivated?: boolean
  packageName?: string
  type?: string
  method?: string
  reference?: string
  walletAddress?: string
  transactionId?: string
  screenshot?: string
  // TRC20 auto-approval (2026-12-13)
  txid?: string
  receivedAmount?: number
  creditedAmount?: number
  requestedAmount?: number
  approvalSource?: "manual" | "auto_trc20"
  autoVerifyFlag?: string
  autoVerifyReason?: string
  fromAddress?: string
}

export default function AdminDepositsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const [deposits, setDeposits] = useState<Deposit[]>([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState<string | null>(null)
  const [selectedDeposit, setSelectedDeposit] = useState<Deposit | null>(null)
  const [notes, setNotes] = useState("")
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null)
  const [userDirectory, setUserDirectory] = useState<Record<string, UserDirectoryEntry>>({})

  useEffect(() => {
    if (!user) {
      router.push("/admin-login")
      return
    }

    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }

    getUserDirectory().then(setUserDirectory).catch(() => undefined)

    const firestore = getFirebaseFirestore()
    if (!firestore) {
      setLoading(false)
      return
    }

    // Set up real-time listener for deposits
    const depositsQuery = query(collection(firestore, "deposits"), orderBy("createdAt", "desc"))

    const unsubscribe = onSnapshot(depositsQuery, (snapshot) => {
      const depositsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Deposit[]

      setDeposits(depositsData)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [user, router])

  const processDeposit = async (depositId: string, status: "approved" | "rejected") => {
    if (status === "rejected" && !notes.trim()) {
      toast({
        title: "Reason required",
        description: "Add a short rejection note before rejecting a deposit.",
        variant: "destructive",
      })
      return
    }

    setProcessing(depositId)

    try {
      console.log("🔄 Processing deposit:", depositId, "with status:", status)

      const auth = getFirebaseAuth()
      const token = auth?.currentUser ? await auth.currentUser.getIdToken() : null
      const res = await fetch("/api/process-deposit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ depositId, status, notes: notes.trim() }),
      })

      const responseText = await res.text()
      let data: any = {}
      if (responseText) {
        try {
          data = JSON.parse(responseText)
        } catch {
          data = { error: responseText }
        }
      }
      if (!res.ok) {
        throw new Error(data?.error || "Failed to process deposit")
      }

      toast({
        title: "Success!",
        description: `Deposit ${status} successfully`,
        duration: 5000,
      })

      setSelectedDeposit(null)
      setNotes("")
    } catch (error: any) {
      console.error("❌ Error processing deposit:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to process deposit",
        variant: "destructive",
        duration: 8000,
      })
    } finally {
      setProcessing(null)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="text-emerald-600 border-emerald-600">
            <Clock className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        )
      case "approved":
        return (
          <Badge variant="outline" className="text-green-600 border-green-600">
            <CheckCircle className="w-3 h-3 mr-1" />
            Completed
          </Badge>
        )
      case "rejected":
        return (
          <Badge variant="outline" className="text-red-600 border-red-600">
            <XCircle className="w-3 h-3 mr-1" />
            Rejected
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getDepositLabel = (deposit: Deposit) => {
    return "Wallet Top-up"
  }

  if (loading) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4">Loading deposits...</p>
        </div>
      </div>
    )
  }

  return (
    <PageShell
      eyebrow="Admin Desk"
      title="Deposit management"
      description="Review USDT (TRC20) wallet top-ups, inspect payment proof, and keep every approval decision documented. Deposits go to the Zamzam TRC20 wallet from lib/zamzam-config.ts (env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET when set)."
      actions={
        <>
          <Badge variant="outline" className="text-emerald-600 border-emerald-600">
            {deposits.filter((d) => d.status === "pending").length} Pending
          </Badge>
          <Badge variant="outline" className="text-green-600 border-green-600">
            {deposits.filter((d) => d.status === "approved").length} Completed
          </Badge>
        </>
      }
      className="max-w-6xl"
    >
      <div className="grid grid-cols-1 gap-6">
        {deposits.map((deposit) => {
          const owner = userDirectory[deposit.userId]
          const processedByUser = deposit.processedBy ? userDirectory[deposit.processedBy] : undefined

          return (
            <Card key={deposit.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <CardTitle className="flex items-center text-lg">
                    <CreditCard className="w-5 h-5 mr-2" />
                    {getDepositLabel(deposit)}
                  </CardTitle>
                  <CardDescription className="flex items-center mt-1">
                    <User className="w-4 h-4 mr-1" />
                    {deposit.userEmail || owner?.email || owner?.displayName || deposit.userId}
                  </CardDescription>
                </div>
                <div className="text-right">
                  {getStatusBadge(deposit.status)}
                  <div className="text-2xl font-bold text-green-600 mt-1">{formatCurrency(deposit.amount)}</div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* User & Transaction Details in Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                {/* Transaction Info */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-gray-800 border-b pb-1">Transaction Details</h4>
                  <div>
                    <p className="text-xs text-gray-500">Transaction ID</p>
                    <p className="font-mono text-sm break-all bg-gray-50 p-2 rounded">
                      {deposit.txid || deposit.transactionId || "Not provided"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Method</p>
                    <p className="text-sm font-medium">{deposit.method || "TRC20"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Approval source</p>
                    <p className="text-sm font-medium">
                      {deposit.approvalSource === "auto_trc20"
                        ? "Auto (TRC20 verified)"
                        : deposit.status === "approved"
                          ? "Manual (admin)"
                          : "—"}
                    </p>
                  </div>
                  {deposit.receivedAmount !== undefined && (
                    <div>
                      <p className="text-xs text-gray-500">Received on-chain</p>
                      <p className="text-sm font-medium">
                        {formatCurrency(deposit.receivedAmount)} USDT
                        {deposit.requestedAmount !== undefined && deposit.requestedAmount !== deposit.receivedAmount
                          ? ` (requested ${formatCurrency(deposit.requestedAmount)})`
                          : ""}
                      </p>
                    </div>
                  )}
                  {deposit.autoVerifyFlag === "manual_review" && deposit.status === "pending" && (
                    <div className="rounded bg-amber-50 p-2">
                      <p className="text-xs font-semibold text-amber-700">Auto-verify flagged for manual review</p>
                      <p className="text-xs text-amber-700">{deposit.autoVerifyReason || "reason not recorded"}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-gray-500">Wallet Address</p>
                    <p className="font-mono text-xs break-all text-gray-600">
                      {deposit.walletAddress || ZAMZAM_TRC20_WALLET}
                    </p>
                  </div>
                </div>

                {/* Dates & Status */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-gray-800 border-b pb-1">Timeline</h4>
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-2 text-gray-500" />
                    <div>
                      <p className="text-xs text-gray-500">Submitted</p>
                      <p className="text-sm font-medium">
                        {formatDateTime(pickTimelineDate(deposit.createdAt, deposit.submittedAt))}
                      </p>
                    </div>
                  </div>
                  {deposit.processedAt && (
                    <div className="flex items-center">
                      <Calendar className="w-4 h-4 mr-2 text-gray-500" />
                      <div>
                        <p className="text-xs text-gray-500">Processed</p>
                        <p className="text-sm font-medium">{formatDateTime(deposit.processedAt)}</p>
                      </div>
                    </div>
                  )}
                  {deposit.processedBy && (
                    <div>
                      <p className="text-xs text-gray-500">Processed By</p>
                      <p className="text-sm font-medium">
                        {processedByUser?.email || processedByUser?.displayName || deposit.processedBy}
                      </p>
                    </div>
                  )}
                </div>

                {/* Screenshot */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-gray-800 border-b pb-1">Transaction Proof</h4>
                  {deposit.screenshot ? (
                    <div>
                      <div
                        className="relative w-full h-32 bg-gray-100 rounded-lg overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => setSelectedScreenshot(deposit.screenshot || null)}
                      >
                        <Image
                          src={deposit.screenshot || "/placeholder.svg"}
                          alt="Transaction Screenshot"
                          fill
                          className="object-cover"
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full mt-2 bg-transparent"
                        onClick={() => setSelectedScreenshot(deposit.screenshot || null)}
                      >
                        View Full Screenshot
                      </Button>
                    </div>
                  ) : (
                    <div className="w-full h-32 bg-gray-100 rounded-lg flex items-center justify-center">
                      <p className="text-gray-500 text-sm">No screenshot provided</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Admin Notes */}
              {deposit.notes && (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-500 font-medium">Admin Notes</p>
                  <p className="text-sm mt-1">{deposit.notes}</p>
                </div>
              )}

              {/* Action Buttons */}
              {deposit.status === "pending" && (
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button onClick={() => setSelectedDeposit(deposit)} variant="outline" className="flex-1">
                    Review & Add Notes
                  </Button>
                  <Button
                    onClick={() => processDeposit(deposit.id, "approved")}
                    disabled={processing === deposit.id}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    {processing === deposit.id ? "Processing..." : "✅ Quick Approve"}
                  </Button>
                  <Button
                    onClick={() => processDeposit(deposit.id, "rejected")}
                    disabled={processing === deposit.id}
                    variant="destructive"
                    className="flex-1"
                  >
                    {processing === deposit.id ? "Processing..." : "❌ Reject"}
                  </Button>
                </div>
              )}

              {/* Status Indicators */}
              {deposit.status === "approved" && (
                <div className="flex items-center justify-between bg-green-50 p-3 rounded-lg">
                  <div className="flex items-center text-green-600">
                    <CheckCircle className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium">Deposit Completed</span>
                  </div>
                </div>
              )}

              {deposit.status === "rejected" && (
                <div className="bg-red-50 p-3 rounded-lg">
                  <div className="flex items-center text-red-600">
                    <XCircle className="w-4 h-4 mr-2" />
                    <span className="text-sm font-medium">Deposit Rejected</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          )
        })}
      </div>

      {deposits.length === 0 && (
        <Card>
          <CardContent className="text-center py-8">
            <CreditCard className="w-12 h-12 mx-auto text-gray-400 mb-4" />
            <p className="text-gray-500">No deposits found</p>
          </CardContent>
        </Card>
      )}

      {/* Screenshot Modal */}
      {selectedScreenshot && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="relative max-w-4xl max-h-full">
            <div className="relative">
              <Image
                src={selectedScreenshot || "/placeholder.svg"}
                alt="Transaction Screenshot"
                width={800}
                height={600}
                className="max-w-full max-h-[80vh] object-contain rounded-lg"
              />
              <Button
                onClick={() => setSelectedScreenshot(null)}
                variant="outline"
                size="sm"
                className="absolute top-4 right-4 bg-white"
              >
                ✕ Close
              </Button>
            </div>
            <div className="text-center mt-4">
              <Button onClick={() => setSelectedScreenshot(null)} variant="outline" className="bg-white">
                Close Screenshot
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {selectedDeposit && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Review Deposit</CardTitle>
              <CardDescription>
                {getDepositLabel(selectedDeposit)} - {formatCurrency(selectedDeposit.amount)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Admin Notes</label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add notes about this deposit..."
                  className="mt-1"
                />
              </div>

              <div className="flex space-x-4">
                <Button
                  onClick={() => processDeposit(selectedDeposit.id, "approved")}
                  disabled={processing === selectedDeposit.id}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  {processing === selectedDeposit.id ? (
                    <>Processing...</>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Approve
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => processDeposit(selectedDeposit.id, "rejected")}
                  disabled={processing === selectedDeposit.id}
                  variant="destructive"
                  className="flex-1"
                >
                  {processing === selectedDeposit.id ? (
                    <>Processing...</>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 mr-2" />
                      Reject
                    </>
                  )}
                </Button>
              </div>

              <Button
                onClick={() => {
                  setSelectedDeposit(null)
                  setNotes("")
                }}
                variant="outline"
                className="w-full"
              >
                Cancel
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </PageShell>
  )
}
