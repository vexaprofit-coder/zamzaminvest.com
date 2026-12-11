"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/auth-context"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { collection, query, where, getDocs } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { RefreshCw, CreditCard, CheckCircle, Clock, XCircle } from "lucide-react"
import { formatDateTime } from "@/lib/formatting"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton } from "@/components/ui/page-skeletons"

interface Deposit {
  id: string
  userId: string
  amount: number
  method: string
  status: "pending" | "completed" | "rejected" | "approved"
  reference: string
  transactionId?: string
  walletAddress?: string
  type?: string
  createdAt?: { seconds: number }
  submittedAt?: { seconds: number }
  processedAt?: { seconds: number }
}

const statusMeta: Record<string, { label: string; className: string; icon: typeof Clock }> = {
  pending: { label: "Pending review", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", icon: Clock },
  approved: { label: "Approved", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", icon: CheckCircle },
  completed: { label: "Completed", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", icon: CheckCircle },
  rejected: { label: "Rejected", className: "bg-rose-500/15 text-rose-600 dark:text-rose-400", icon: XCircle },
}

export default function DepositsPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const [deposits, setDeposits] = useState<Deposit[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const load = async () => {
    if (!user) return
    try {
      const snapshot = await getDocs(
        query(collection(db, "deposits"), where("userId", "==", user.uid || user.id)),
      )
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Deposit, "id">) }))
      rows.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
      setDeposits(rows)
    } catch (error) {
      console.error("Failed to load deposits:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.replace("/login")
      return
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, router])

  if (authLoading || !user) return <RowsSkeleton count={3} />

  return (
    <PageShell
      eyebrow="Wallet Funding"
      title="My Deposits"
      description="USDT (TRC20) deposit requests and their approval status."
      className="max-w-5xl"
    >
      <div className="flex flex-wrap gap-2">
        <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]">
          <Link href="/deposit">New deposit</Link>
        </Button>
        <Button
          variant="outline"
          disabled={refreshing}
          onClick={() => {
            setRefreshing(true)
            load()
          }}
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-emerald-500" />
            Deposit history
          </CardTitle>
          <CardDescription>Admin reviews each proof and credits your main wallet after approval.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <RowsSkeleton count={3} />
          ) : deposits.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
              <p className="text-sm text-muted-foreground">No deposits yet.</p>
              <Button asChild className="mt-4 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
                <Link href="/deposit">Make your first deposit</Link>
              </Button>
            </div>
          ) : (
            deposits.map((deposit) => {
              const meta = statusMeta[deposit.status] ?? statusMeta.pending
              const StatusIcon = meta.icon
              return (
                <div key={deposit.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
                  <div>
                    <p className="font-semibold">${Number(deposit.amount ?? 0).toFixed(2)} USDT</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(deposit.createdAt ?? deposit.submittedAt)} · {deposit.method || "TRC20"}
                      {deposit.transactionId ? ` · TX ${deposit.transactionId.slice(0, 18)}…` : ""}
                    </p>
                  </div>
                  <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.className}`}>
                    <StatusIcon className="h-3.5 w-3.5" />
                    {meta.label}
                  </span>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
