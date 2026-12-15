"use client"

import { useEffect, useMemo, useState } from "react"
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { CheckCircle2, CreditCard, Pencil, Trash2, Wallet } from "lucide-react"
import { AdminPageHeader, AdminStatCard, AdminStatusPill } from "@/components/admin/admin-ui"
import { useAuth } from "@/contexts/auth-context"
import { useRouter } from "next/navigation"
import { getZamzamTrc20Wallet, isZamzamTrc20WalletConfigured } from "@/lib/zamzam-config"

/**
 * TRC20 wallet — single source of truth, getZamzamTrc20Wallet()
 * (lib/zamzam-config.ts ZAMZAM_DEPOSIT + env NEXT_PUBLIC_ZAMZAM_TRC20_WALLET).
 * LIVE wallet reused per Gamca 2026-12-01 14:35: TN1Q65epxZGQu9KgLjuj9X6ea5YSXmG3WS
 * (Gamca's own public wallet). Never hard-code a wallet address here.
 */
const ZAMZAM_TRC20_WALLET = getZamzamTrc20Wallet()

interface PaymentMethod {
  id: string
  name?: string
  network?: string
  address?: string
  instructions?: string
  isActive?: boolean
  minAmount?: number
  maxAmount?: number
  createdAt?: any
  updatedAt?: any
}

const defaultForm = {
  name: "USDT",
  network: "TRC20",
  address: "",
  instructions: "",
  minAmount: "100",
  maxAmount: "1000000",
  isActive: true,
}

