/**
 * Zamzam Invest — EN / AR / UR dictionaries.
 * EN is the default. AR + UR render RTL (dir="rtl" on <html>, set by the
 * language provider). Keep every user-facing string for nav, hero, invest
 * flow, risk warning and footer here so all three languages stay in sync.
 * Risk language is locked: 20% is EXPECTED / TARGET, never guaranteed.
 */

export type ZamzamLanguage = "en" | "ar" | "ur"

export const ZAMZAM_LANGUAGES: { code: ZamzamLanguage; label: string; nativeLabel: string; dir: "ltr" | "rtl" }[] = [
  { code: "en", label: "English", nativeLabel: "EN", dir: "ltr" },
  { code: "ar", label: "Arabic", nativeLabel: "عربي", dir: "rtl" },
  { code: "ur", label: "Urdu", nativeLabel: "اردو", dir: "rtl" },
]

export const isRtlLanguage = (lang: ZamzamLanguage) => lang === "ar" || lang === "ur"

export type ZamzamDict = typeof en

export const en = {
  brand: {
    name: "Zamzam Invest",
    tagline: "Invest once. Zamzam allocates. You earn daily.",
    operator: "Zamzam Brothers · Dubai",
  },
  nav: {
    home: "Home",
    invest: "Invest",
    dashboard: "Dashboard",
    wallet: "Wallet",
    deposit: "Deposit",
    referrals: "Referrals",
    guides: "Guides",
    businesses: "Businesses",
    howItWorks: "How it works",
    earnings: "Earnings",
    faq: "FAQ",
    about: "About",
    contact: "Contact",
    login: "Log in",
    register: "Create account",
    logout: "Log out",
    settings: "Settings",
    notifications: "Notifications",
    language: "Language",
  },
  hero: {
    eyebrow: "Dubai · Gulf first, open worldwide",
    title: "One investment.",
    titleGold: "Zamzam puts it to work for you.",
    subtitle:
      "You invest once in Zamzam Invest — our Dubai team spreads your money across our own property, electronics trading, trading and perfume businesses, and credits your profit daily toward a 20% target over 60 days. No picking projects, no managing anything yourself.",
    ctaInvest: "Start investing",
    ctaHow: "See how it works",
    minInvest: "Minimum 100 USDT",
    targetReturn: "20% target over 60 days",
    dailyProfit: "Daily profit credited every day",
    capitalBack: "Capital back on day 60",
    gulfFirst: "Gulf countries first — open worldwide",
    statMin: "Min invest",
    statTarget: "Target in 60 days",
    statDaily: "Daily",
    statMax: "Max invest",
  },
  calculator: {
    title: "Profit calculator",
    subtitle: "Illustrative only — the 20% figure is an expected / target return, not a guarantee.",
    amountLabel: "Investment amount (USDT)",
    dailyProfit: "Daily profit (expected)",
    totalProfit: "Total profit in 60 days (expected)",
    totalReturn: "Capital + profit on day 60",
    lockedNote: "Capital locked for 60 days · daily profit credited daily",
    min: "Min 100 USDT",
    max: "Max 1,000,000 USDT",
    day30Profit: "Profit by Day 30 (expected)",
  },
  allocation: {
    title: "Where your money works",
    subtitle:
      "Zamzam allocates pooled money across its own businesses. These are allocation areas, not separate products — you invest once in Zamzam Invest overall.",
    serviceNote: "Citizenship is a service, not a profit pool — consult / apply first.",
    consultApply: "Consult / Apply",
    programmeFrom: "Programme from $130,000 (Vanuatu, single applicant)",
  },
  how: {
    title: "How it works",
    subtitle: "Six steps, sixty days, one investment.",
    steps: [
      { title: "Create your account", text: "Sign up, verify your email and log in." },
      { title: "Deposit USDT", text: "Send USDT to the Zamzam Invest wallet shown on the Deposit page and submit your proof." },
      { title: "Invest once — 100 to 1,000,000 USDT", text: "One pooled investment. No project picker, no duration picker — fixed 60 days." },
      { title: "Zamzam allocates", text: "The company allocates across Property, Mobile & Electronics Trading, Trading and Perfumes." },
      { title: "Daily profit credited", text: "Expected daily profit is credited to your earning wallet every day." },
      { title: "Day 60 — capital back", text: "Your capital plus the full 20% target return is returned on day 60." },
    ],
    timeline: [
      { day: "Day 1", text: "Investment activated" },
      { day: "Every day", text: "Daily profit credited to your earning wallet" },
      { day: "Day 30", text: "Half the expected profit earned" },
      { day: "Day 60", text: "Capital + full 20% target return back" },
    ],
    exampleTitle: "$1,000 example — profit day by day",
    exampleNote: "Invest $1,000 · $3.33/day · $200 in 60 days · $1,200 back. Illustrative only.",
    dayCol: "Day",
    profitCol: "Profit earned",
  },
  earning: {
    title: "Clients already earning",
    subtitle: "Illustrative examples — not real client names, amounts or payout screenshots.",
    note: "Figures below show how the pooled plan works at different amounts. Real client proof will be added once Zamzam provides it.",
  },
  faq: {
    title: "Questions, answered",
    items: [
      {
        q: "What is the minimum and maximum investment?",
        a: "Minimum 100 USDT, maximum 1,000,000 USDT, in USDT only.",
      },
      {
        q: "How much profit will I earn?",
        a: "The expected / target return is 20% in total over 60 days — about 0.333% per day (amount ÷ 300 per day). It is a target, not a guarantee: returns may be lower, and capital is at risk.",
      },
      {
        q: "When do I get my capital back?",
        a: "Capital is locked for 60 days and returned on day 60, together with the profit earned. Daily profit is credited daily and can be withdrawn under the withdrawal rules.",
      },
      {
        q: "Do I choose which business my money goes to?",
        a: "No. You invest once in Zamzam Invest overall and the company allocates across Property, Mobile & Electronics Trading, Trading and Perfumes.",
      },
      {
        q: "Is Dual Nationality / Citizenship part of the 60-day plan?",
        a: "No. Citizenship is a separate service with its own programme prices (Vanuatu from $130,000 single / $170,000 family of 4). Book a consultation first.",
      },
      {
        q: "How do I deposit?",
        a: "Send USDT to the Zamzam Invest wallet shown on the Deposit page, then upload your transaction screenshot. Admin approves it and credits your wallet.",
      },
    ],
  },
  risk: {
    title: "Risk warning",
    short:
      "Investing involves risk. The 20% figure is an expected / target return over 60 days, not a guarantee. Returns may be lower, or you may lose some or all of your capital. Capital is locked for 60 days. Only invest money you can afford to lose.",
    readMore: "Read the full risk disclosure",
  },
  invest: {
    title: "Invest — Zamzam Pooled Plan",
    subtitle: "One pooled investment. Fixed 60 days. Expected target return 20% in total.",
    amountLabel: "Investment amount (USDT)",
    amountHint: "Between 100 and 1,000,000 USDT.",
    walletBalance: "Wallet balance",
    needDeposit: "Deposit USDT first to fund your wallet.",
    dailyProfit: "Expected daily profit",
    totalProfit: "Expected total profit (60 days)",
    totalReturn: "Capital + profit on day 60",
    capitalLocked: "Capital locked 60 days · returned day 60",
    confirmTitle: "Before you activate",
    confirmText:
      "I understand the 20% figure is an expected / target return, not a guarantee, and my capital is locked for 60 days and at risk.",
    activate: "Activate investment",
    activating: "Activating…",
    success: "Investment started",
    loginRequired: "Please log in to invest.",
    insufficient: "Insufficient wallet balance. Deposit USDT first.",
  },
  footer: {
    about: "Zamzam Invest is the pooled investment platform of Zamzam Brothers, Dubai. One investment, allocated across the group's Property, Mobile & Electronics Trading, Trading and Perfumes businesses.",
    platform: "Platform",
    company: "Company",
    legal: "Legal",
    rights: "All rights reserved.",
    contactTodo: "Contact details to be confirmed by Zamzam.",
  },
  common: {
    comingSoon: "Coming soon",
    todo: "To be confirmed",
    backHome: "Back to home",
    loading: "Loading…",
    save: "Save",
    cancel: "Cancel",
    submit: "Submit",
  },
}

