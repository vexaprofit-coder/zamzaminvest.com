"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Briefcase, CalendarClock, TrendingUp, Wallet } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { RowsSkeleton, StatCardsSkeleton } from "@/components/ui/page-skeletons"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuth } from "@/contexts/auth-context"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import type { ZamzamLanguage } from "@/lib/zamzam-i18n"
import { getUserInvestments } from "@/lib/investment-service"
import { calculateZamzamProfit } from "@/lib/zamzam-investment-data"
import { formatCurrency, formatDate, parseDate, toNumber, type DateLike } from "@/lib/formatting"

interface InvestmentItem {
  id: string
  amount?: number
  dailyProfit?: number
  totalProfit?: number
  tierName?: string
  status?: string
  createdAt?: DateLike
  lockUntil?: DateLike
}

interface PageStrings {
  subtitle: string
  activeTitle: string
  activeHint: string
  historyTitle: string
  historyHint: string
  noActive: string
  noHistory: string
  started: string
  expectedTotal: string
  capitalBack: string
  pooledPlan: string
  statusActive: string
  statusCompleted: string
  statusReleased: string
  statusCancelled: string
}

/**
 * Page strings in EN / AR / UR. Investment rows themselves come from the
 * user's live Firestore investments (getUserInvestments) — nothing here
 * is placeholder or demo data.
 */
const STR: Record<ZamzamLanguage, PageStrings> = {
  en: {
    subtitle: "All of your pooled investments — active cycles and finished history.",
    activeTitle: "Active investments",
    activeHint: "Capital locked for 60 days · daily profit credited daily.",
    historyTitle: "History",
    historyHint: "Finished cycles — capital returned on day 60.",
    noActive: "No active investments yet.",
    noHistory: "No finished investments yet.",
    started: "Started",
    expectedTotal: "expected in 60 days",
    capitalBack: "Capital back",
    pooledPlan: "Pooled plan",
    statusActive: "Active",
    statusCompleted: "Completed",
    statusReleased: "Released",
    statusCancelled: "Cancelled",
  },
  ar: {
    subtitle: "جميع استثماراتك الموحدة — الدورات النشطة والسجل المنتهي.",
    activeTitle: "الاستثمارات النشطة",
    activeHint: "رأس المال مقفل لمدة 60 يومًا · الربح اليومي يُضاف كل يوم.",
    historyTitle: "السجل",
    historyHint: "الدورات المنتهية — يعود رأس المال في اليوم 60.",
    noActive: "لا توجد استثمارات نشطة بعد.",
    noHistory: "لا توجد استثمارات منتهية بعد.",
    started: "بدأ",
    expectedTotal: "المتوقع في 60 يومًا",
    capitalBack: "عودة رأس المال",
    pooledPlan: "الخطة الموحدة",
    statusActive: "نشط",
    statusCompleted: "مكتمل",
    statusReleased: "مُحرَّر",
    statusCancelled: "ملغي",
  },
  ur: {
    subtitle: "آپ کی تمام مجموعی سرمایہ کاری — فعال سائیکل اور مکمل شدہ تاریخ۔",
    activeTitle: "فعال سرمایہ کاری",
    activeHint: "سرمایہ 60 دن کے لیے لاک ہے · روزانہ منافع ہر دن جمع ہوتا ہے۔",
    historyTitle: "تاریخ",
    historyHint: "مکمل شدہ سائیکل — سرمایہ 60ویں دن واپس ملتا ہے۔",
    noActive: "ابھی کوئی فعال سرمایہ کاری نہیں۔",
    noHistory: "ابھی کوئی مکمل شدہ سرمایہ کاری نہیں۔",
    started: "شروع",
    expectedTotal: "60 دن میں متوقع",
    capitalBack: "سرمایہ واپس",
    pooledPlan: "مجموعی پلان",
    statusActive: "فعال",
    statusCompleted: "مکمل",
    statusReleased: "جاری شدہ",
    statusCancelled: "منسوخ",
  },
}

const statusLabel = (status: string, s: PageStrings) => {
  switch (status) {
    case "active":
      return s.statusActive
    case "completed":
      return s.statusCompleted
    case "released":
      return s.statusReleased
    case "cancelled":
      return s.statusCancelled
    default:
      return status
  }
}

const daysLeft = (lockUntil: DateLike) => {
  const end = parseDate(lockUntil)
  if (!end) return null
  return Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86_400_000))
}

function InvestmentRow({ inv, s, daysLeftLabel }: { inv: InvestmentItem; s: PageStrings; daysLeftLabel: string }) {
  const amountNum = toNumber(inv.amount)
  const p = calculateZamzamProfit(amountNum)
  // Show the rate STORED on the investment (tier-locked at creation);
  // only fall back to current tier maths for docs that lack stored
  // values, so old investments keep their old rate on screen too.
  const storedDaily = toNumber(inv.dailyProfit)
  const storedTotal = toNumber(inv.totalProfit)
  const daily = storedDaily > 0 ? storedDaily : p.dailyProfit
  const total = storedTotal > 0 ? storedTotal : p.totalProfit
  const status = String(inv.status ?? "active").toLowerCase()
  const left = daysLeft(inv.lockUntil)
  const isActive = status === "active"
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {formatCurrency(amountNum)}
          <span className="text-xs font-normal text-muted-foreground">{s.pooledPlan}</span>
          <Badge
            className={
              isActive
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "border-border/60 bg-muted/40 text-muted-foreground"
            }
          >
            {statusLabel(status, s)}
          </Badge>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {String(inv.tierName ?? p.tier.name)} · {s.started} {formatDate(inv.createdAt)}
          {isActive && left !== null ? ` · ${left} ${daysLeftLabel}` : ""}
          {!isActive && inv.lockUntil ? ` · ${s.capitalBack} ${formatDate(inv.lockUntil)}` : ""}
        </p>
      </div>
      <div className="text-end">
        <p className="font-semibold text-emerald-600 dark:text-emerald-400">
          {formatCurrency(daily)}/day
        </p>
        <p className="text-xs text-muted-foreground">
          {formatCurrency(total)} {s.expectedTotal}
        </p>
      </div>
    </div>
  )
}

