"use client"

import Link from "next/link"
import { ArrowRight, BookOpen, Building2, Gem, LineChart, ShieldAlert, ShieldCheck, Smartphone } from "lucide-react"

import { PageShell } from "@/components/ui/page-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useZamzamLanguage } from "@/components/zamzam-language-provider"
import type { ZamzamLanguage } from "@/lib/zamzam-i18n"
import {
  ZAMZAM_INVESTMENT_PRODUCTS,
  ZAMZAM_TIERS,
  type ZamzamInvestmentProduct,
} from "@/lib/zamzam-investment-data"
import { ZAMZAM_RISK_WARNING } from "@/lib/zamzam-config"

const GUIDE_ICONS: Record<string, typeof Building2> = {
  property: Building2,
  "mobile-electronics": Smartphone,
  trading: LineChart,
  perfumes: Gem,
  citizenship: ShieldCheck,
}

interface PageStrings {
  subtitle: string
  pooledTitle: string
  pooledDesc: string
  steps: { title: string; text: string }[]
  businessesTitle: string
  businessesDesc: string
  readFullGuide: string
  citizenshipNote: string
  consultApply: string
  tiersTitle: string
  tiersDesc: string
  perMonth: string
  total60: string
}

/**
 * Page chrome in EN / AR / UR. Guide names come from lib data
 * (name / nameAr / nameUr); the guide body copy itself is the same
 * English source /market-guides renders — there is no AR/UR guide body
 * in the repo — so each card links to the full guide there.
 */