export const ar: ZamzamDict = {
  brand: {
    name: "زمزم إنفست",
    tagline: "استثمر مرة واحدة. زمزم توزّع. وأنت تربح يوميًا.",
    operator: "إخوان زمزم · دبي",
  },
  nav: {
    home: "الرئيسية",
    invest: "استثمر",
    dashboard: "لوحة التحكم",
    wallet: "المحفظة",
    deposit: "إيداع",
    referrals: "الإحالات",
    guides: "الأدلة",
    businesses: "أعمالنا",
    howItWorks: "كيف يعمل",
    earnings: "الأرباح",
    faq: "الأسئلة الشائعة",
    about: "من نحن",
    contact: "اتصل بنا",
    login: "تسجيل الدخول",
    register: "إنشاء حساب",
    logout: "تسجيل الخروج",
    settings: "الإعدادات",
    notifications: "الإشعارات",
    language: "اللغة",
  },
  hero: {
    eyebrow: "دبي · الخليج أولًا، ومفتوح عالميًا",
    title: "استثمار واحد.",
    titleGold: "زمزم تجعله يعمل من أجلك.",
    subtitle:
      "تستثمر مرة واحدة في زمزم إنفست — فريقنا في دبي يوزّع أموالك على أعمالنا الخاصة في العقارات وتجارة الإلكترونيات والتداول والعطور، ويضيف ربحك يوميًا نحو عائد مستهدف 20٪ خلال 60 يومًا. لا اختيار مشاريع، ولا إدارة أي شيء بنفسك.",
    ctaInvest: "ابدأ الاستثمار",
    ctaHow: "شاهد كيف يعمل",
    minInvest: "الحد الأدنى 100 USDT",
    targetReturn: "عائد مستهدف 20٪ خلال 60 يومًا",
    dailyProfit: "ربح يومي يُضاف كل يوم",
    capitalBack: "رأس المال يعود في اليوم 60",
    gulfFirst: "دول الخليج أولًا — ومفتوح عالميًا",
    statMin: "الحد الأدنى",
    statTarget: "الهدف خلال 60 يومًا",
    statDaily: "يوميًا",
    statMax: "الحد الأقصى",
  },
  calculator: {
    title: "حاسبة الأرباح",
    subtitle: "توضيحية فقط — نسبة 20٪ هي عائد متوقع / مستهدف، وليست مضمونة.",
    amountLabel: "مبلغ الاستثمار (USDT)",
    dailyProfit: "الربح اليومي (المتوقع)",
    totalProfit: "إجمالي الربح خلال 60 يومًا (المتوقع)",
    totalReturn: "رأس المال + الربح في اليوم 60",
    lockedNote: "رأس المال مقفل لمدة 60 يومًا · الربح اليومي يُضاف يوميًا",
    min: "الحد الأدنى 100 USDT",
    max: "الحد الأقصى 1,000,000 USDT",
    day30Profit: "الربح حتى اليوم 30 (المتوقع)",
  },
  allocation: {
    title: "أين يعمل مالك",
    subtitle:
      "توزّع زمزم الأموال الموحدة على أعمالها الخاصة. هذه مجالات توزيع، وليست منتجات منفصلة — أنت تستثمر مرة واحدة في زمزم إنفست ككل.",
    serviceNote: "الجنسية خدمة وليست صندوق أرباح — استشر / قدّم أولًا.",
    consultApply: "استشارة / تقديم",
    programmeFrom: "البرنامج يبدأ من 130,000 دولار (فانواتو، فرد واحد)",
  },
  how: {
    title: "كيف يعمل",
    subtitle: "ست خطوات، ستون يومًا، استثمار واحد.",
    steps: [
      { title: "أنشئ حسابك", text: "سجّل، وفعّل بريدك الإلكتروني، وسجّل الدخول." },
      { title: "أودع USDT", text: "أرسل USDT إلى محفظة زمزم إنفست الموضحة في صفحة الإيداع وأرسل إثبات الدفع." },
      { title: "استثمر مرة واحدة — 100 إلى 1,000,000 USDT", text: "استثمار موحّد واحد. بلا اختيار مشروع وبلا اختيار مدة — 60 يومًا ثابتة." },
      { title: "زمزم توزّع", text: "توزّع الشركة على العقارات وتجارة الهواتف والإلكترونيات والتداول والعطور." },
      { title: "ربح يومي يُضاف", text: "يُضاف الربح اليومي المتوقع إلى محفظة أرباحك كل يوم." },
      { title: "اليوم 60 — عودة رأس المال", text: "يعود رأس مالك مع كامل العائد المستهدف 20٪ في اليوم 60." },
    ],
    timeline: [
      { day: "اليوم 1", text: "تفعيل الاستثمار" },
      { day: "كل يوم", text: "ربح يومي يُضاف إلى محفظة أرباحك" },
      { day: "اليوم 30", text: "نصف الربح المتوقع مكتسب" },
      { day: "اليوم 60", text: "رأس المال + كامل العائد المستهدف 20٪" },
    ],
    exampleTitle: "مثال 1,000 دولار — الربح يومًا بعد يوم",
    exampleNote: "استثمر 1,000 دولار · 3.33 دولار/يوم · 200 دولار خلال 60 يومًا · 1,200 دولار عودة. توضيحي فقط.",
    dayCol: "اليوم",
    profitCol: "الربح المكتسب",
  },
  earning: {
    title: "عملاء يكسبون بالفعل",
    subtitle: "أمثلة توضيحية — وليست أسماء عملاء حقيقيين أو مبالغ أو لقطات دفع حقيقية.",
    note: "الأرقام أدناه توضح كيفية عمل الخطة الموحدة بمبالغ مختلفة. ستُضاف أدلة العملاء الحقيقية فور توفيرها من زمزم.",
  },
  faq: {
    title: "أسئلة وأجوبة",
    items: [
      {
        q: "ما الحد الأدنى والأقصى للاستثمار؟",
        a: "الحد الأدنى 100 USDT والحد الأقصى 1,000,000 USDT، بـ USDT فقط.",
      },
      {
        q: "كم سأربح؟",
        a: "العائد المتوقع / المستهدف هو 20٪ إجمالًا خلال 60 يومًا — حوالي 0.333٪ يوميًا (المبلغ ÷ 300 يوميًا). وهو هدف وليس ضمانًا: قد تكون العوائد أقل، ورأس المال معرّض للخطر.",
      },
      {
        q: "متى أستعيد رأس مالي؟",
        a: "رأس المال مقفل لمدة 60 يومًا ويُعاد في اليوم 60 مع الربح المكتسب. الربح اليومي يُضاف يوميًا ويمكن سحبه وفق قواعد السحب.",
      },
      {
        q: "هل أختار العمل الذي يذهب إليه مالي؟",
        a: "لا. أنت تستثمر مرة واحدة في زمزم إنفست ككل، والشركة توزّع على العقارات وتجارة الهواتف والإلكترونيات والتداول والعطور.",
      },
      {
        q: "هل الجنسية المزدوجة جزء من خطة الـ 60 يومًا؟",
        a: "لا. الجنسية خدمة منفصلة بأسعار برامجها الخاصة (فانواتو من 130,000 دولار للفرد / 170,000 دولار لعائلة من 4). احجز استشارة أولًا.",
      },
      {
        q: "كيف أودع؟",
        a: "أرسل USDT إلى محفظة زمزم إنفست الموضحة في صفحة الإيداع، ثم ارفع لقطة المعاملة. يوافق عليها المسؤول وتُضاف إلى محفظتك.",
      },
    ],
  },
  risk: {
    title: "تحذير من المخاطر",
    short:
      "الاستثمار ينطوي على مخاطر. نسبة 20٪ هي عائد متوقع / مستهدف خلال 60 يومًا، وليست مضمونة. قد تكون العوائد أقل، أو قد تخسر جزءًا من رأس مالك أو كله. رأس المال مقفل لمدة 60 يومًا. استثمر فقط المال الذي يمكنك تحمل خسارته.",
    readMore: "اقرأ إفصاح المخاطر الكامل",
  },
  invest: {
    title: "استثمر — خطة زمزم الموحدة",
    subtitle: "استثمار موحّد واحد. 60 يومًا ثابتة. عائد مستهدف متوقع 20٪ إجمالًا.",
    amountLabel: "مبلغ الاستثمار (USDT)",
    amountHint: "بين 100 و 1,000,000 USDT.",
    walletBalance: "رصيد المحفظة",
    needDeposit: "أودع USDT أولًا لتمويل محفظتك.",
    dailyProfit: "الربح اليومي المتوقع",
    totalProfit: "إجمالي الربح المتوقع (60 يومًا)",
    totalReturn: "رأس المال + الربح في اليوم 60",
    capitalLocked: "رأس المال مقفل 60 يومًا · يُعاد في اليوم 60",
    confirmTitle: "قبل التفعيل",
    confirmText:
      "أدرك أن نسبة 20٪ هي عائد متوقع / مستهدف وليست مضمونة، وأن رأس مالي مقفل لمدة 60 يومًا ومعرّض للخطر.",
    activate: "تفعيل الاستثمار",
    activating: "جارٍ التفعيل…",
    success: "تم بدء الاستثمار",
    loginRequired: "يرجى تسجيل الدخول للاستثمار.",
    insufficient: "رصيد المحفظة غير كافٍ. أودع USDT أولًا.",
  },
  footer: {
    about: "زمزم إنفست هي منصة الاستثمار الموحد لإخوان زمزم في دبي. استثمار واحد يُوزَّع على أعمال المجموعة: العقارات، وتجارة الهواتف والإلكترونيات، والتداول، والعطور.",
    platform: "المنصة",
    company: "الشركة",
    legal: "قانوني",
    rights: "جميع الحقوق محفوظة.",
    contactTodo: "بيانات الاتصال بانتظار التأكيد من زمزم.",
  },
  common: {
    comingSoon: "قريبًا",
    todo: "بانتظار التأكيد",
    backHome: "عودة إلى الرئيسية",
    loading: "جارٍ التحميل…",
    save: "حفظ",
    cancel: "إلغاء",
    submit: "إرسال",
  },
}

