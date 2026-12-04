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
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/use-toast"
import { Pencil, Trash2 } from "lucide-react"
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
    <div className="container mx-auto py-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Payment Methods</h1>
          <p className="text-gray-600">
            USDT (TRC20) only. Manage the Zamzam deposit wallet address and payout instructions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline">{stats.total} total</Badge>
          <Badge variant="outline" className="text-green-600 border-green-600">
            {stats.active} active
          </Badge>
        </div>
      </div>

      <Card className="mb-6 border-emerald-500/40 bg-emerald-500/5">
        <CardHeader>
          <CardTitle className="text-base">TRC20 wallet — live (Gamca&apos;s wallet, reused 2026-12-01)</CardTitle>
          <CardDescription>
            Single source of truth: getZamzamTrc20Wallet() — lib/zamzam-config.ts ZAMZAM_DEPOSIT, env
            NEXT_PUBLIC_ZAMZAM_TRC20_WALLET when set. Current value:{" "}
            <span className="font-mono break-all">{ZAMZAM_TRC20_WALLET}</span>{" "}
            {isZamzamTrc20WalletConfigured()
              ? "— valid TRON address, live for deposits."
              : "— WARNING: not a valid TRON address. Check the config."}
          </CardDescription>
        </CardHeader>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{editingId ? "Edit Payment Method" : "Add Payment Method"}</CardTitle>
          <CardDescription>Keep wallet details accurate for fast deposit approvals.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              placeholder="Method name (e.g. USDT TRC20)"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <Input
              placeholder="Network — TRC20 only"
              value={form.network}
              onChange={(event) => setForm({ ...form, network: event.target.value })}
              disabled
              title="Zamzam Invest accepts USDT on TRC20 only"
            />
          </div>
          <Input
            placeholder={`Wallet address (live: ${ZAMZAM_TRC20_WALLET})`}
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
          />
          <p className="-mt-2 text-xs text-slate-600 dark:text-slate-500">
            The live deposit wallet is {ZAMZAM_TRC20_WALLET}. Only change this if Gamca provides a different wallet.
          </p>
          <Textarea
            placeholder="Instructions for users (optional)"
            value={form.instructions}
            onChange={(event) => setForm({ ...form, instructions: event.target.value })}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="Minimum amount"
              value={form.minAmount}
              onChange={(event) => setForm({ ...form, minAmount: event.target.value })}
            />
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="Maximum amount"
              value={form.maxAmount}
              onChange={(event) => setForm({ ...form, maxAmount: event.target.value })}
            />
          </div>
          <div className="flex items-center gap-3">
            <Switch checked={form.isActive} onCheckedChange={(value) => setForm({ ...form, isActive: value })} />
            <span className="text-sm text-gray-600">Active</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleSubmit} disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update" : "Create"}
            </Button>
            <Button variant="outline" onClick={resetForm} disabled={saving}>
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Current Methods</CardTitle>
          <CardDescription>Real-time updates from Firestore.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500">Loading payment methods...</p>
          ) : methods.length === 0 ? (
            <p className="text-sm text-gray-500">No payment methods added yet.</p>
          ) : (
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
                    <TableCell className="font-medium">{method.name || "Unnamed"}</TableCell>
                    <TableCell>{method.network || "-"}</TableCell>
                    <TableCell className="max-w-[220px] truncate" title={method.address || ""}>
                      {method.address || "-"}
                    </TableCell>
                    <TableCell>
                      {method.isActive ? (
                        <Badge className="bg-green-100 text-green-700" variant="secondary">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {method.minAmount ? `$${method.minAmount}` : "-"} / {method.maxAmount ? `$${method.maxAmount}` : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleEdit(method)}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(method.id)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
