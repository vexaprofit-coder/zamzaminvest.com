"use client"

import { useEffect, useState } from "react"
import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore"
import { getFirebaseFirestore } from "@/lib/firebase"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { AdminPageHeader, AdminStatCard, AdminStatusPill } from "@/components/admin/admin-ui"
import { CalendarDays, Coins, TrendingUp, Wallet } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"
import { useRouter } from "next/navigation"
import {
  ZAMZAM_POOLED_PLAN,
  ZAMZAM_MIN_INVEST,
  ZAMZAM_MAX_INVEST,
  ZAMZAM_DURATION_DAYS,
  calculateZamzamProfit,
} from "@/lib/zamzam-investment-data"
import { ZAMZAM_RISK_WARNING } from "@/lib/zamzam-config"

/**
 * Products admin — POOLED PLAN ONLY (Zamzam Invest, locked 2026-12-01).
 * One investable product: the pooled plan. Admin may edit min/max within
 * the 100–1,000,000 USDT bounds. Duration is FIXED at 60 days and is NOT
 * editable. No per-project tiers, no Oil/Gold/Crypto products, no
 * duration picker, no product creation. Citizenship is a service, not
 * part of the pool.
 *
 * Stored in Firestore doc investmentProducts/zamzam-pooled so existing
 * reads keep working; defaults come from lib/zamzam-investment-data.ts.
 */

const PLAN_DOC_ID = "zamzam-pooled"