export const ur: ZamzamDict = {
  brand: {
    name: "زمزم انویسٹ",
    tagline: "ایک بار سرمایہ لگائیں۔ زمزم تقسیم کرے۔ آپ روزانہ کمائیں۔",
    operator: "زمزم برادرز · دبئی",
  },
  nav: {
    home: "ہوم",
    invest: "سرمایہ کاری",
    dashboard: "ڈیش بورڈ",
    wallet: "والیٹ",
    deposit: "ڈپازٹ",
    referrals: "ریفرلز",
    guides: "گائیڈز",
    businesses: "کاروبار",
    howItWorks: "طریقہ کار",
    earnings: "آمدنی",
    faq: "سوالات",
    about: "ہمارے بارے میں",
    contact: "رابطہ",
    login: "لاگ ان",
    register: "اکاؤنٹ بنائیں",
    logout: "لاگ آؤٹ",
    settings: "سیٹنگز",
    notifications: "اطلاعات",
    language: "زبان",
  },
  hero: {
    eyebrow: "دبئی · خلیج پہلے، دنیا بھر کے لیے کھلا",
    title: "ایک سرمایہ کاری۔",
    titleGold: "زمزم اسے آپ کے لیے کام پر لگاتا ہے۔",
    subtitle:
      "آپ زمزم انویسٹ میں ایک بار سرمایہ لگاتے ہیں — ہماری دبئی ٹیم آپ کا پیسہ اپنے پراپرٹی، الیکٹرانکس ٹریڈنگ، ٹریڈنگ اور پرفیوم کاروباروں میں لگاتی ہے، اور 60 دن میں 20٪ ہدف منافع کی طرف روزانہ منافع کریڈٹ کرتی ہے۔ نہ منصوبے چننے، نہ خود کچھ سنبھالنے۔",
    ctaInvest: "سرمایہ کاری شروع کریں",
    ctaHow: "دیکھیں یہ کیسے کام کرتا ہے",
    minInvest: "کم از کم 100 USDT",
    targetReturn: "60 دن میں 20٪ ہدف منافع",
    dailyProfit: "روزانہ منافع ہر روز کریڈٹ",
    capitalBack: "سرمایہ دن 60 پر واپس",
    gulfFirst: "خلیجی ممالک پہلے — دنیا بھر کے لیے کھلا",
    statMin: "کم از کم",
    statTarget: "60 دن میں ہدف",
    statDaily: "روزانہ",
    statMax: "زیادہ سے زیادہ",
  },
  calculator: {
    title: "منافع کیلکولیٹر",
    subtitle: "صرف مثالی — 20٪ ایک متوقع / ہدف منافع ہے، گارنٹی نہیں۔",
    amountLabel: "سرمایہ کاری کی رقم (USDT)",
    dailyProfit: "روزانہ منافع (متوقع)",
    totalProfit: "60 دن میں کل منافع (متوقع)",
    totalReturn: "دن 60 پر سرمایہ + منافع",
    lockedNote: "سرمایہ 60 دن کے لیے لاک · روزانہ منافع ہر روز کریڈٹ",
    min: "کم از کم 100 USDT",
    max: "زیادہ سے زیادہ 1,000,000 USDT",
    day30Profit: "دن 30 تک منافع (متوقع)",
  },
  allocation: {
    title: "آپ کا پیسہ کہاں کام کرتا ہے",
    subtitle:
      "زمزم مجموعی پیسہ اپنے کاروباروں میں لگاتی ہے۔ یہ تقسیم کے شعبے ہیں، الگ مصنوعات نہیں — آپ زمزم انویسٹ میں مجموعی طور پر ایک بار سرمایہ لگاتے ہیں۔",
    serviceNote: "شہریت ایک سروس ہے، منافع پول نہیں — پہلے مشورہ / درخواست کریں۔",
    consultApply: "مشورہ / درخواست",
    programmeFrom: "پروگرام $130,000 سے (وانواتو، واحد درخواست گزار)",
  },
  how: {
    title: "طریقہ کار",
    subtitle: "چھ مراحل، ساٹھ دن، ایک سرمایہ کاری۔",
    steps: [
      { title: "اکاؤنٹ بنائیں", text: "سائن اپ کریں، ای میل کی تصدیق کریں اور لاگ ان کریں۔" },
      { title: "USDT ڈپازٹ کریں", text: "زمزم انویسٹ والیٹ میں USDT بھیجیں اور ثبوت جمع کرائیں۔" },
      { title: "ایک بار سرمایہ لگائیں — 100 سے 1,000,000 USDT", text: "ایک مجموعی سرمایہ کاری۔ کوئی پروجیکٹ چناؤ نہیں، کوئی مدت چناؤ نہیں — مقررہ 60 دن۔" },
      { title: "زمزم تقسیم کرتی ہے", text: "کمپنی پراپرٹی، موبائل اور الیکٹرانکس ٹریڈنگ، ٹریڈنگ اور پرفیومز میں تقسیم کرتی ہے۔" },
      { title: "روزانہ منافع کریڈٹ", text: "متوقع روزانہ منافع ہر روز آپ کے ارننگ والیٹ میں کریڈٹ ہوتا ہے۔" },
      { title: "دن 60 — سرمایہ واپس", text: "دن 60 پر آپ کا سرمایہ مکمل 20٪ ہدف منافع کے ساتھ واپس ملتا ہے۔" },
    ],
    timeline: [
      { day: "دن 1", text: "سرمایہ کاری فعال" },
      { day: "ہر روز", text: "روزانہ منافع آپ کی ارننگ والیٹ میں کریڈٹ" },
      { day: "دن 30", text: "متوقع منافع کا آدھا حاصل" },
      { day: "دن 60", text: "سرمایہ + مکمل 20٪ ہدف منافع واپس" },
    ],
    exampleTitle: "$1,000 مثال — دن بہ دن منافع",
    exampleNote: "$1,000 لگائیں · $3.33/روز · 60 دن میں $200 · $1,200 واپس۔ صرف مثالی۔",
    dayCol: "دن",
    profitCol: "حاصل شدہ منافع",
  },
  earning: {
    title: "کلائنٹس پہلے سے کما رہے ہیں",
    subtitle: "مثالی مثالیں — یہ اصلی کلائنٹ کے نام، رقوم یا ادائیگی کے اسکرین شاٹس نہیں ہیں۔",
    note: "نیچے دی گئی رقوم بتاتی ہیں کہ مجموعی پلان مختلف رقوم پر کیسے کام کرتا ہے۔ اصلی کلائنٹ ثبوت زمزم کی فراہمی پر شامل کیا جائے گا۔",
  },
  faq: {
    title: "سوالات کے جوابات",
    items: [
      {
        q: "کم از کم اور زیادہ سے زیادہ سرمایہ کاری کیا ہے؟",
        a: "کم از کم 100 USDT، زیادہ سے زیادہ 1,000,000 USDT، صرف USDT میں۔",
      },
      {
        q: "مجھے کتنا منافع ملے گا؟",
        a: "متوقع / ہدف منافع 60 دن میں مجموعی طور پر 20٪ ہے — تقریباً 0.333٪ روزانہ (رقم ÷ 300 روزانہ)۔ یہ ہدف ہے، گارنٹی نہیں: منافع کم بھی ہو سکتا ہے، اور سرمایہ خطرے میں ہے۔",
      },
      {
        q: "میرا سرمایہ کب واپس ملے گا؟",
        a: "سرمایہ 60 دن کے لیے لاک رہتا ہے اور دن 60 پر منافع سمیت واپس ملتا ہے۔ روزانہ منافع ہر روز کریڈٹ ہوتا ہے اور واپسی کے قواعد کے تحت نکالا جا سکتا ہے۔",
      },
      {
        q: "کیا میں چنتا ہوں کہ میرا پیسہ کس کاروبار میں جائے؟",
        a: "نہیں۔ آپ زمزم انویسٹ میں مجموعی طور پر ایک بار سرمایہ لگاتے ہیں اور کمپنی پراپرٹی، موبائل اور الیکٹرانکس ٹریڈنگ، ٹریڈنگ اور پرفیومز میں تقسیم کرتی ہے۔",
      },
      {
        q: "کیا دوہری شہریت 60 دن کے پلان کا حصہ ہے؟",
        a: "نہیں۔ شہریت ایک الگ سروس ہے جس کی اپنی پروگرام قیمتیں ہیں (وانواتو $130,000 واحد / $170,000 چار افراد کا خاندان)۔ پہلے مشورہ بک کریں۔",
      },
      {
        q: "میں ڈپازٹ کیسے کروں؟",
        a: "ڈپازٹ صفحے پر دکھائے گئے زمزم انویسٹ والیٹ میں USDT بھیجیں، پھر اپنی ٹرانزیکشن کا اسکرین شاٹ اپ لوڈ کریں۔ ایڈمن منظوری دے کر آپ کے والیٹ میں کریڈٹ کر دے گا۔",
      },
    ],
  },
  risk: {
    title: "خطر کی وارننگ",
    short:
      "سرمایہ کاری میں خطرہ ہوتا ہے۔ 20٪ ایک متوقع / ہدف منافع ہے 60 دن میں، یہ گارنٹی نہیں ہے۔ منافع کم بھی ہو سکتا ہے، یا آپ اپنا کچھ یا سارا سرمایہ کھو سکتے ہیں۔ سرمایہ 60 دن کے لیے لاک رہے گا۔ صرف وہ رقم لگائیں جس کا نقصان آپ برداشت کر سکیں۔",
    readMore: "مکمل خطرے کا انکشاف پڑھیں",
  },
  invest: {
    title: "سرمایہ کاری — زمزم مجموعی پلان",
    subtitle: "ایک مجموعی سرمایہ کاری۔ مقررہ 60 دن۔ متوقع ہدف منافع مجموعی طور پر 20٪۔",
    amountLabel: "سرمایہ کاری کی رقم (USDT)",
    amountHint: "100 سے 1,000,000 USDT کے درمیان۔",
    walletBalance: "والیٹ بیلنس",
    needDeposit: "پہلے اپنے والیٹ میں USDT ڈپازٹ کریں۔",
    dailyProfit: "متوقع روزانہ منافع",
    totalProfit: "متوقع کل منافع (60 دن)",
    totalReturn: "دن 60 پر سرمایہ + منافع",
    capitalLocked: "سرمایہ 60 دن لاک · دن 60 پر واپس",
    confirmTitle: "فعال کرنے سے پہلے",
    confirmText:
      "میں سمجھتا ہوں کہ 20٪ ایک متوقع / ہدف منافع ہے، گارنٹی نہیں، اور میرا سرمایہ 60 دن کے لیے لاک ہے اور خطرے میں ہے۔",
    activate: "سرمایہ کاری فعال کریں",
    activating: "فعال ہو رہی ہے…",
    success: "سرمایہ کاری شروع ہو گئی",
    loginRequired: "سرمایہ کاری کے لیے براہ کرم لاگ ان کریں۔",
    insufficient: "والیٹ بیلنس ناکافی ہے۔ پہلے USDT ڈپازٹ کریں۔",
  },
  footer: {
    about: "زمزم انویسٹ زمزم برادرز، دبئی کا مجموعی سرمایہ کاری پلیٹ فارم ہے۔ ایک سرمایہ کاری، گروپ کے پراپرٹی، موبائل اور الیکٹرانکس ٹریڈنگ، ٹریڈنگ اور پرفیومز کاروباروں میں تقسیم۔",
    platform: "پلیٹ فارم",
    company: "کمپنی",
    legal: "قانونی",
    rights: "جملہ حقوق محفوظ ہیں۔",
    contactTodo: "رابطے کی تفصیلات زمزم کی تصدیق کے منتظر ہیں۔",
  },
  common: {
    comingSoon: "جلد آ رہا ہے",
    todo: "تصدیق کے منتظر",
    backHome: "ہوم پر واپس",
    loading: "لوڈ ہو رہا ہے…",
    save: "محفوظ کریں",
    cancel: "منسوخ کریں",
    submit: "جمع کرائیں",
  },
}

export const ZAMZAM_DICTIONARIES: Record<ZamzamLanguage, ZamzamDict> = { en, ar, ur }

export const getZamzamDictionary = (lang: ZamzamLanguage): ZamzamDict =>
  ZAMZAM_DICTIONARIES[lang] ?? ZAMZAM_DICTIONARIES.en