export default function InvestmentsPage() {
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()
  const { t, lang } = useZamzamLanguage()
  const s = STR[lang]
  const [investments, setInvestments] = useState<InvestmentItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push("/login")
      return
    }
    const uid = user.uid || user.id
    getUserInvestments(uid)
      .then((inv) => setInvestments(inv as InvestmentItem[]))
      .catch((error) => console.error("Failed to load investments:", error))
      .finally(() => setLoading(false))
  }, [user, authLoading, router])

  const activeInvestments = useMemo(
    () => investments.filter((i) => String(i.status ?? "active").toLowerCase() === "active"),
    [investments],
  )
  const historyInvestments = useMemo(
    () => investments.filter((i) => String(i.status ?? "active").toLowerCase() !== "active"),
    [investments],
  )

  // Stored daily/total credit first (tier-locked at creation), tier maths
  // only as a fallback for docs that lack stored values.
  const profitOf = (inv: InvestmentItem) => {
    const amountNum = toNumber(inv.amount)
    const p = calculateZamzamProfit(amountNum)
    return {
      daily: toNumber(inv.dailyProfit) > 0 ? toNumber(inv.dailyProfit) : p.dailyProfit,
      total: toNumber(inv.totalProfit) > 0 ? toNumber(inv.totalProfit) : p.totalProfit,
    }
  }

  const activeInvested = useMemo(
    () => activeInvestments.reduce((sum, i) => sum + toNumber(i.amount), 0),
    [activeInvestments],
  )
  const expectedDaily = useMemo(
    () => activeInvestments.reduce((sum, i) => sum + profitOf(i).daily, 0),
    [activeInvestments],
  )
  const expectedTotal = useMemo(
    () => activeInvestments.reduce((sum, i) => sum + profitOf(i).total, 0),
    [activeInvestments],
  )
  // Levels count active + completed investments, same as the dashboard.
  const totalInvested = useMemo(
    () =>
      investments.reduce((sum, i) => {
        const status = String(i.status ?? "active").toLowerCase()
        if (status !== "active" && status !== "completed") return sum
        return sum + toNumber(i.amount)
      }, 0),
    [investments],
  )

  // Shell-first: the PageShell + static chrome render immediately; only
  // the data areas show skeletons while auth / Firestore load. Empty
  // states stay hidden until loading finishes so they never flash for a
  // user who does have investments.
  const isLoading = authLoading || loading

  return (
    <PageShell eyebrow="Zamzam Invest" title={t.user.myInvestments} description={s.subtitle} className="max-w-6xl">
      {isLoading ? (
        <StatCardsSkeleton count={4} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border border-border/70 bg-card/80">
            <CardContent className="p-4">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                <Wallet className="h-3.5 w-3.5" /> {t.user.invested}
              </p>
              <p className="mt-2 text-2xl font-semibold">{formatCurrency(activeInvested)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {activeInvestments.length} {s.activeTitle.toLowerCase()}
              </p>
            </CardContent>
          </Card>
          <Card className="border border-border/70 bg-card/80">
            <CardContent className="p-4">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                <TrendingUp className="h-3.5 w-3.5" /> {t.user.expectedDaily}
              </p>
              <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(expectedDaily)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{s.activeHint}</p>
            </CardContent>
          </Card>
          <Card className="border border-border/70 bg-card/80">
            <CardContent className="p-4">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                <CalendarClock className="h-3.5 w-3.5" /> {s.expectedTotal}
              </p>
              <p className="mt-2 text-2xl font-semibold">{formatCurrency(expectedTotal)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{s.activeTitle}</p>
            </CardContent>
          </Card>
          <Card className="border border-border/70 bg-card/80">
            <CardContent className="p-4">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                <Briefcase className="h-3.5 w-3.5" /> {t.user.levelTotalInvested}
              </p>
              <p className="mt-2 text-2xl font-semibold">{formatCurrency(totalInvested)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {investments.length} · {t.user.myInvestments.toLowerCase()}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black hover:from-[#F0D07A] hover:to-[#D4AF37]">
          <Link href="/invest">{t.nav.invest}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">{t.nav.dashboard}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/wallet">{t.nav.wallet}</Link>
        </Button>
      </div>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>{s.activeTitle}</CardTitle>
          <CardDescription>{s.activeHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <RowsSkeleton count={3} />
          ) : activeInvestments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 p-6 text-center">
              <p className="text-sm text-muted-foreground">{t.user.noInvestments}</p>
              <Button asChild className="mt-4 bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
                <Link href="/invest">{t.nav.invest}</Link>
              </Button>
            </div>
          ) : (
            activeInvestments.map((inv) => (
              <InvestmentRow key={inv.id} inv={inv} s={s} daysLeftLabel={t.user.daysLeft} />
            ))
          )}
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>{s.historyTitle}</CardTitle>
          <CardDescription>{s.historyHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <RowsSkeleton count={2} />
          ) : historyInvestments.length === 0 ? (
            <p className="text-sm text-muted-foreground">{s.noHistory}</p>
          ) : (
            historyInvestments.map((inv) => (
              <InvestmentRow key={inv.id} inv={inv} s={s} daysLeftLabel={t.user.daysLeft} />
            ))
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}