export default function AdminProductsPage() {
  const { user } = useAuth()
  const router = useRouter()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [existsInFirestore, setExistsInFirestore] = useState(false)
  const [form, setForm] = useState({
    name: ZAMZAM_POOLED_PLAN.name,
    description:
      "One pooled investment in Zamzam Invest overall. The company allocates across Property, Mobile & Electronics Trading, Trading Fund and Perfumes, and pays the expected target return daily for 60 days.",
    minAmount: String(ZAMZAM_MIN_INVEST),
    maxAmount: String(ZAMZAM_MAX_INVEST),
    isActive: true,
  })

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

    const unsubscribe = onSnapshot(doc(firestore, "investmentProducts", PLAN_DOC_ID), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>
        setExistsInFirestore(true)
        setForm({
          name: String(data.name || ZAMZAM_POOLED_PLAN.name),
          description: String(data.description || ""),
          minAmount: String(Number(data.minAmount ?? ZAMZAM_MIN_INVEST)),
          maxAmount: String(Number(data.maxAmount ?? ZAMZAM_MAX_INVEST)),
          isActive: data.isActive !== false,
        })
      } else {
        setExistsInFirestore(false)
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [router, user])

  const minAmount = Number(form.minAmount || 0)
  const maxAmount = Number(form.maxAmount || 0)
  const example = calculateZamzamProfit(1000)

  const handleSave = async () => {
    if (!Number.isFinite(minAmount) || !Number.isFinite(maxAmount)) {
      toast({ title: "Amounts required", description: "Enter a min and max amount in USDT." })
      return
    }
    if (minAmount < ZAMZAM_MIN_INVEST || maxAmount > ZAMZAM_MAX_INVEST || minAmount >= maxAmount) {
      toast({
        title: "Out of bounds",
        description: `Min must be at least ${ZAMZAM_MIN_INVEST} USDT and max at most ${ZAMZAM_MAX_INVEST.toLocaleString()} USDT, with min below max. Duration stays fixed at 60 days.`,
      })
      return
    }

    setSaving(true)
    try {
      const firestore = getFirebaseFirestore()
      if (!firestore) throw new Error("Firestore is not ready")

      const payload = {
        id: PLAN_DOC_ID,
        name: form.name.trim() || ZAMZAM_POOLED_PLAN.name,
        description: form.description.trim(),
        minAmount,
        maxAmount,
        // FIXED — never editable from admin.
        durationDays: ZAMZAM_DURATION_DAYS,
        minDays: ZAMZAM_DURATION_DAYS,
        maxDays: ZAMZAM_DURATION_DAYS,
        allowedDurations: [ZAMZAM_DURATION_DAYS],
        dailyProfitRate: ZAMZAM_POOLED_PLAN.dailyProfitRate,
        totalProfitRate: ZAMZAM_POOLED_PLAN.totalProfitRate,
        principalReturnDays: ZAMZAM_DURATION_DAYS,
        allocationBusinesses: [...ZAMZAM_POOLED_PLAN.allocationBusinesses],
        isActive: form.isActive,
        updatedAt: serverTimestamp(),
      }

      if (existsInFirestore) {
        await updateDoc(doc(firestore, "investmentProducts", PLAN_DOC_ID), payload)
        toast({ title: "Updated", description: "Pooled plan updated." })
      } else {
        await setDoc(doc(firestore, "investmentProducts", PLAN_DOC_ID), {
          ...payload,
          createdAt: serverTimestamp(),
        })
        setExistsInFirestore(true)
        toast({ title: "Created", description: "Pooled plan saved to Firestore." })
      }
    } catch (error: any) {
      toast({ title: "Save failed", description: error.message || "Unable to save plan." })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">Loading pooled plan...</p>
  }

  return (
    <div className="adm-page space-y-6">
      <AdminPageHeader
        title="Pooled Plan"
        description="The single Zamzam Invest plan. Investors invest once overall — no per-project picker, no duration picker."
        accent="amber"
        actions={(
          <>
            <AdminStatusPill
              status={existsInFirestore ? "verified" : "pending"}
              label={existsInFirestore ? "Saved in Firestore" : "Using locked defaults"}
            />
            <AdminStatusPill status={form.isActive ? "active" : "closed"} label={form.isActive ? "Active" : "Paused"} />
          </>
        )}
      />

      <Card className="rounded-3xl border-2 border-amber-400/60 bg-amber-500/10 shadow-none dark:border-amber-500/40">
        <CardContent className="pt-4 text-sm font-medium text-amber-900 dark:text-amber-200">{ZAMZAM_RISK_WARNING.en}</CardContent>
      </Card>

      <div className="adm-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard label="Min amount (USDT)" value={form.minAmount} icon={Coins} accent="amber" hint={`Lower bound: ${ZAMZAM_MIN_INVEST} USDT.`} />
        <AdminStatCard label="Max amount (USDT)" value={form.maxAmount} icon={Wallet} accent="rose" hint={`Upper bound: ${ZAMZAM_MAX_INVEST.toLocaleString()} USDT.`} />
        <AdminStatCard label="Duration (days)" value={ZAMZAM_DURATION_DAYS} icon={CalendarDays} accent="violet" hint="Fixed, not editable" />
        <AdminStatCard label="Example total profit" value={`$${example.totalProfit.toFixed(2)}`} icon={TrendingUp} accent="emerald" hint={`$1,000 example · $${example.dailyProfit.toFixed(2)}/day`} />
      </div>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 border-amber-300/70 dark:border-amber-500/40">
        <CardHeader>
          <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">{ZAMZAM_POOLED_PLAN.name}</CardTitle>
          <CardDescription>
            Fixed 60 days · 60–120% expected / target total return by tier · daily profit = amount × tier rate / 60 · capital locked 60 days,
            capital back day 60. Example: $1,000 → ${example.dailyProfit.toFixed(2)}/day, ${example.totalProfit.toFixed(2)} total.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="Plan name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <Textarea
            placeholder="Description"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Min amount (USDT)</label>
              <Input
                type="number"
                min={ZAMZAM_MIN_INVEST}
                max={ZAMZAM_MAX_INVEST}
                value={form.minAmount}
                onChange={(event) => setForm({ ...form, minAmount: event.target.value })}
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Lower bound: {ZAMZAM_MIN_INVEST} USDT.</p>
            </div>
            <div>
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Max amount (USDT)</label>
              <Input
                type="number"
                min={ZAMZAM_MIN_INVEST}
                max={ZAMZAM_MAX_INVEST}
                value={form.maxAmount}
                onChange={(event) => setForm({ ...form, maxAmount: event.target.value })}
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Upper bound: {ZAMZAM_MAX_INVEST.toLocaleString()} USDT.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Duration (days) — fixed, not editable</label>
              <Input type="number" value={ZAMZAM_DURATION_DAYS} disabled title="Duration is fixed at 60 days" />
            </div>
            <div>
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Capital return</label>
              <Input value="Day 60" disabled title="Capital returns on day 60" />
            </div>
          </div>
          <div className="flex min-h-11 items-center gap-3 rounded-2xl border-2 border-amber-300/60 bg-amber-500/5 px-4 py-3 dark:border-amber-500/30">
            <Switch checked={form.isActive} onCheckedChange={(value) => setForm({ ...form, isActive: value })} />
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Active plan</span>
          </div>
          <Button onClick={handleSave} disabled={saving} className="min-h-11 bg-gradient-to-r from-indigo-600 to-violet-600 font-semibold text-white shadow-lg shadow-indigo-500/30 hover:from-indigo-500 hover:to-violet-500">
            {saving ? "Saving..." : "Save pooled plan"}
          </Button>
        </CardContent>
      </Card>

      <Card className="adm-hoverable rounded-3xl border border-slate-200/80 bg-white/80 shadow-[0_18px_44px_-28px_rgba(30,41,82,0.5)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/70">
        <CardHeader>
          <CardTitle className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Where pooled money is allocated</CardTitle>
          <CardDescription>
            Company allocation businesses — shown for admin context only. Investors do NOT pick one of these.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="adm-stagger grid gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100 sm:grid-cols-2">
            <li className="adm-hoverable flex min-h-11 items-center gap-2.5 rounded-2xl border-2 border-emerald-300/60 bg-emerald-500/5 px-4 py-3 dark:border-emerald-500/30">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" aria-hidden /> Property
            </li>
            <li className="adm-hoverable flex min-h-11 items-center gap-2.5 rounded-2xl border-2 border-cyan-300/60 bg-cyan-500/5 px-4 py-3 dark:border-cyan-500/30">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-cyan-500" aria-hidden /> Mobile &amp; Electronics Trading
            </li>
            <li className="adm-hoverable flex min-h-11 items-center gap-2.5 rounded-2xl border-2 border-violet-300/60 bg-violet-500/5 px-4 py-3 dark:border-violet-500/30">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-violet-500" aria-hidden /> Trading Fund
            </li>
            <li className="adm-hoverable flex min-h-11 items-center gap-2.5 rounded-2xl border-2 border-rose-300/60 bg-rose-500/5 px-4 py-3 dark:border-rose-500/30">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" aria-hidden /> Perfumes
            </li>
          </ul>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Dual Nationality / Citizenship is a service (consult / apply), not part of the 60-day pool.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
