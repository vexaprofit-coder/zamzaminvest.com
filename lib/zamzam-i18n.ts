/**
 * Zamzam Invest — EN / AR / UR dictionaries.
 * EN is the default. AR + UR render RTL (dir="rtl" on <html>, set by the
 * language provider). Keep every user-facing string for nav, hero, invest
 * flow, risk warning and footer here so all three languages stay in sync.
 * Risk language is locked: tier returns (15–30%) are EXPECTED / TARGET, never guaranteed.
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
      "You invest once in Zamzam Invest — our Dubai team spreads your money across our own property, electronics trading, trading and perfume businesses, and credits your profit daily toward a 15–30% target over 60 days, depending on your tier. No picking projects, no managing anything yourself.",
    ctaInvest: "Start investing",
    ctaHow: "See how it works",
    minInvest: "Minimum 100 USDT",
    targetReturn: "Up to 30% target over 60 days",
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
    subtitle:
      "Move the slider and see the pooled plan's numbers — daily credit, profit by day 30, total profit and total back — before you invest a single dollar.",
    amountLabel: "Investment amount (USDT)",
    dailyProfit: "Daily profit",
    totalProfit: "Total profit · 60 days",
    totalReturn: "You receive in total",
    lockedNote:
      "Target return of 15–30% over 60 days depending on your tier = 0.25%–0.50% per day (figures rounded). There is no project to pick — your money joins one pool and works across all four Zamzam businesses. Capital stays locked for the full 60 days; daily profit can be withdrawn as it lands.",
    min: "Min 100 USDT",
    max: "Max 1,000,000 USDT",
    day30Profit: "Profit by day 30",
    allocLabel: "Working across",
    allocValue: "Property · Electronics · Trading · Perfumes",
    riskShort: "Targets, not guarantees — read the risk warning before investing.",
  },  tiers: {
    title: "Investment tiers",
    subtitle: "Bigger capital, bigger target return — same 60 days, same daily credits. Your tier is set by the amount you invest.",
    popular: "Most popular",
    rangeLabel: "Investment range",
    totalLabel: "Total return",
    dailyLabel: "Daily rate",
    dailyProfitLabel: "Daily profit",
    totalProfitLabel: "Total profit",
    totalBackLabel: "Total back in 60 days",
    exampleLabel: "Example",
    names: { starter: "Starter", growth: "Growth", premium: "Premium", elite: "Elite" },
  },

  allocation: {
    title: "Where your money works",
    subtitle:
      "Zamzam allocates pooled money across its own businesses. These are allocation areas, not separate products — you invest once in Zamzam Invest overall.",
    serviceNote: "Citizenship is a service, not a profit pool — consult / apply first.",
    consultApply: "Consult / Apply",
    bookConsultation: "Book a consultation",
    programmeFrom: "Programme from $130,000 (Vanuatu, single applicant)",
  },
  how: {
    title: "How it works — the full guide",
    subtitle: "From your first deposit to day 60, step by step. You invest once; Zamzam does the work.",
    steps: [
      { title: "Create your account", text: "Sign up with your details and complete a quick identity check, so we know who we are dealing with." },
      { title: "Deposit USDT", text: "Send any amount from 100 to 1,000,000 USDT. One deposit is enough — you never split it between projects yourself." },
      { title: "We put it to work", text: "Zamzam's Dubai team allocates the pool across property, electronics trading, general trading and perfumes, following live opportunities." },
      { title: "Earn every day", text: "Profit is credited daily at your tier's daily rate toward your tier's target over 60 days, and you watch it build in your account." },
      { title: "Withdraw profit anytime", text: "Daily profit is yours as it lands — withdraw it whenever you like, or leave it to accumulate until the cycle ends." },
      { title: "Day 60: capital unlocks", text: "The lock ends and your full capital is released. Withdraw it, or roll it straight into a new 60-day cycle." },
    ],
    timeline: [
      { day: "Day 1", title: "Deposit & allocation", text: "Your money enters the pool and goes to work across Zamzam's businesses." },
      { day: "Every day", title: "Daily credit", text: "0.3333% is credited to your profit balance, day after day." },
      { day: "Day 30", title: "Halfway", text: "Half the target reached — half the planned profit already credited." },
      { day: "Day 60", title: "Cycle complete", text: "Your tier's target profit credited in total, and your capital is fully unlocked." },
    ],
    journeyTitle: "Your 60-day journey",
    exampleTitle: "What 1,000 USDT looks like over 60 days",
    exampleNote: "On day 60 your 1,000 USDT capital is also released — 1,200 USDT in total, on target performance.",
    dayCol: "Day",
    profitCol: "Profit credited so far",
  },
  earning: {
    title: "Clients are already earning",
    subtitle: "This is how daily credits build into real earnings over a single cycle — examples from investors across the Gulf and beyond:",
    note: "Illustrative examples calculated from each tier's target (15–30%) over 60 days, to show how daily credits build up. They are not a record of any individual client's account, and targets are not guaranteed — actual results vary.",
    investedLabel: "Invested",
    dailyLabel: "Daily credit",
    earnedLabel: "Earned so far",
    investors: [
      { location: "Investor — Dubai, UAE", invested: 10000, earned: 1750, day: 42, progress: "Day 42 of 60" },
      { location: "Investor — Riyadh, Saudi Arabia", invested: 2500, earned: 208, day: 25, progress: "Day 25 of 60" },
      { location: "Investor — Doha, Qatar", invested: 25000, earned: 6250, day: 60, progress: "Cycle complete · reinvested" },
      { location: "Investor — Karachi, Pakistan", invested: 500, earned: 22.5, day: 18, progress: "Day 18 of 60" },
    ],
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
        a: "The expected / target return depends on your tier: Starter 15%, Growth 20%, Premium 25%, Elite 30% in total over 60 days — about 0.25% to 0.50% per day. It is a target, not a guarantee: returns may be lower, and capital is at risk.",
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
      "Investing involves risk. The 15–30% tier figures are expected / target returns over 60 days, not guarantees. Returns may be lower, or you may lose some or all of your capital. Capital is locked for 60 days. Only invest money you can afford to lose.",
    readMore: "Read the full risk disclosure",
  },
  invest: {
    title: "Invest — Zamzam Pooled Plan",
    subtitle: "One pooled investment. Fixed 60 days. Expected target return 15–30% in total, depending on your tier.",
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
      "I understand the tier return (15–30%) is an expected / target return, not a guarantee, and my capital is locked for 60 days and at risk.",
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
  },  referrals: {
    title: "Invite & Earn",
    subtitle: "Share your Zamzam Invest referral link. Every signup through your link is tracked here.",
    ratesTitle: "Referral rewards — earn on their profit",
    ratesText:
      "You earn a share of your referrals' PROFIT (never their capital), credited daily with their daily profit: Level 1 — 5%, Level 2 — 2%, Level 3 — 1%. Example: your friend invests 1,000 USDT at 20% → 200 USDT profit → you earn 10 USDT. Targets are not guaranteed.",
    totalReferrals: "Total referrals",
    activeReferrals: "Active referrals",
    activeHint: "Referred users with an active investment",
    referralEarnings: "Referral earnings",
    earningsHint: "Credited daily with their profit",
    linkTitle: "Your referral link",
    linkHint: "Share this link — anyone who signs up with it is linked to your account.",
    copy: "Copy",
    copied: "Copied",
    share: "Share",
    whatsapp: "WhatsApp",
    telegram: "Telegram",
    yourCode: "Your code",
    peopleTitle: "People you referred",
    peopleHint: "Signups through your link, newest first.",
    noReferrals: "No referrals yet. Share your link to get started.",
    level: "Level",
    bonus: "Bonus",
  },
  chat: {
    title: "Investment Assistant",
    subtitle: "Ask about your investments, profit, tiers and withdrawals — answers use your live account data.",
    placeholder: "Ask about your profit, tier, withdrawals…",
    send: "Send",
    online: "Online — replies instantly",
    greetingHasInvestments:
      "Hello {name}! Here is your live summary: you have {invested} invested across {count} active investment(s) — your tier is {tier} ({rate}% target). Your daily credit is {daily}, you have earned {earned} so far, and your capital unlocks on {unlockDate} ({daysLeft} days left). Ask me about profit, tiers, withdrawals or deposits.",
    greetingNoInvestments:
      "Hello {name}! You have no active investment yet. Start from just 100 USDT — Starter 15%, Growth 20%, Premium 25%, Elite 30% over 60 days, profit credited daily. Ask me about tiers or how to invest.",
    profitReply:
      "Your live profit: {earned} earned so far on {invested} invested. Daily credit {daily}. {daysLeft} days left in your current cycle — on target you will earn {totalProfit} in total. Targets are not guaranteed — actual results vary.",
    tierReply:
      "You are in {tier} ({rate}% target over 60 days). {nextTierLine} Your daily credit is {daily} on {invested} invested.",
    nextTierLine: "Invest {gap} more to reach {nextTier} ({nextRate}% target).",
    topTierLine: "You are already in the top tier — Elite 30%.",
    investReply:
      "To invest: deposit USDT on the Deposit page, then open Invest and choose any amount from 100 to 1,000,000 USDT. Tiers: Starter 15% (100–999), Growth 20% (1,000–9,999), Premium 25% (10,000–99,999), Elite 30% (100,000–1,000,000) over 60 days. Capital is locked 60 days; daily profit can be withdrawn as it lands.",
    withdrawReply:
      "Your earning wallet holds {earning}. You can withdraw daily profit as it lands — open Withdrawals, enter the amount and submit. Minimum withdrawal rules apply, and withdrawals need admin approval.",
    depositReply:
      "To add funds: open the Deposit page, send USDT (TRC20) to the wallet address shown there, and submit your transaction proof. Once admin approves it, the amount appears in your wallet and you can invest.",
    capitalReply:
      "Your capital of {invested} unlocks on {unlockDate} — {daysLeft} days left. On day 60 the final profit credit lands first, then the capital returns to your wallet. You can reinvest it into a new 60-day cycle.",
    daysReply:
      "Your current cycle: {daysCredited} of 60 days credited, {daysLeft} days left. Daily credit {daily}, earned so far {earned}.",
    referralReply:
      "Your referral earnings so far: {referralEarnings}. Your code is {referralCode} — share your link {referralLink}. You earn 5% of your level-1 referrals' profit, 2% at level 2 and 1% at level 3, credited daily with their profit.",
    helpReply:
      "I can help with your live numbers — try: profit, my tier, days left, capital unlock, withdraw, deposit, invest, or referrals. Everything I show comes from your account; targets are not guaranteed.",
    upsellReply:
      "Congratulations {name}! Your {amount} investment is now active in {tier} ({rate}% target — {daily} per day). {nextTierLine} Daily profit is credited every day and can be withdrawn as it lands. Targets are not guaranteed — actual results vary.",
    suggestions: ["My profit", "My tier", "Days left", "Withdraw", "Referrals"],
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
      "تستثمر مرة واحدة في زمزم إنفست — فريقنا في دبي يوزّع أموالك على أعمالنا الخاصة في العقارات وتجارة الإلكترونيات والتداول والعطور، ويضيف ربحك يوميًا نحو عائد مستهدف 15–30٪ خلال 60 يومًا، حسب فئتك. لا اختيار مشاريع، ولا إدارة أي شيء بنفسك.",
    ctaInvest: "ابدأ الاستثمار",
    ctaHow: "شاهد كيف يعمل",
    minInvest: "الحد الأدنى 100 USDT",
    targetReturn: "عائد مستهدف حتى 30٪ خلال 60 يومًا",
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
    subtitle: "حرّك المؤشر وشاهد أرقام الخطة المجمعة — الربح اليومي، وربح اليوم 30، وإجمالي الربح والمبلغ النهائي — قبل أن تستثمر دولارًا واحدًا.",
    amountLabel: "مبلغ الاستثمار (USDT)",
    dailyProfit: "الربح اليومي",
    totalProfit: "إجمالي الربح · 60 يومًا",
    totalReturn: "المبلغ الإجمالي الذي تستلمه",
    lockedNote: "العائد المستهدف 15–30% خلال 60 يومًا حسب فئتك = 0.25%–0.50% يوميًا (والأرقام مقرّبة). لا يوجد مشروع لتختاره — أموالك تنضم إلى مجمع واحد وتعمل في أعمال زمزم الأربعة كلها. يبقى رأس المال مقفلًا طوال 60 يومًا؛ ويمكن سحب الربح اليومي عند وصوله.",
    min: "الحد الأدنى 100 USDT",
    max: "الحد الأقصى 1,000,000 USDT",
    day30Profit: "الربح بحلول اليوم 30",
    allocLabel: "يُوزَّع على",
    allocValue: "العقارات · الإلكترونيات · التداول · العطور",
    riskShort: "أهداف وليست ضمانات — يرجى قراءة تحذير المخاطر قبل الاستثمار.",
  },  tiers: {
    title: "فئات الاستثمار",
    subtitle: "كلما زاد رأس المال، زاد العائد المستهدف — نفس الـ60 يومًا، ونفس الإضافات اليومية. فئتك تتحدد حسب المبلغ الذي تستثمره.",
    popular: "الأكثر شيوعًا",
    rangeLabel: "نطاق الاستثمار",
    totalLabel: "العائد الإجمالي",
    dailyLabel: "النسبة اليومية",
    dailyProfitLabel: "الربح اليومي",
    totalProfitLabel: "إجمالي الربح",
    totalBackLabel: "الإجمالي المسترد خلال 60 يومًا",
    exampleLabel: "مثال",
    names: { starter: "المبتدئ", growth: "النمو", premium: "المميز", elite: "النخبة" },
  },

  allocation: {
    title: "أين يعمل مالك",
    subtitle:
      "توزّع زمزم الأموال الموحدة على أعمالها الخاصة. هذه مجالات توزيع، وليست منتجات منفصلة — أنت تستثمر مرة واحدة في زمزم إنفست ككل.",
    serviceNote: "الجنسية خدمة وليست صندوق أرباح — استشر / قدّم أولًا.",
    consultApply: "استشارة / تقديم",
    bookConsultation: "احجز استشارة",
    programmeFrom: "البرنامج يبدأ من 130,000 دولار (فانواتو، فرد واحد)",
  },
  how: {
    title: "كيف يعمل — الدليل الكامل",
    subtitle: "من أول إيداع حتى اليوم 60، خطوة بخطوة. تستثمر مرة واحدة؛ وزمزم يقوم بالعمل.",
    steps: [
      { title: "أنشئ حسابك", text: "سجّل بياناتك وأكمل تحققًا سريعًا من الهوية حتى نعرف من نتعامل معه." },
      { title: "أودع USDT", text: "أرسل أي مبلغ من 100 إلى 1,000,000 USDT. إيداع واحد يكفي — لست بحاجة أبدًا لتقسيمه بين المشاريع بنفسك." },
      { title: "نحن نشغّل أموالك", text: "يوزّع فريق زمزم في دبي المجمع على العقارات وتجارة الإلكترونيات والتداول العام والعطور، حسب الفرص المتاحة." },
      { title: "اربح كل يوم", text: "يُضاف الربح يوميًا بنسبة فئتك اليومية نحو هدف فئتك خلال 60 يومًا، وتراه يتراكم في حسابك." },
      { title: "اسحب ربحك في أي وقت", text: "الربح اليومي ملكك عند وصوله — اسحبه متى شئت، أو اتركه يتراكم حتى نهاية الدورة." },
      { title: "اليوم 60: رأس مالك يتحرر", text: "ينتهي القفل ويُفرج عن رأس مالك كاملًا. اسحبه، أو أعد استثماره مباشرة في دورة جديدة مدتها 60 يومًا." },
    ],
    timeline: [
      { day: "اليوم 1", title: "الإيداع والتوزيع", text: "تصل أموالك إلى المجمع وتدخل العمل في أعمال زمزم." },
      { day: "كل يوم", title: "إضافة يومية", text: "تُضاف نسبة 0.3333% إلى رصيد أرباحك، يومًا بعد يوم." },
      { day: "اليوم 30", title: "منتصف الطريق", text: "تم تحقيق نصف الهدف — نصف الربح المخطط له أُضيف بالفعل." },
      { day: "اليوم 60", title: "اكتمال الدورة", text: "أُضيف ربح هدف فئتك بالكامل، ورأس مالك تحرر بالكامل." },
    ],
    journeyTitle: "رحلتك خلال 60 يومًا",
    exampleTitle: "كيف تبدو 1,000 USDT خلال 60 يومًا",
    exampleNote: "في اليوم 60 يتحرر أيضًا رأس مالك البالغ 1,000 USDT — أي 1,200 USDT في المجموع، عند تحقيق الأداء المستهدف.",
    dayCol: "اليوم",
    profitCol: "الربح المضاف حتى الآن",
  },
  earning: {
    title: "عملاء يربحون بالفعل",
    subtitle: "هكذا تتحول الإضافات اليومية إلى أرباح حقيقية خلال دورة واحدة — أمثلة من مستثمرين في أنحاء الخليج وخارجه:",
    note: "أمثلة توضيحية محسوبة من هدف كل فئة (15–30%) خلال 60 يومًا، لبيان كيفية تراكم الإضافات اليومية. ليست سجلًا لحساب عميل بعينه، والأهداف ليست مضمونة — النتائج الفعلية قد تختلف.",
    investedLabel: "المبلغ المستثمر",
    dailyLabel: "الإضافة اليومية",
    earnedLabel: "الأرباح حتى الآن",
    investors: [
      { location: "مستثمر — دبي، الإمارات", invested: 10000, earned: 1750, day: 42, progress: "اليوم 42 من 60" },
      { location: "مستثمر — الرياض، السعودية", invested: 2500, earned: 208, day: 25, progress: "اليوم 25 من 60" },
      { location: "مستثمر — الدوحة، قطر", invested: 25000, earned: 6250, day: 60, progress: "اكتملت الدورة · أُعيد الاستثمار" },
      { location: "مستثمر — كراتشي، باكستان", invested: 500, earned: 22.5, day: 18, progress: "اليوم 18 من 60" },
    ],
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
        a: "العائد المتوقع / المستهدف يعتمد على فئتك: المبتدئ 15٪، النمو 20٪، المميز 25٪، النخبة 30٪ إجمالًا خلال 60 يومًا — حوالي 0.25٪ إلى 0.50٪ يوميًا. وهو هدف وليس ضمانًا: قد تكون العوائد أقل، ورأس المال معرّض للخطر.",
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
      "الاستثمار ينطوي على مخاطر. نسب الفئات 15–30٪ هي عوائد متوقعة / مستهدفة خلال 60 يومًا، وليست مضمونة. قد تكون العوائد أقل، أو قد تخسر جزءًا من رأس مالك أو كله. رأس المال مقفل لمدة 60 يومًا. استثمر فقط المال الذي يمكنك تحمل خسارته.",
    readMore: "اقرأ إفصاح المخاطر الكامل",
  },
  invest: {
    title: "استثمر — خطة زمزم الموحدة",
    subtitle: "استثمار موحّد واحد. 60 يومًا ثابتة. عائد مستهدف متوقع 15–30٪ إجمالًا، حسب فئتك.",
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
      "أدرك أن عائد الفئة (15–30٪) هو عائد متوقع / مستهدف وليس مضمونًا، وأن رأس مالي مقفل لمدة 60 يومًا ومعرّض للخطر.",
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
  },  referrals: {
    title: "ادعُ واربح",
    subtitle: "شارك رابط الإحالة الخاص بك في زمزم إنفست. كل تسجيل عبر رابطك يتم تتبعه هنا.",
    ratesTitle: "مكافآت الإحالة — اربح من ربحهم",
    ratesText:
      "تربح حصة من ربح إحالاتك (وليس من رأس مالهم)، وتُضاف يوميًا مع ربحهم اليومي: المستوى الأول — 5٪، المستوى الثاني — 2٪، المستوى الثالث — 1٪. مثال: صديقك يستثمر 1,000 USDT بعائد 20٪ ← 200 USDT ربح ← تربح 10 USDT. الأهداف ليست مضمونة.",
    totalReferrals: "إجمالي الإحالات",
    activeReferrals: "الإحالات النشطة",
    activeHint: "المُحالون الذين لديهم استثمار نشط",
    referralEarnings: "أرباح الإحالة",
    earningsHint: "تُضاف يوميًا مع ربحهم",
    linkTitle: "رابط الإحالة الخاص بك",
    linkHint: "شارك هذا الرابط — أي شخص يسجل به يرتبط بحسابك.",
    copy: "نسخ",
    copied: "تم النسخ",
    share: "مشاركة",
    whatsapp: "واتساب",
    telegram: "تيليجرام",
    yourCode: "رمزك",
    peopleTitle: "الأشخاص الذين أحلتهم",
    peopleHint: "التسجيلات عبر رابطك، الأحدث أولًا.",
    noReferrals: "لا إحالات بعد. شارك رابطك للبدء.",
    level: "المستوى",
    bonus: "المكافأة",
  },
  chat: {
    title: "مساعد الاستثمار",
    subtitle: "اسأل عن استثماراتك وأرباحك وفئاتك وسحوباتك — الإجابات من بيانات حسابك الحية.",
    placeholder: "اسأل عن ربحك أو فئتك أو سحوباتك…",
    send: "إرسال",
    online: "متصل — يرد فورًا",
    greetingHasInvestments:
      "مرحبًا {name}! هذا ملخصك الحي: لديك {invested} مستثمرة في {count} استثمار نشط — فئتك {tier} (هدف {rate}٪). إضافتك اليومية {daily}، وربحت {earned} حتى الآن، ورأس مالك يتحرر في {unlockDate} (بقي {daysLeft} يومًا). اسألني عن الربح أو الفئات أو السحوبات أو الإيداعات.",
    greetingNoInvestments:
      "مرحبًا {name}! ليس لديك استثمار نشط بعد. ابدأ من 100 USDT فقط — المبتدئ 15٪، النمو 20٪، المميز 25٪، النخبة 30٪ خلال 60 يومًا، والربح يُضاف يوميًا. اسألني عن الفئات أو كيفية الاستثمار.",
    profitReply:
      "ربحك الحي: {earned} ربحتها حتى الآن على {invested} مستثمرة. الإضافة اليومية {daily}. بقي {daysLeft} يومًا في دورتك الحالية — وعلى الهدف ستربح {totalProfit} إجمالًا. الأهداف ليست مضمونة — النتائج الفعلية قد تختلف.",
    tierReply:
      "أنت في فئة {tier} (هدف {rate}٪ خلال 60 يومًا). {nextTierLine} إضافتك اليومية {daily} على {invested} مستثمرة.",
    nextTierLine: "استثمر {gap} إضافية لتصل إلى {nextTier} (هدف {nextRate}٪).",
    topTierLine: "أنت في أعلى فئة بالفعل — النخبة 30٪.",
    investReply:
      "للاستثمار: أودع USDT في صفحة الإيداع، ثم افتح صفحة الاستثمار واختر أي مبلغ من 100 إلى 1,000,000 USDT. الفئات: المبتدئ 15٪ (100–999)، النمو 20٪ (1,000–9,999)، المميز 25٪ (10,000–99,999)، النخبة 30٪ (100,000–1,000,000) خلال 60 يومًا. رأس المال مقفل 60 يومًا؛ ويمكن سحب الربح اليومي عند وصوله.",
    withdrawReply:
      "محفظة أرباحك فيها {earning}. يمكنك سحب الربح اليومي عند وصوله — افتح صفحة السحوبات وأدخل المبلغ وأرسل الطلب. تطبق حدود دنيا للسحب، والسحوبات تحتاج موافقة الإدارة.",
    depositReply:
      "لإضافة أموال: افتح صفحة الإيداع، وأرسل USDT (TRC20) إلى عنوان المحفظة الظاهر هناك، وأرسل إثبات التحويل. بعد موافقة الإدارة يظهر المبلغ في محفظتك ويمكنك الاستثمار.",
    capitalReply:
      "رأس مالك {invested} يتحرر في {unlockDate} — بقي {daysLeft} يومًا. في اليوم 60 تُضاف آخر إضافة ربح أولًا، ثم يعود رأس المال إلى محفظتك. ويمكنك إعادة استثماره في دورة جديدة مدتها 60 يومًا.",
    daysReply:
      "دورتك الحالية: {daysCredited} من 60 يومًا أُضيفت، وبقي {daysLeft} يومًا. الإضافة اليومية {daily}، والربح حتى الآن {earned}.",
    referralReply:
      "أرباح الإحالة حتى الآن: {referralEarnings}. رمزك {referralCode} — شارك رابطك {referralLink}. تربح 5٪ من ربح إحالات المستوى الأول، و2٪ في المستوى الثاني، و1٪ في المستوى الثالث، وتُضاف يوميًا مع ربحهم.",
    helpReply:
      "أستطيع مساعدتك بأرقامك الحية — جرّب: الربح، فئتي، الأيام المتبقية، تحرير رأس المال، السحب، الإيداع، الاستثمار، أو الإحالات. كل ما أعرضه من حسابك؛ والأهداف ليست مضمونة.",
    upsellReply:
      "تهانينا {name}! استثمارك {amount} أصبح نشطًا في فئة {tier} (هدف {rate}٪ — {daily} يوميًا). {nextTierLine} الربح اليومي يُضاف كل يوم ويمكن سحبه عند وصوله. الأهداف ليست مضمونة — النتائج الفعلية قد تختلف.",
    suggestions: ["ربحي", "فئتي", "الأيام المتبقية", "السحب", "الإحالات"],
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
      "آپ زمزم انویسٹ میں ایک بار سرمایہ لگاتے ہیں — ہماری دبئی ٹیم آپ کا پیسہ اپنے پراپرٹی، الیکٹرانکس ٹریڈنگ، ٹریڈنگ اور پرفیوم کاروباروں میں لگاتی ہے، اور 60 دن میں 15–30٪ ہدف منافع کی طرف (آپ کے ٹیئر کے مطابق) روزانہ منافع کریڈٹ کرتی ہے۔ نہ منصوبے چننے، نہ خود کچھ سنبھالنے۔",
    ctaInvest: "سرمایہ کاری شروع کریں",
    ctaHow: "دیکھیں یہ کیسے کام کرتا ہے",
    minInvest: "کم از کم 100 USDT",
    targetReturn: "60 دن میں 30٪ تک ہدف منافع",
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
    subtitle: "سلائیڈر گھمائیں اور مشترکہ منصوبے کے اعداد دیکھیں — روزانہ جمع، دن 30 تک کا منافع، کل منافع اور کل واپسی — ایک ڈالر لگانے سے پہلے۔",
    amountLabel: "سرمایہ کاری کی رقم (USDT)",
    dailyProfit: "روزانہ منافع",
    totalProfit: "کل منافع · 60 دن",
    totalReturn: "آپ کو کل کتنا ملے گا",
    lockedNote: "60 دن میں 15–30% ہدف منافع آپ کے ٹیئر کے مطابق = روزانہ 0.25%–0.50%۔ اعداد گول کیے گئے ہیں۔ چننے کے لیے کوئی منصوبہ نہیں — آپ کی رقم ایک مشترکہ پول میں شامل ہو کر زمزم کے چاروں کاروباروں میں کام کرتی ہے۔ سرمایہ پورے 60 دن بند رہتا ہے؛ روزانہ منافع آتے ہی نکالا جا سکتا ہے۔",
    min: "کم از کم 100 USDT",
    max: "زیادہ سے زیادہ 1,000,000 USDT",
    day30Profit: "دن 30 تک منافع",
    allocLabel: "رقم ان سب میں لگتی ہے",
    allocValue: "پراپرٹی · الیکٹرانکس · ٹریڈنگ · پرفیوم",
    riskShort: "یہ اہداف ہیں، ضمانت نہیں — سرمایہ کاری سے پہلے خطرے کی تنبیہ ضرور پڑھیں۔",
  },  tiers: {
    title: "سرمایہ کاری ٹیئرز",
    subtitle: "جتنا بڑا سرمایہ، اتنا بڑا ہدف منافع — وہی 60 دن، وہی روزانہ جمع۔ آپ کا ٹیئر اس رقم سے طے ہوتا ہے جو آپ لگاتے ہیں۔",
    popular: "سب سے مقبول",
    rangeLabel: "سرمایہ کاری کی حد",
    totalLabel: "کل منافع",
    dailyLabel: "یومیہ شرح",
    dailyProfitLabel: "روزانہ منافع",
    totalProfitLabel: "کل منافع",
    totalBackLabel: "60 دن میں کل واپسی",
    exampleLabel: "مثال",
    names: { starter: "اسٹارٹر", growth: "گروتھ", premium: "پریمیم", elite: "ایلیٹ" },
  },

  allocation: {
    title: "آپ کا پیسہ کہاں کام کرتا ہے",
    subtitle:
      "زمزم مجموعی پیسہ اپنے کاروباروں میں لگاتی ہے۔ یہ تقسیم کے شعبے ہیں، الگ مصنوعات نہیں — آپ زمزم انویسٹ میں مجموعی طور پر ایک بار سرمایہ لگاتے ہیں۔",
    serviceNote: "شہریت ایک سروس ہے، منافع پول نہیں — پہلے مشورہ / درخواست کریں۔",
    consultApply: "مشورہ / درخواست",
    bookConsultation: "مشاورت بک کریں",
    programmeFrom: "پروگرام $130,000 سے (وانواتو، واحد درخواست گزار)",
  },
  how: {
    title: "طریقہ کار — مکمل رہنمائی",
    subtitle: "پہلی جمع سے دن 60 تک، قدم بہ قدم۔ آپ ایک بار لگاتے ہیں؛ کام زمزم کرتا ہے۔",
    steps: [
      { title: "اکاؤنٹ بنائیں", text: "اپنی تفصیلات کے ساتھ سائن اپ کریں اور مختصر شناختی تصدیق مکمل کریں، تاکہ ہمیں معلوم ہو ہم کس کے ساتھ کام کر رہے ہیں۔" },
      { title: "USDT جمع کرائیں", text: "100 سے 1,000,000 USDT تک کوئی بھی رقم بھیجیں۔ ایک جمع کافی ہے — آپ کو کبھی خود اسے منصوبوں میں بانٹنا نہیں پڑتا۔" },
      { title: "ہم رقم کام پر لگاتے ہیں", text: "دبئی میں زمزم کی ٹیم پول کو پراپرٹی، الیکٹرانکس ٹریڈنگ، جنرل ٹریڈنگ اور پرفیوم میں لائیو مواقع کے مطابق بانٹتی ہے۔" },
      { title: "ہر دن کمائیں", text: "منافع روزانہ آپ کے ٹیئر کی یومیہ شرح سے 60 دن میں آپ کے ٹیئر کے ہدف کی طرف جمع ہوتا ہے، اور آپ اسے اپنے اکاؤنٹ میں بڑھتا دیکھتے ہیں۔" },
      { title: "منافع جب چاہیں نکالیں", text: "روزانہ منافع آتے ہی آپ کا ہے — جب چاہیں نکال لیں، یا سائیکل کے آخر تک جمع ہونے دیں۔" },
      { title: "دن 60: سرمایہ آزاد", text: "بندش ختم ہوتی ہے اور آپ کا پورا سرمایہ کھل جاتا ہے۔ نکال لیں، یا سیدھا نئے 60 دن کے سائیکل میں لگا دیں۔" },
    ],
    timeline: [
      { day: "دن 1", title: "جمع اور تقسیم", text: "آپ کی رقم پول میں پہنچتی ہے اور زمزم کے کاروباروں میں کام پر لگ جاتی ہے۔" },
      { day: "ہر دن", title: "روزانہ جمع", text: "0.3333% آپ کے منافع بیلنس میں شامل ہوتا ہے، دن بہ دن۔" },
      { day: "دن 30", title: "آدھا راستہ", text: "ہدف کا آدھا حاصل — منصوبہ بند منافع کا آدھا حصہ پہلے ہی جمع۔" },
      { day: "دن 60", title: "سائیکل مکمل", text: "آپ کے ٹیئر کا ہدف منافع مکمل جمع، اور آپ کا سرمایہ مکمل آزاد۔" },
    ],
    journeyTitle: "آپ کا 60 دن کا سفر",
    exampleTitle: "1,000 USDT 60 دن میں کیسی دکھتی ہے",
    exampleNote: "دن 60 پر آپ کا 1,000 USDT سرمایہ بھی کھل جاتا ہے — ہدف کارکردگی پر کل 1,200 USDT۔",
    dayCol: "دن",
    profitCol: "اب تک جمع شدہ منافع",
  },
  earning: {
    title: "کلائنٹس پہلے سے کما رہے ہیں",
    subtitle: "دیکھیں ایک سائیکل میں روزانہ جمع کیسے اصل کمائی میں بدلتا ہے — خلیج اور اس سے باہر کے سرمایہ کاروں کی مثالیں:",
    note: "یہ مثالیں ہر ٹیئر کے ہدف (15–30%) / 60 دن سے گنی گئی تصویری مثالیں ہیں، تاکہ روزانہ جمع کا بڑھنا سمجھ آئے۔ یہ کسی ایک کلائنٹ کے اکاؤنٹ کا ریکارڈ نہیں ہیں، اور اہداف کی ضمانت نہیں — اصل نتائج مختلف ہو سکتے ہیں۔",
    investedLabel: "لگائی گئی رقم",
    dailyLabel: "روزانہ جمع",
    earnedLabel: "اب تک کی کمائی",
    investors: [
      { location: "سرمایہ کار — دبئی، یو اے ای", invested: 10000, earned: 1750, day: 42, progress: "دن 42 از 60" },
      { location: "سرمایہ کار — ریاض، سعودی عرب", invested: 2500, earned: 208, day: 25, progress: "دن 25 از 60" },
      { location: "سرمایہ کار — دوحہ، قطر", invested: 25000, earned: 6250, day: 60, progress: "سائیکل مکمل · دوبارہ لگا دیا" },
      { location: "سرمایہ کار — کراچی، پاکستان", invested: 500, earned: 22.5, day: 18, progress: "دن 18 از 60" },
    ],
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
        a: "متوقع / ہدف منافع آپ کے ٹیئر پر منحصر ہے: اسٹارٹر 15٪، گروتھ 20٪، پریمیم 25٪، ایلیٹ 30٪ مجموعی طور پر 60 دن میں — تقریباً 0.25٪ سے 0.50٪ روزانہ۔ یہ ہدف ہے، گارنٹی نہیں: منافع کم بھی ہو سکتا ہے، اور سرمایہ خطرے میں ہے۔",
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
      "سرمایہ کاری میں خطرہ ہوتا ہے۔ 15–30٪ ٹیئر منافع متوقع / ہدف منافع ہیں 60 دن میں، یہ گارنٹی نہیں ہے۔ منافع کم بھی ہو سکتا ہے، یا آپ اپنا کچھ یا سارا سرمایہ کھو سکتے ہیں۔ سرمایہ 60 دن کے لیے لاک رہے گا۔ صرف وہ رقم لگائیں جس کا نقصان آپ برداشت کر سکیں۔",
    readMore: "مکمل خطرے کا انکشاف پڑھیں",
  },
  invest: {
    title: "سرمایہ کاری — زمزم مجموعی پلان",
    subtitle: "ایک مجموعی سرمایہ کاری۔ مقررہ 60 دن۔ متوقع ہدف منافع مجموعی طور پر 15–30٪، آپ کے ٹیئر کے مطابق۔",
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
      "میں سمجھتا ہوں کہ ٹیئر منافع (15–30٪) ایک متوقع / ہدف منافع ہے، گارنٹی نہیں، اور میرا سرمایہ 60 دن کے لیے لاک ہے اور خطرے میں ہے۔",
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
  },  referrals: {
    title: "مدعو کریں اور کمائیں",
    subtitle: "اپنا زمزم انویسٹ ریفرل لنک شیئر کریں۔ آپ کے لنک سے ہر سائن اپ یہاں ٹریک ہوتا ہے۔",
    ratesTitle: "ریفرل انعامات — ان کے منافع پر کمائیں",
    ratesText:
      "آپ اپنے ریفرلز کے منافع کا حصہ کماتے ہیں (ان کے سرمائے کا نہیں)، جو ان کے روزانہ منافع کے ساتھ روزانہ جمع ہوتا ہے: لیول 1 — 5٪، لیول 2 — 2٪، لیول 3 — 1٪۔ مثال: آپ کا دوست 1,000 USDT، 20٪ پر لگاتا ہے ← 200 USDT منافع ← آپ 10 USDT کماتے ہیں۔ اہداف کی ضمانت نہیں۔",
    totalReferrals: "کل ریفرلز",
    activeReferrals: "فعال ریفرلز",
    activeHint: "فعال سرمایہ کاری والے ریفرڈ صارفین",
    referralEarnings: "ریفرل آمدنی",
    earningsHint: "ان کے منافع کے ساتھ روزانہ جمع",
    linkTitle: "آپ کا ریفرل لنک",
    linkHint: "یہ لنک شیئر کریں — جو بھی اس سے سائن اپ کرے گا وہ آپ کے اکاؤنٹ سے جڑ جائے گا۔",
    copy: "کاپی",
    copied: "کاپی ہو گیا",
    share: "شیئر",
    whatsapp: "واٹس ایپ",
    telegram: "ٹیلی گرام",
    yourCode: "آپ کا کوڈ",
    peopleTitle: "جن لوگوں کو آپ نے مدعو کیا",
    peopleHint: "آپ کے لنک سے سائن اپ، نئے پہلے۔",
    noReferrals: "ابھی کوئی ریفرل نہیں۔ شروع کرنے کے لیے اپنا لنک شیئر کریں۔",
    level: "لیول",
    bonus: "بونس",
  },
  chat: {
    title: "سرمایہ کاری اسسٹنٹ",
    subtitle: "اپنی سرمایہ کاری، منافع، ٹیئرز اور نکاسی کے بارے میں پوچھیں — جواب آپ کے لائیو اکاؤنٹ ڈیٹا سے۔",
    placeholder: "اپنے منافع، ٹیئر یا نکاسی کے بارے میں پوچھیں…",
    send: "بھیجیں",
    online: "آن لائن — فوراً جواب",
    greetingHasInvestments:
      "سلام {name}! آپ کا لائیو خلاصہ: آپ نے {invested} لگائے ہیں، {count} فعال سرمایہ کاری — آپ کا ٹیئر {tier} ({rate}٪ ہدف)۔ روزانہ جمع {daily}، اب تک منافع {earned}، اور آپ کا سرمایہ {unlockDate} کو آزاد ہوگا ({daysLeft} دن باقی)۔ منافع، ٹیئر، نکاسی یا جمع کے بارے میں پوچھیں۔",
    greetingNoInvestments:
      "سلام {name}! آپ کی ابھی کوئی فعال سرمایہ کاری نہیں۔ صرف 100 USDT سے شروع کریں — اسٹارٹر 15٪، گروتھ 20٪، پریمیم 25٪، ایلیٹ 30٪ 60 دن میں، منافع روزانہ جمع۔ ٹیئرز یا سرمایہ کاری کے طریقے کے بارے میں پوچھیں۔",
    profitReply:
      "آپ کا لائیو منافع: {invested} پر اب تک {earned} کمایا۔ روزانہ جمع {daily}۔ موجودہ سائیکل میں {daysLeft} دن باقی — ہدف پر کل منافع {totalProfit} ہوگا۔ اہداف کی ضمانت نہیں — اصل نتائج مختلف ہو سکتے ہیں۔",
    tierReply:
      "آپ {tier} میں ہیں ({rate}٪ ہدف 60 دن میں)۔ {nextTierLine} آپ کا روزانہ جمع {daily} ہے، {invested} پر۔",
    nextTierLine: "{nextTier} ({nextRate}٪ ہدف) تک پہنچنے کے لیے {gap} مزید لگائیں۔",
    topTierLine: "آپ پہلے ہی سب سے اوپر والے ٹیئر میں ہیں — ایلیٹ 30٪۔",
    investReply:
      "سرمایہ کاری کے لیے: ڈپازٹ پیج پر USDT جمع کریں، پھر انویسٹ پیج کھولیں اور 100 سے 1,000,000 USDT تک کوئی بھی رقم چنیں۔ ٹیئرز: اسٹارٹر 15٪ (100–999)، گروتھ 20٪ (1,000–9,999)، پریمیم 25٪ (10,000–99,999)، ایلیٹ 30٪ (100,000–1,000,000) 60 دن میں۔ سرمایہ 60 دن بند رہتا ہے؛ روزانہ منافع آتے ہی نکالا جا سکتا ہے۔",
    withdrawReply:
      "آپ کے ارننگ والیٹ میں {earning} ہے۔ روزانہ منافع آتے ہی نکال سکتے ہیں — ودڈرال پیج کھولیں، رقم لکھیں اور درخواست بھیجیں۔ کم از کم نکاسی کی حد لاگو ہوتی ہے، اور نکاسی کے لیے ایڈمن کی منظوری چاہیے۔",
    depositReply:
      "رقم شامل کرنے کے لیے: ڈپازٹ پیج کھولیں، وہاں دکھائے گئے والیٹ ایڈریس پر USDT (TRC20) بھیجیں، اور ٹرانزیکشن کا ثبوت جمع کرائیں۔ ایڈمن کی منظوری کے بعد رقم آپ کے والیٹ میں آ جائے گی اور آپ سرمایہ لگا سکیں گے۔",
    capitalReply:
      "آپ کا سرمایہ {invested}، {unlockDate} کو آزاد ہوگا — {daysLeft} دن باقی۔ 60ویں دن پہلے آخری منافع جمع ہوتا ہے، پھر سرمایہ آپ کے والیٹ میں واپس آتا ہے۔ آپ اسے نئے 60 دن کے سائیکل میں دوبارہ لگا سکتے ہیں۔",
    daysReply:
      "موجودہ سائیکل: 60 میں سے {daysCredited} دن جمع، {daysLeft} دن باقی۔ روزانہ جمع {daily}، اب تک منافع {earned}۔",
    referralReply:
      "اب تک ریفرل آمدنی: {referralEarnings}۔ آپ کا کوڈ {referralCode} ہے — اپنا لنک شیئر کریں {referralLink}۔ آپ لیول 1 ریفرلز کے منافع کا 5٪، لیول 2 کا 2٪ اور لیول 3 کا 1٪ کماتے ہیں، جو ان کے منافع کے ساتھ روزانہ جمع ہوتا ہے۔",
    helpReply:
      "میں آپ کے لائیو اعداد میں مدد کر سکتا ہوں — آزمائیں: منافع، میرا ٹیئر، باقی دن، سرمایہ آزاد، نکاسی، جمع، سرمایہ کاری، یا ریفرلز۔ جو کچھ بھی دکھاتا ہوں وہ آپ کے اکاؤنٹ سے ہے؛ اہداف کی ضمانت نہیں۔",
    upsellReply:
      "مبارک ہو {name}! آپ کی {amount} سرمایہ کاری اب {tier} میں فعال ہے ({rate}٪ ہدف — روزانہ {daily})۔ {nextTierLine} روزانہ منافع ہر دن جمع ہوتا ہے اور آتے ہی نکالا جا سکتا ہے۔ اہداف کی ضمانت نہیں — اصل نتائج مختلف ہو سکتے ہیں۔",
    suggestions: ["میرا منافع", "میرا ٹیئر", "باقی دن", "نکاسی", "ریفرلز"],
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