const STR: Record<ZamzamLanguage, PageStrings> = {
  en: {
    subtitle: "Start here — how the pooled plan works, what each business does, and the rates by tier.",
    pooledTitle: "The pooled investing guide",
    pooledDesc: "One investment, sixty days, daily profit — the whole model in five steps.",
    steps: [
      { title: "1. Invest once — 100 to 1,000,000 USDT", text: "One pooled investment, fixed at 60 days, in USDT only." },
      { title: "2. Zamzam allocates across its businesses", text: "Property, Mobile & Electronics Trading, Trading and Perfumes. Your return does not depend on one single business." },
      { title: "3. Daily profit is credited daily", text: "Starter 30% per month (60% in 60 days), Growth 40% (80%), Premium 50% (100%), Elite 60% (120%) — credited to your earning wallet every day." },
      { title: "4. Capital returns on day 60", text: "Capital is locked for 60 days. On day 60 you get your capital back, plus the profit earned." },
      { title: "5. What it is not", text: "It is not a guaranteed return, not a bank deposit, and not a way to pick one business." },
    ],
    businessesTitle: "The businesses, explained",
    businessesDesc: "Where the company allocates pooled money. These are explainers, not separate investable products.",
    readFullGuide: "Read the full guide",
    citizenshipNote: "A service, not a profit pool.",
    consultApply: "Consult / Apply",
    tiersTitle: "Rates by tier",
    tiersDesc: "Expected / target return — never a guarantee. Bigger capital earns a bigger rate.",
    perMonth: "per month",
    total60: "total in 60 days",
  },
  ar: {
    subtitle: "ابدأ من هنا — كيف تعمل الخطة الموحدة، وماذا تفعل كل شركة، والأسعار حسب الفئة.",
    pooledTitle: "دليل الاستثمار الموحد",
    pooledDesc: "استثمار واحد، ستون يومًا، ربح يومي — النموذج كاملًا في خمس خطوات.",
    steps: [
      { title: "1. استثمر مرة واحدة — من 100 إلى 1,000,000 USDT", text: "استثمار موحد واحد، لمدة 60 يومًا ثابتة، بالدولار الرقمي USDT فقط." },
      { title: "2. توزّع زمزم الأموال على أعمالها", text: "العقارات، وتجارة الهواتف والإلكترونيات، والتداول، والعطور. عائدك لا يعتمد على عمل واحد فقط." },
      { title: "3. يُضاف الربح اليومي كل يوم", text: "المبتدئ 30٪ شهريًا (60٪ في 60 يومًا)، النمو 40٪ (80٪)، المميز 50٪ (100٪)، النخبة 60٪ (120٪) — تُضاف إلى محفظة أرباحك كل يوم." },
      { title: "4. يعود رأس المال في اليوم 60", text: "رأس المال مقفل لمدة 60 يومًا. في اليوم 60 تستعيد رأس مالك، بالإضافة إلى الربح المكتسب." },
      { title: "5. ما الذي ليس عليه", text: "إنه ليس عائدًا مضمونًا، ولا وديعة مصرفية، ولا طريقة لاختيار عمل واحد." },
    ],
    businessesTitle: "الشركات، باختصار",
    businessesDesc: "أين توزّع الشركة الأموال الموحدة. هذه شروحات، وليست منتجات استثمارية منفصلة.",
    readFullGuide: "اقرأ الدليل الكامل",
    citizenshipNote: "خدمة، وليست خطة ربح.",
    consultApply: "استشارة / تقديم",
    tiersTitle: "الأسعار حسب الفئة",
    tiersDesc: "عائد متوقع / مستهدف — وليس مضمونًا أبدًا. رأس المال الأكبر يكسب نسبة أكبر.",
    perMonth: "شهريًا",
    total60: "الإجمالي في 60 يومًا",
  },
  ur: {
    subtitle: "یہاں سے شروع کریں — مجموعی پلان کیسے کام کرتا ہے، ہر کاروبار کیا کرتا ہے، اور ٹائر کے حساب سے ریٹ۔",
    pooledTitle: "مجموعی سرمایہ کاری گائیڈ",
    pooledDesc: "ایک سرمایہ کاری، ساٹھ دن، روزانہ منافع — پورا ماڈل پانچ مراحل میں۔",
    steps: [
      { title: "1. ایک بار سرمایہ لگائیں — 100 سے 1,000,000 USDT", text: "ایک مجموعی سرمایہ کاری، 60 دن مقررہ، صرف USDT میں۔" },
      { title: "2. زمزم رقم اپنے کاروباروں میں تقسیم کرتی ہے", text: "پراپرٹی، موبائل اور الیکٹرانکس ٹریڈنگ، ٹریڈنگ اور پرفیومز۔ آپ کا منافع کسی ایک کاروبار پر منحصر نہیں۔" },
      { title: "3. روزانہ منافع ہر دن جمع ہوتا ہے", text: "اسٹارٹر 30٪ ماہانہ (60 دن میں 60٪)، گروتھ 40٪ (80٪)، پریمیم 50٪ (100٪)، ایلیٹ 60٪ (120٪) — ہر دن آپ کے ارننگ والیٹ میں جمع ہوتا ہے۔" },
      { title: "4. سرمایہ 60ویں دن واپس ملتا ہے", text: "سرمایہ 60 دن کے لیے لاک رہتا ہے۔ 60ویں دن آپ کو سرمایہ واپس ملتا ہے، ساتھ کمائی شدہ منافع بھی۔" },
      { title: "5. یہ کیا نہیں ہے", text: "یہ گارنٹی شدہ منافع نہیں، نہ بینک ڈپازٹ ہے، اور نہ کسی ایک کاروبار کو چننے کا طریقہ ہے۔" },
    ],
    businessesTitle: "کاروبار کی وضاحت",
    businessesDesc: "کمپنی مجموعی رقم کہاں لگاتی ہے۔ یہ وضاحتیں ہیں، الگ سرمایہ کاری مصنوعات نہیں۔",
    readFullGuide: "مکمل گائیڈ پڑھیں",
    citizenshipNote: "یہ ایک سروس ہے، منافع پلان نہیں۔",
    consultApply: "مشورہ / درخواست",
    tiersTitle: "ٹائر کے حساب سے ریٹ",
    tiersDesc: "متوقع / ہدف منافع — یہ گارنٹی نہیں ہے۔ زیادہ سرمایہ زیادہ ریٹ کماتا ہے۔",
    perMonth: "ماہانہ",
    total60: "60 دن میں کل",
  },
}

const productName = (product: ZamzamInvestmentProduct, lang: ZamzamLanguage) =>
  lang === "ar" ? (product.nameAr ?? product.name) : lang === "ur" ? (product.nameUr ?? product.name) : product.name