export default function AdminPaymentsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const [methods, setMethods] = useState<PaymentMethod[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(defaultForm)

  useEffect(() => {
    if (!user) {
      router.push("/admin-login")
      return
    }

    if (user.role !== "admin") {
      router.push("/admin-login")
      return
    }

    const firestore = getFirebaseFirestore()
    if (!firestore) {
      setLoading(false)
      return
    }

    const unsubscribe = onSnapshot(collection(firestore, "paymentMethods"), (snapshot) => {
      const items = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as PaymentMethod[]

      setMethods(
        items.sort((a, b) => {
          const aTime = a.createdAt?.seconds || 0
          const bTime = b.createdAt?.seconds || 0
          return bTime - aTime
        }),
      )
      setLoading(false)
    })

    return () => unsubscribe()
  }, [router, user])

  const stats = useMemo(() => {
    const active = methods.filter((method) => method.isActive).length
    return { total: methods.length, active }
  }, [methods])

  const resetForm = () => {
    setForm(defaultForm)
    setEditingId(null)
  }

  const handleEdit = (method: PaymentMethod) => {
    setEditingId(method.id)
    setForm({
      name: method.name || "",
      network: method.network || "",
      address: method.address || "",
      instructions: method.instructions || "",
      minAmount: method.minAmount?.toString() || "",
      maxAmount: method.maxAmount?.toString() || "",
      isActive: method.isActive ?? true,
    })
  }

  const handleDelete = async (methodId: string) => {
    if (!confirm("Delete this payment method?")) return
    try {
      const firestore = getFirebaseFirestore()
      if (!firestore) throw new Error("Firestore is not ready")
      await deleteDoc(doc(firestore, "paymentMethods", methodId))
      toast({
        title: "Deleted",
        description: "Payment method removed.",
      })
    } catch (error: any) {
      toast({
        title: "Delete failed",
        description: error.message || "Unable to delete payment method.",
        variant: "destructive",
      })
    }
  }

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.address.trim()) {
      toast({
        title: "Missing required fields",
        description: "Name and address are required.",
        variant: "destructive",
      })
      return
    }

    if (form.network.trim().toUpperCase() !== "TRC20") {
      toast({
        title: "USDT (TRC20) only",
        description: "Zamzam Invest accepts USDT on TRC20 only. Other networks are not supported.",
        variant: "destructive",
      })
      return
    }

    if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(form.address.trim())) {
      toast({
        title: "Not a valid TRON address",
        description: "Enter a valid TRC20 wallet address (starts with T, 34 characters).",
        variant: "destructive",
      })
      return
    }

    setSaving(true)

    const payload = {
      name: form.name.trim(),
      network: "TRC20",
      address: form.address.trim(),
      instructions: form.instructions.trim(),
      isActive: form.isActive,
      minAmount: form.minAmount ? Number(form.minAmount) : null,
      maxAmount: form.maxAmount ? Number(form.maxAmount) : null,
      updatedAt: serverTimestamp(),
    }

    try {
      const firestore = getFirebaseFirestore()
      if (!firestore) throw new Error("Firestore is not ready")

      if (editingId) {
        await updateDoc(doc(firestore, "paymentMethods", editingId), payload)
        toast({
          title: "Updated",
          description: "Payment method updated.",
        })
      } else {
        await addDoc(collection(firestore, "paymentMethods"), {
          ...payload,
          createdAt: serverTimestamp(),
        })
        toast({
          title: "Added",
          description: "Payment method created.",
        })
      }
      resetForm()
    } catch (error: any) {
      toast({
        title: "Save failed",
        description: error.message || "Unable to save payment method.",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        eyebrow="Admin Desk"
        title="Payment Methods"
        description="USDT (TRC20) only. Manage the Zamzam deposit wallet address and payout instructions."
        accent="sky"
      />

      <div className="adm-stagger grid grid-cols-2 gap-3 sm:gap-4">
        <AdminStatCard label="Total" value={stats.total} icon={CreditCard} accent="sky" />
        <AdminStatCard label="Active" value={stats.active} icon={CheckCircle2} accent="emerald" />
      </div>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 border-sky-300/70 dark:border-sky-500/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2.5 text-base text-slate-900 dark:text-white">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30">
              <Wallet className="h-5 w-5" aria-hidden />
            </span>
            TRC20 wallet — live (Gamca&apos;s wallet, reused 2026-12-01)
          </CardTitle>
          <CardDescription>
            Single source of truth: getZamzamTrc20Wallet() — lib/zamzam-config.ts ZAMZAM_DEPOSIT, env
            NEXT_PUBLIC_ZAMZAM_TRC20_WALLET when set. Current value:{" "}
            <span className="break-all rounded-lg bg-sky-500/10 px-2 py-0.5 font-mono font-semibold text-sky-800 dark:text-sky-200" dir="ltr">{ZAMZAM_TRC20_WALLET}</span>{" "}
            {isZamzamTrc20WalletConfigured()
              ? "— valid TRON address, live for deposits."
              : "— WARNING: not a valid TRON address. Check the config."}
          </CardDescription>
        </CardHeader>
      </Card>

      <Card className="rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader>
          <CardTitle className="text-xl text-slate-900 dark:text-white">{editingId ? "Edit Payment Method" : "Add Payment Method"}</CardTitle>
          <CardDescription>Keep wallet details accurate for fast deposit approvals.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              className="min-h-11"
              placeholder="Method name (e.g. USDT TRC20)"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <Input
              className="min-h-11"
              placeholder="Network — TRC20 only"
              value={form.network}
              onChange={(event) => setForm({ ...form, network: event.target.value })}
              disabled
              title="Zamzam Invest accepts USDT on TRC20 only"
            />
          </div>
          <Input
            className="min-h-11 font-mono"
            placeholder={`Wallet address (live: ${ZAMZAM_TRC20_WALLET})`}
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
          />
          <p className="-mt-2 break-all text-xs text-slate-600 dark:text-slate-400">
            The live deposit wallet is {ZAMZAM_TRC20_WALLET}. Only change this if Gamca provides a different wallet.
          </p>
          <Textarea
            className="rounded-xl"
            placeholder="Instructions for users (optional)"
            value={form.instructions}
            onChange={(event) => setForm({ ...form, instructions: event.target.value })}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              className="min-h-11"
              type="number"
              min="0"
              step="0.01"
              placeholder="Minimum amount"
              value={form.minAmount}
              onChange={(event) => setForm({ ...form, minAmount: event.target.value })}
            />
            <Input
              className="min-h-11"
              type="number"
              min="0"
              step="0.01"
              placeholder="Maximum amount"
              value={form.maxAmount}
              onChange={(event) => setForm({ ...form, maxAmount: event.target.value })}
            />
          </div>
          <div className="flex min-h-11 items-center gap-3 rounded-2xl border-2 border-sky-200/80 bg-sky-500/5 px-4 dark:border-sky-500/30">
            <Switch checked={form.isActive} onCheckedChange={(value) => setForm({ ...form, isActive: value })} />
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Active</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleSubmit} disabled={saving} className="min-h-11 bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 px-6">
              {saving ? "Saving..." : editingId ? "Update" : "Create"}
            </Button>
            <Button variant="outline" onClick={resetForm} disabled={saving} className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 px-6">
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader>
          <CardTitle className="text-xl text-slate-900 dark:text-white">Current Methods</CardTitle>
          <CardDescription>Real-time updates from Firestore.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3" aria-label="Loading payment methods...">
              <div className="h-11 animate-pulse rounded-2xl" />
              <div className="h-11 animate-pulse rounded-2xl" />
              <p className="text-sm text-slate-500 dark:text-slate-400">Loading payment methods...</p>
            </div>
          ) : methods.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-slate-300/80 bg-slate-500/5 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">No payment methods added yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Network</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Limits</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {methods.map((method) => (
                  <TableRow key={method.id}>
                    <TableCell className="font-semibold text-slate-900 dark:text-white">{method.name || "Unnamed"}</TableCell>
                    <TableCell>
                      <span className="inline-flex rounded-full bg-sky-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-sky-700 ring-1 ring-sky-500/40 dark:text-sky-300">{method.network || "-"}</span>
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate font-mono text-xs" title={method.address || ""}>
                      {method.address || "-"}
                    </TableCell>
                    <TableCell>
                      {method.isActive ? (
                        <AdminStatusPill status="active" label="Active" />
                      ) : (
                        <AdminStatusPill status="closed" label="Inactive" />
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-medium text-slate-700 dark:text-slate-200">
                      {method.minAmount ? `$${method.minAmount}` : "-"} / {method.maxAmount ? `$${method.maxAmount}` : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleEdit(method)} className="min-h-11 border-2 border-slate-200 bg-white/70 font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 min-w-11 px-0" aria-label="Edit payment method">
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(method.id)} className="min-h-11 min-w-11 bg-rose-500/10 px-0 text-rose-600 hover:bg-rose-500/20 hover:text-rose-700 dark:text-rose-400" aria-label="Delete payment method">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