export default function GuidesPage() {
  const { t, lang } = useZamzamLanguage()
  const s = STR[lang]
  const poolGuides = ZAMZAM_INVESTMENT_PRODUCTS.filter((p) => p.investmentModel === "pool")
  const citizenship = ZAMZAM_INVESTMENT_PRODUCTS.find((p) => p.id === "citizenship")

  return (
    <PageShell eyebrow="Zamzam Invest" title={t.user.guidesTitle} description={s.subtitle} className="max-w-6xl">
      {/* Pooled investing guide — the five steps, in brief */}
      <Card className="overflow-hidden border border-emerald-500/25 bg-card/85">
        <CardHeader className="border-b border-border/60 bg-emerald-500/5">
          <CardTitle className="flex items-center gap-2 text-xl">
            <BookOpen className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            {s.pooledTitle}
          </CardTitle>
          <CardDescription>{s.pooledDesc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 p-5 sm:p-6">
          {s.steps.map((step) => (
            <div key={step.title} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {step.title.charAt(0)}
              </span>
              <div>
                <p className="font-semibold">{step.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            </div>
          ))}
          <div className="flex justify-center">
            <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
              <Link href="/market-guides">
                {s.readFullGuide} <ArrowRight className="ms-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Rates by tier — from the single source of truth (ZAMZAM_TIERS) */}
      <Card className="border border-border/70 bg-card/85">
        <CardHeader>
          <CardTitle>{s.tiersTitle}</CardTitle>
          <CardDescription>{s.tiersDesc}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ZAMZAM_TIERS.map((tier) => (
              <div key={tier.id} className="rounded-2xl border border-border/70 bg-muted/30 p-4 text-center">
                <p className="text-sm font-bold">{tier.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  ${tier.minAmount.toLocaleString()} – ${tier.maxAmount.toLocaleString()}
                </p>
                <p className="mt-2 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {Math.round((tier.totalProfitRate / 2) * 100)}% <span className="text-xs font-normal">{s.perMonth}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {Math.round(tier.totalProfitRate * 100)}% {s.total60}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-center">
            <Button asChild className="bg-gradient-to-r from-[#E8C15A] to-[#C9A227] font-semibold text-black">
              <Link href="/invest">{t.nav.invest}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Business explainers — list cards from the same lib data /market-guides uses */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{s.businessesTitle}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{s.businessesDesc}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {poolGuides.map((product) => {
            const Icon = GUIDE_ICONS[product.id] ?? BookOpen
            return (
              <Card key={product.id} className="border border-border/70 bg-card/85">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow"
                      style={{ background: product.iconGradient ?? "linear-gradient(135deg, #047857, #059669, #14b8a6)" }}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    {productName(product, lang)}
                  </CardTitle>
                  <CardDescription className="leading-relaxed">{product.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1.5">
                    {product.highlights.slice(0, 3).map((h) => (
                      <li key={h} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                        {h}
                      </li>
                    ))}
                  </ul>
                  <Button asChild variant="outline" size="sm" className="mt-4">
                    <Link href="/market-guides">
                      {s.readFullGuide} <ArrowRight className="ms-2 h-4 w-4" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Citizenship explainer — a service, not a profit pool */}
      {citizenship ? (
        <Card className="border border-teal-500/25 bg-teal-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <ShieldCheck className="h-5 w-5 shrink-0 text-teal-500" />
              {productName(citizenship, lang)}
            </CardTitle>
            <CardDescription>
              {citizenship.description} {s.citizenshipNote}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {citizenship.programmePriceNote ? (
              <p className="text-sm font-medium text-teal-700 dark:text-teal-300">{citizenship.programmePriceNote}</p>
            ) : null}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild variant="outline" className="border-teal-500/40">
                <Link href="/contact">{s.consultApply}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/market-guides">{s.readFullGuide}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Risk warning — trilingual from lib (en / ar / ur) */}
      <Card className="border border-emerald-500/25 bg-emerald-500/5">
        <CardContent className="flex items-start gap-3 p-5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
          <div className="text-sm leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">{t.risk.title}</p>
            <p className="mt-1">{ZAMZAM_RISK_WARNING[lang]}</p>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-center">
        <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <BookOpen className="me-1 h-3.5 w-3.5" /> {t.user.guidesTitle}
        </Badge>
      </div>
    </PageShell>
  )
}
