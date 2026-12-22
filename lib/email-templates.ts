/**
 * Zamzam Invest — ONE shared email template system.
 *
 * Branding: deep green header (#0B2E26) with the new gold-Z logo, gold
 * accents (#E8C15A), clean serif headings, dark text on white, mobile
 * friendly, INLINE CSS ONLY (email clients strip external stylesheets).
 * The logo is referenced as an ABSOLUTE URL (email clients cannot see
 * relative paths): https://zamzaminvest.com/zamzam-logo.webp
 *
 * Every template returns { subject, html, text } (plain-text fallback).
 * The 5 main transactional mails are trilingual (EN/AR/UR): welcome,
 * deposit, investment activated, withdrawal approved, weekly summary.
 * All other templates are English (same branded layout).
 *
 * Sending goes through lib/email.ts sendZamzamEmail (Resend + email_logs,
 * never throws). Nothing in this file sends mail or touches any API key.
 */
export const ZAMZAM_LOGO_URL = "https://zamzaminvest.com/zamzam-logo.webp"
export const ZAMZAM_SITE_URL = "https://zamzaminvest.com"
export const ZAMZAM_FROM = "Zamzam Invest <noreply@zamzaminvest.com>"
/** Public support inbox (already the reply-to on password-reset mail).
 *  Sender stays noreply@; replies land here. */
export const ZAMZAM_SUPPORT_EMAIL = "support@zamzaminvest.com"

export type EmailLang = "en" | "ar" | "ur"

export interface BuiltEmail {
  subject: string
  html: string
  text: string
}

export const money = (n: number) =>
  `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const fmtEmailDate = (d: Date | string) => {
  try {
    const date = typeof d === "string" ? new Date(d) : d
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  } catch {
    return String(d)
  }
}

const RISK_LINES: Record<EmailLang, string> = {
  en: "Target returns are not guaranteed. Investing involves risk — you may lose some or all of your capital.",
  ar: "العوائد المستهدفة ليست مضمونة. الاستثمار ينطوي على مخاطر — قد تخسر جزءًا من رأس مالك أو كله.",
  ur: "ہدف منافع کی ضمانت نہیں ہے۔ سرمایہ کاری میں خطرہ ہوتا ہے — آپ اپنا کچھ یا سارا سرمایہ کھو سکتے ہیں۔",
}

const UNSUB_LINES: Record<EmailLang, string> = {
  en: "You are receiving this because you have a Zamzam Invest account. Marketing emails can be turned off in your account settings.",
  ar: "تصلك هذه الرسالة لأن لديك حسابًا في زمزم إنفست. يمكنك إيقاف رسائل التسويق من إعدادات حسابك.",
  ur: "یہ ای میل اس لیے ملی کیونکہ آپ کا زمزم انویسٹ اکاؤنٹ ہے۔ مارکیٹنگ ای میلز اکاؤنٹ سیٹنگز سے بند کی جا سکتی ہیں۔",
}

const GREETINGS: Record<EmailLang, (name: string) => string> = {
  en: (n) => `Hello ${n},`,
  ar: (n) => `مرحبًا ${n}،`,
  ur: (n) => `سلام ${n}،`,
}

const SIGNOFFS: Record<EmailLang, string> = {
  en: "The Zamzam Invest team — Dubai",
  ar: "فريق زمزم إنفست — دبي",
  ur: "زمزم انویسٹ ٹیم — دبئی",
}

/** Details table (label/value rows) with inline styles. */
export const detailsTable = (rows: Array<[string, string]>) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:16px 0;">
    ${rows
      .map(
        ([label, value]) =>
          `<tr><td style="padding:10px 12px;border-bottom:1px solid #ece7db;color:#6b7280;font-size:14px;">${label}</td><td style="padding:10px 12px;border-bottom:1px solid #ece7db;text-align:right;font-weight:700;color:#14231c;font-size:14px;">${value}</td></tr>`,
      )
      .join("")}
  </table>`

const button = (url: string, label: string) =>
  `<a href="${url}" style="display:inline-block;background-color:#C9A227;color:#0B2E26;font-weight:700;font-size:15px;text-decoration:none;padding:12px 28px;border-radius:999px;margin:8px 0;">${label}</a>`

/** The single branded layout every template uses. */
export const baseLayout = (opts: {
  lang: EmailLang
  title: string
  preheader?: string
  heading: string
  bodyHtml: string
  bodyText: string
  marketing?: boolean
}): BuiltEmail => {
  const dir = opts.lang === "en" ? "ltr" : "rtl"
  const align = opts.lang === "en" ? "left" : "right"
  const html = `<!DOCTYPE html><html lang="${opts.lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(opts.title)}</title></head><body style="margin:0;padding:0;background-color:#f4f1ea;font-family:Georgia,'Times New Roman',serif;color:#14231c;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(opts.preheader || "")}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background-color:#f4f1ea;"><tr><td style="padding:24px 12px;">
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:#ffffff;border-radius:14px;overflow:hidden;">
<tr><td style="background-color:#0B2E26;padding:28px 24px;text-align:center;">
<img src="${ZAMZAM_LOGO_URL}" alt="Zamzam Invest" width="72" height="72" style="display:block;margin:0 auto 12px;border-radius:50%;"><p style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:2px;">ZAMZAM <span style="color:#E8C15A;">INVEST</span></p><p style="margin:6px 0 0;color:#d8d2bd;font-size:12px;letter-spacing:1px;">DUBAI &middot; GULF FIRST, OPEN WORLDWIDE</p></td></tr>
<tr><td style="padding:28px 24px;text-align:${align};font-family:Arial,Helvetica,sans-serif;">
<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:#0B2E26;">${opts.heading}</h1>
${opts.bodyHtml}
</td></tr>
<tr><td style="padding:20px 24px;background-color:#f7f5f0;text-align:center;font-family:Arial,Helvetica,sans-serif;">
<p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#6b7280;">${RISK_LINES[opts.lang]}</p>
<p style="margin:0 0 6px;font-size:13px;line-height:1.6;color:#6b7280;">Need help? Email us at <a href="mailto:${ZAMZAM_SUPPORT_EMAIL}" style="color:#0B2E26;font-weight:700;text-decoration:none;">${ZAMZAM_SUPPORT_EMAIL}</a></p>
<p style="margin:0;font-size:12px;color:#6b7280;"><a href="${ZAMZAM_SITE_URL}" style="color:#0B2E26;font-weight:700;text-decoration:none;">zamzaminvest.com</a>${opts.marketing ? `<br>${UNSUB_LINES[opts.lang]}` : ""}</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`
  const text = `${opts.heading}\n\n${opts.bodyText}\n\nNeed help? Email us at ${ZAMZAM_SUPPORT_EMAIL}\n\n${RISK_LINES[opts.lang]}\n${ZAMZAM_SITE_URL}`
  return { subject: opts.title, html, text }
}

const p = (s: string) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.7;color:#374151;">${s}</p>`
const signoff = (lang: EmailLang) =>
  `<p style="margin:20px 0 0;font-size:15px;line-height:1.7;color:#374151;">${SIGNOFFS[lang]}</p>`

/** Escape user/admin-supplied text before putting it in email HTML. */
const esc = (v: string) =>
  String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

// ---------------------------------------------------------------------------
// (a) Welcome + email verification — TRILINGUAL
// ---------------------------------------------------------------------------
export const welcomeEmail = (input: { name: string; verifyUrl: string; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; line2: string; cta: string; linkNote: string }> = {
    en: {
      subject: "Welcome to Zamzam Invest — verify your email",
      heading: "Welcome to Zamzam Invest",
      line1: "Your account is created. Verify your email address to start investing — one pooled investment, daily profit for 60 days.",
      line2: "The link below expires in 24 hours. If you did not create this account, ignore this email.",
      cta: "Verify my email",
      linkNote: "Or copy and paste this link in your browser:",
    },
    ar: {
      subject: "مرحبًا بك في زمزم إنفست — فعّل بريدك الإلكتروني",
      heading: "مرحبًا بك في زمزم إنفست",
      line1: "تم إنشاء حسابك. فعّل بريدك الإلكتروني لبدء الاستثمار — استثمار موحّد واحد، وربح يومي لمدة 60 يومًا.",
      line2: "الرابط أدناه ينتهي خلال 24 ساعة. إذا لم تنشئ هذا الحساب، تجاهل هذه الرسالة.",
      cta: "تفعيل بريدي",
      linkNote: "أو انسخ هذا الرابط والصقه في متصفحك:",
    },
    ur: {
      subject: "زمزم انویسٹ میں خوش آمدید — اپنا ای میل تصدیق کریں",
      heading: "زمزم انویسٹ میں خوش آمدید",
      line1: "آپ کا اکاؤنٹ بن گیا ہے۔ سرمایہ کاری شروع کرنے کے لیے اپنا ای میل تصدیق کریں — ایک مجموعی سرمایہ کاری، 60 دن تک روزانہ منافع۔",
      line2: "نیچے دیا گیا لنک 24 گھنٹے میں ختم ہو جائے گا۔ اگر آپ نے یہ اکاؤنٹ نہیں بنایا تو اس ای میل کو نظر انداز کریں۔",
      cta: "میرا ای میل تصدیق کریں",
      linkNote: "یا یہ لنک کاپی کر کے اپنے براؤزر میں پیسٹ کریں:",
    },
  }
  const c = copy[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}<p style="text-align:center;">${button(input.verifyUrl, c.cta)}</p>${p(`${c.linkNote}<br><span style="font-size:13px;word-break:break-all;">${input.verifyUrl}</span>`)}${p(c.line2)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${input.verifyUrl}\n\n${c.line2}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (b) Password reset — TRILINGUAL
// ---------------------------------------------------------------------------
export const passwordResetEmail = (input: { name: string; resetUrl: string; expiryMinutes?: number; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  const mins = input.expiryMinutes ?? 60
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; cta: string; linkNote: string; ignore: string }> = {
    en: {
      subject: "Reset your Zamzam Invest password",
      heading: "Reset your password",
      line1: `You asked to reset your Zamzam Invest password. Use the button below — it expires in ${mins} minutes.`,
      cta: "Reset my password",
      linkNote: "Or copy and paste this link in your browser:",
      ignore: "If you did not ask for this, ignore this email — your password stays unchanged.",
    },
    ar: {
      subject: "إعادة تعيين كلمة مرور زمزم إنفست",
      heading: "إعادة تعيين كلمة المرور",
      line1: `طلبت إعادة تعيين كلمة مرور زمزم إنفست. استخدم الزر أدناه — ينتهي خلال ${mins} دقيقة.`,
      cta: "إعادة تعيين كلمة المرور",
      linkNote: "أو انسخ هذا الرابط والصقه في متصفحك:",
      ignore: "إذا لم تطلب ذلك، تجاهل هذه الرسالة — تبقى كلمة مرورك كما هي.",
    },
    ur: {
      subject: "اپنا زمزم انویسٹ پاس ورڈ ری سیٹ کریں",
      heading: "پاس ورڈ ری سیٹ کریں",
      line1: `آپ نے اپنا زمزم انویسٹ پاس ورڈ ری سیٹ کرنے کی درخواست کی ہے۔ نیچے دیا گیا بٹن استعمال کریں — یہ ${mins} منٹ میں ختم ہو جائے گا۔`,
      cta: "میرا پاس ورڈ ری سیٹ کریں",
      linkNote: "یا یہ لنک کاپی کر کے اپنے براؤزر میں پیسٹ کریں:",
      ignore: "اگر آپ نے درخواست نہیں کی تو اس ای میل کو نظر انداز کریں — آپ کا پاس ورڈ ویسا ہی رہے گا۔",
    },
  }
  const c = copy[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}<p style="text-align:center;">${button(input.resetUrl, c.cta)}</p>${p(`${c.linkNote}<br><span style="font-size:13px;word-break:break-all;">${input.resetUrl}</span>`)}${p(c.ignore)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${input.resetUrl}\n\n${c.ignore}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (b2) Login code (OTP) — TRILINGUAL
// ---------------------------------------------------------------------------
export const loginCodeEmail = (input: {
  name: string
  code: string
  verifyUrl?: string
  lang?: EmailLang
}): BuiltEmail => {
  const lang = input.lang || "en"
  // Code FIRST in the subject (Gamca, 2026-12-20): phone notification
  // previews show the subject start, so the user reads the code
  // without opening Gmail. The code also keeps every subject unique,
  // so Gmail still does not thread OTP mails together.
  const copy: Record<
    EmailLang,
    { subject: string; heading: string; line1: string; warn: string; copyHint: string; autoCta: string; autoNote: string }
  > = {
    en: {
      subject: `${input.code} is your Zamzam Invest login code`,
      heading: "Your login code",
      line1:
        "Someone is trying to sign in to your Zamzam Invest account. If this was you, use the code below — it expires in 10 minutes.",
      warn: "Never share this code with anyone. Zamzam Invest will never ask for it by phone. If this was not you, ignore this email and consider changing your password.",
      copyHint: "Tip: press and hold the code to copy it, then paste it on the website (or tap the Paste button there).",
      autoCta: "Verify automatically — log me in",
      autoNote:
        "Or tap the button below to log in without typing the code. The link works for 10 minutes, same as the code.",
    },
    ar: {
      subject: `${input.code} هو رمز تسجيل الدخول إلى زمزم إنفست`,
      heading: "رمز تسجيل الدخول",
      line1:
        "يحاول شخص ما تسجيل الدخول إلى حسابك في زمزم إنفست. إذا كان هذا أنت، استخدم الرمز أدناه — ينتهي خلال 10 دقائق.",
      warn: "لا تشارك هذا الرمز مع أي شخص أبدًا. لن تطلب منك زمزم إنفست هذا الرمز عبر الهاتف. إذا لم يكن هذا أنت، تجاهل هذه الرسالة وفكّر في تغيير كلمة المرور.",
      copyHint: "تلميح: اضغط مطولًا على الرمز لنسخه، ثم الصقه في الموقع (أو اضغط زر «لصق» هناك).",
      autoCta: "تحقق تلقائيًا — سجّل دخولي",
      autoNote: "أو انقر على الزر أدناه لتسجيل الدخول دون كتابة الرمز. يعمل الرابط لمدة 10 دقائق، مثل الرمز تمامًا.",
    },
    ur: {
      subject: `${input.code} آپ کا زمزم انویسٹ لاگ ان کوڈ ہے`,
      heading: "آپ کا لاگ ان کوڈ",
      line1:
        "کوئی آپ کے زمزم انویسٹ اکاؤنٹ میں لاگ ان کرنے کی کوشش کر رہا ہے۔ اگر یہ آپ ہیں تو نیچے دیا گیا کوڈ استعمال کریں — یہ 10 منٹ میں ختم ہو جائے گا۔",
      warn: "یہ کوڈ کسی سے شیئر نہ کریں۔ زمزم انویسٹ فون پر یہ کوڈ کبھی نہیں مانگے گی۔ اگر یہ آپ نہیں تھے تو اس ای میل کو نظر انداز کریں اور پاس ورڈ بدلنے پر غور کریں۔",
      copyHint: "مشورہ: کوڈ کو دبا کر رکھیں تاکہ کاپی ہو جائے، پھر ویب سائٹ پر پیسٹ کریں (یا وہاں «پیسٹ» بٹن دبائیں)۔",
      autoCta: "خودکار تصدیق کریں — مجھے لاگ ان کریں",
      autoNote: "یا کوڈ ٹائپ کیے بغیر لاگ ان کرنے کے لیے نیچے دیا گیا بٹن دبائیں۔ لنک بھی کوڈ کی طرح 10 منٹ تک کارآمد ہے۔",
    },
  }
  const c = copy[lang]
  // Large, high-contrast code block; user-select:all lets one tap select the
  // whole code in clients that support it (best effort — email has no JS).
  const codeBlock = `<p style="text-align:center;margin:20px 0 8px;"><span style="display:inline-block;font-size:34px;font-weight:700;letter-spacing:10px;color:#0B2E26;background:#f7f5f0;border:2px dashed #C9A227;border-radius:12px;padding:16px 24px;user-select:all;-webkit-user-select:all;">${input.code}</span></p><p style="text-align:center;margin:0 0 16px;font-size:13px;color:#6b7280;font-family:Arial,Helvetica,sans-serif;">${c.copyHint}</p>`
  const autoVerifyBlock = input.verifyUrl
    ? `<p style="text-align:center;margin:8px 0 4px;">${button(input.verifyUrl, c.autoCta)}</p>${p(c.autoNote)}`
    : ""
  return baseLayout({
    lang,
    title: c.subject,
    preheader: `${input.code} — ${c.line1}`,
    heading: c.heading,
    bodyHtml: `${codeBlock}${p(GREETINGS[lang](input.name))}${p(c.line1)}${autoVerifyBlock}${p(c.warn)}${signoff(lang)}`,
    bodyText: `${input.code} is your Zamzam Invest login code (valid 10 minutes).\n\n${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${input.verifyUrl ? `Or log in automatically (valid 10 minutes): ${input.verifyUrl}\n\n` : ""}${c.warn}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (b3) Email change — confirm the new address — TRILINGUAL
// ---------------------------------------------------------------------------
export const emailChangeEmail = (input: {
  name: string
  newEmail: string
  verifyUrl: string
  lang?: EmailLang
}): BuiltEmail => {
  const lang = input.lang || "en"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; cta: string; linkNote: string; ignore: string }> = {
    en: {
      subject: "Confirm your new Zamzam Invest email",
      heading: "Confirm your new email",
      line1: `You asked to change your Zamzam Invest account email to ${input.newEmail}. Click the button below to confirm — the link expires in 24 hours.`,
      cta: "Confirm my new email",
      linkNote: "Or copy and paste this link in your browser:",
      ignore:
        "If you did not ask for this, ignore this email — your email stays unchanged. If you think someone else requested this, contact support right away.",
    },
    ar: {
      subject: "تأكيد بريدك الإلكتروني الجديد في زمزم إنفست",
      heading: "تأكيد بريدك الجديد",
      line1: `طلبت تغيير البريد الإلكتروني لحسابك في زمزم إنفست إلى ${input.newEmail}. انقر على الزر أدناه للتأكيد — ينتهي الرابط خلال 24 ساعة.`,
      cta: "تأكيد بريدي الجديد",
      linkNote: "أو انسخ هذا الرابط والصقه في متصفحك:",
      ignore:
        "إذا لم تطلب ذلك، تجاهل هذه الرسالة — يبقى بريدك كما هو. إذا كنت تعتقد أن شخصًا آخر طلب ذلك، تواصل مع الدعم فورًا.",
    },
    ur: {
      subject: "اپنا نیا زمزم انویسٹ ای میل تصدیق کریں",
      heading: "اپنا نیا ای میل تصدیق کریں",
      line1: `آپ نے اپنے زمزم انویسٹ اکاؤنٹ کا ای میل ${input.newEmail} پر تبدیل کرنے کی درخواست کی ہے۔ تصدیق کے لیے نیچے دیا گیا بٹن دبائیں — لنک 24 گھنٹے میں ختم ہو جائے گا۔`,
      cta: "میرا نیا ای میل تصدیق کریں",
      linkNote: "یا یہ لنک کاپی کر کے اپنے براؤزر میں پیسٹ کریں:",
      ignore:
        "اگر آپ نے درخواست نہیں کی تو اس ای میل کو نظر انداز کریں — آپ کا ای میل ویسا ہی رہے گا۔ اگر آپ کو لگتا ہے کہ کسی اور نے درخواست کی ہے تو فوراً سپورٹ سے رابطہ کریں۔",
    },
  }
  const c = copy[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}<p style="text-align:center;">${button(input.verifyUrl, c.cta)}</p>${p(`${c.linkNote}<br><span style="font-size:13px;word-break:break-all;">${input.verifyUrl}</span>`)}${p(c.ignore)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${input.verifyUrl}\n\n${c.ignore}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (b4) Email changed — security notice to the OLD address — TRILINGUAL
// ---------------------------------------------------------------------------
export const emailChangedNoticeEmail = (input: {
  name: string
  oldEmail: string
  newEmail: string
  lang?: EmailLang
}): BuiltEmail => {
  const lang = input.lang || "en"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; warn: string }> = {
    en: {
      subject: "Your Zamzam Invest email was changed",
      heading: "Your email was changed",
      line1: `Your Zamzam Invest account email was changed from ${input.oldEmail} to ${input.newEmail}.`,
      warn: "If you did not make this change, contact support immediately — your account may be at risk.",
    },
    ar: {
      subject: "تم تغيير بريدك الإلكتروني في زمزم إنفست",
      heading: "تم تغيير بريدك الإلكتروني",
      line1: `تم تغيير البريد الإلكتروني لحسابك في زمزم إنفست من ${input.oldEmail} إلى ${input.newEmail}.`,
      warn: "إذا لم تقم بهذا التغيير، تواصل مع الدعم فورًا — قد يكون حسابك في خطر.",
    },
    ur: {
      subject: "آپ کا زمزم انویسٹ ای میل تبدیل کر دیا گیا",
      heading: "آپ کا ای میل تبدیل کر دیا گیا",
      line1: `آپ کے زمزم انویسٹ اکاؤنٹ کا ای میل ${input.oldEmail} سے ${input.newEmail} پر تبدیل کر دیا گیا ہے۔`,
      warn: "اگر آپ نے یہ تبدیلی نہیں کی تو فوراً سپورٹ سے رابطہ کریں — آپ کا اکاؤنٹ خطرے میں ہو سکتا ہے۔",
    },
  }
  const c = copy[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}${p(c.warn)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${c.warn}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (c) Deposit received (proof submitted) — TRILINGUAL
// ---------------------------------------------------------------------------
export const depositReceivedEmail = (input: { name: string; amount: number; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; line2: string }> = {
    en: {
      subject: `Deposit received — ${money(input.amount)} under review`,
      heading: "Deposit received",
      line1: `We received your deposit proof for ${money(input.amount)}. Our team is reviewing it now — approval usually takes a few hours.`,
      line2: "You will get another email as soon as it is approved. No action is needed from you.",
    },
    ar: {
      subject: `تم استلام الإيداع — ${money(input.amount)} قيد المراجعة`,
      heading: "تم استلام الإيداع",
      line1: `استلمنا إثبات إيداعك بمبلغ ${money(input.amount)}. فريقنا يراجعه الآن — تستغرق الموافقة عادة بضع ساعات.`,
      line2: "ستصلك رسالة أخرى فور الموافقة. لا حاجة لأي إجراء منك.",
    },
    ur: {
      subject: `ڈپازٹ موصول — ${money(input.amount)} جائزے میں`,
      heading: "ڈپازٹ موصول ہوا",
      line1: `ہمیں آپ کے ${money(input.amount)} ڈپازٹ کا ثبوت موصول ہو گیا ہے۔ ہماری ٹیم اب اس کا جائزہ لے رہی ہے — منظوری میں عام طور پر چند گھنٹے لگتے ہیں۔`,
      line2: "منظوری ہوتے ہی آپ کو ایک اور ای میل ملے گی۔ آپ کو کچھ کرنے کی ضرورت نہیں۔",
    },
  }
  const c = copy[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}${detailsTable([["Amount", money(input.amount)], ["Status", lang === "en" ? "Under review" : lang === "ar" ? "قيد المراجعة" : "جائزے میں"]])}${p(c.line2)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\nAmount: ${money(input.amount)}\n\n${c.line2}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (d) Deposit approved — TRILINGUAL
// ---------------------------------------------------------------------------
export const depositApprovedEmail = (input: { name: string; amount: number; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; line2: string; cta: string }> = {
    en: {
      subject: `Deposit approved — ${money(input.amount)} in your wallet`,
      heading: "Deposit approved",
      line1: `Good news — your deposit of ${money(input.amount)} is approved and now in your wallet. You can invest it right away.`,
      line2: "Open Invest, choose any amount from 100 to 1,000,000 USDT, and your 60-day cycle starts immediately.",
      cta: "Invest now",
    },
    ar: {
      subject: `تمت الموافقة على الإيداع — ${money(input.amount)} في محفظتك`,
      heading: "تمت الموافقة على الإيداع",
      line1: `أخبار سارة — تمت الموافقة على إيداعك بمبلغ ${money(input.amount)} وهو الآن في محفظتك. يمكنك استثماره فورًا.`,
      line2: "افتح صفحة الاستثمار، واختر أي مبلغ من 100 إلى 1,000,000 USDT، وتبدأ دورتك الـ60 يومًا فورًا.",
      cta: "استثمر الآن",
    },
    ur: {
      subject: `ڈپازٹ منظور — ${money(input.amount)} آپ کے والیٹ میں`,
      heading: "ڈپازٹ منظور ہو گیا",
      line1: `خوشخبری — آپ کا ${money(input.amount)} ڈپازٹ منظور ہو گیا ہے اور اب آپ کے والیٹ میں ہے۔ آپ اسے فوراً لگا سکتے ہیں۔`,
      line2: "انویسٹ پیج کھولیں، 100 سے 1,000,000 USDT تک کوئی بھی رقم چنیں، اور آپ کا 60 دن کا سائیکل فوراً شروع ہو جائے گا۔",
      cta: "ابھی سرمایہ لگائیں",
    },
  }
  const c = copy[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}${detailsTable([["Amount", money(input.amount)], ["Wallet balance", lang === "en" ? "Updated" : lang === "ar" ? "تم التحديث" : "اپ ڈیٹ ہو گیا"]])}<p style="text-align:center;">${button(`${ZAMZAM_SITE_URL}/invest`, c.cta)}</p>${p(c.line2)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\nAmount: ${money(input.amount)}\n\n${c.line2}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (e) Deposit rejected — TRILINGUAL (was EN-only; owner report 2026-12-14:
// user got the in-app rejection notice but no usable email)
export const depositRejectedEmail = (input: { name: string; amount: number; reason?: string; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; amountLabel: string; reasonLabel: string; defaultReason: string; line2: string; cta: string }> = {
    en: {
      subject: `Deposit not approved — ${money(input.amount)}`,
      heading: "Deposit not approved",
      line1: `Unfortunately your deposit of ${money(input.amount)} could not be approved.`,
      amountLabel: "Amount",
      reasonLabel: "Reason",
      defaultReason: "The transaction could not be verified.",
      line2: "Please check the transaction details and submit a new deposit with the correct transaction ID. If you believe this is a mistake, contact support from your account.",
      cta: "Submit a new deposit",
    },
    ar: {
      subject: `لم تتم الموافقة على الإيداع — ${money(input.amount)}`,
      heading: "لم تتم الموافقة على الإيداع",
      line1: `للأسف لم تتم الموافقة على إيداعك بمبلغ ${money(input.amount)}.`,
      amountLabel: "المبلغ",
      reasonLabel: "السبب",
      defaultReason: "تعذّر التحقق من المعاملة.",
      line2: "يرجى التحقق من تفاصيل المعاملة وتقديم إيداع جديد برقم المعاملة الصحيح. وإذا كنت تعتقد أن هذا خطأ، تواصل مع الدعم من حسابك.",
      cta: "تقديم إيداع جديد",
    },
    ur: {
      subject: `ڈپازٹ منظور نہیں ہوا — ${money(input.amount)}`,
      heading: "ڈپازٹ منظور نہیں ہوا",
      line1: `افسوس، آپ کا ${money(input.amount)} ڈپازٹ منظور نہیں ہو سکا۔`,
      amountLabel: "رقم",
      reasonLabel: "وجہ",
      defaultReason: "ٹرانزیکشن کی تصدیق نہیں ہو سکی۔",
      line2: "براہ کرم ٹرانزیکشن کی تفصیلات چیک کریں اور درست ٹرانزیکشن آئی ڈی کے ساتھ نیا ڈپازٹ جمع کریں۔ اگر آپ کے خیال میں یہ غلطی ہے تو اپنے اکاؤنٹ سے سپورٹ سے رابطہ کریں۔",
      cta: "نیا ڈپازٹ جمع کریں",
    },
  }
  const c = copy[lang]
  const reason = (input.reason || "").trim() || c.defaultReason
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(esc(GREETINGS[lang](input.name)))}${p(c.line1)}${detailsTable([[c.amountLabel, money(input.amount)], [c.reasonLabel, esc(reason)]])}${p(c.line2)}<p style="text-align:center;">${button(`${ZAMZAM_SITE_URL}/deposit`, c.cta)}</p>${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${c.amountLabel}: ${money(input.amount)}\n${c.reasonLabel}: ${reason}\n\n${c.line2}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (f) Investment activated — TRILINGUAL
// NOTE on `rate`: it is the 60-day TOTAL target rate (callers pass
// Math.round(totalProfitRate * 100)). New tiers (2026-12-04): Starter 30%/mo
// = 60% over 60 days, Growth 40%/mo = 80%, Premium 50%/mo = 100%, Elite
// 60%/mo = 120%. Daily profit = monthly rate / 30. The copy below shows
// both the 60-day total and the monthly rate. Returns are EXPECTED / TARGET,
// never guaranteed.
// ---------------------------------------------------------------------------
export const investmentActivatedEmail = (input: {
  name: string
  amount: number
  tierName: string
  rate: number
  dailyProfit: number
  totalProfit: number
  unlockDate: Date | string
  lang?: EmailLang
}): BuiltEmail => {
  const lang = input.lang || "en"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; line2: string }> = {
    en: {
      subject: `Investment activated — ${money(input.amount)} in ${input.tierName}`,
      heading: "Your investment is active",
      line1: `Your investment of ${money(input.amount)} is now active in the ${input.tierName} tier (${input.rate}% target over 60 days — ${input.rate / 2}% per month). Daily profit is credited every day.`,
      line2: "Your capital stays locked for 60 days and returns to your wallet on the unlock date below. Daily profit can be withdrawn as it lands.",
    },
    ar: {
      subject: `تم تفعيل الاستثمار — ${money(input.amount)} في فئة ${input.tierName}`,
      heading: "استثمارك نشط الآن",
      line1: `استثمارك بمبلغ ${money(input.amount)} أصبح نشطًا في فئة ${input.tierName} (هدف ${input.rate}٪ خلال 60 يومًا — ${input.rate / 2}٪ شهريًا). الربح اليومي يُضاف كل يوم.`,
      line2: "يبقى رأس مالك مقفلًا لمدة 60 يومًا ويعود إلى محفظتك في تاريخ التحرير أدناه. ويمكن سحب الربح اليومي عند وصوله.",
    },
    ur: {
      subject: `سرمایہ کاری فعال — ${money(input.amount)}، ${input.tierName} ٹیئر`,
      heading: "آپ کی سرمایہ کاری فعال ہے",
      line1: `آپ کی ${money(input.amount)} سرمایہ کاری اب ${input.tierName} ٹیئر میں فعال ہے (${input.rate}٪ ہدف 60 دن میں — ${input.rate / 2}٪ ماہانہ)۔ روزانہ منافع ہر دن جمع ہوتا ہے۔`,
      line2: "آپ کا سرمایہ 60 دن کے لیے بند رہتا ہے اور نیچے دی گئی تاریخ کو آپ کے والیٹ میں واپس آ جائے گا۔ روزانہ منافع آتے ہی نکالا جا سکتا ہے۔",
    },
  }
  const c = copy[lang]
  const rows: Array<[string, string]> = [
    [lang === "en" ? "Amount invested" : lang === "ar" ? "المبلغ المستثمر" : "لگائی گئی رقم", money(input.amount)],
    [lang === "en" ? "Tier" : lang === "ar" ? "الفئة" : "ٹیئر", `${input.tierName} — ${input.rate}%`],
    [lang === "en" ? "Daily profit" : lang === "ar" ? "الربح اليومي" : "روزانہ منافع", money(input.dailyProfit)],
    [lang === "en" ? "Total profit (target)" : lang === "ar" ? "إجمالي الربح (المستهدف)" : "کل منافع (ہدف)", money(input.totalProfit)],
    [lang === "en" ? "Capital unlocks" : lang === "ar" ? "تحرير رأس المال" : "سرمایہ آزاد", fmtEmailDate(input.unlockDate)],
  ]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}${detailsTable(rows)}${p(c.line2)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${c.line2}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (g) Tier upgrade — EN
// ---------------------------------------------------------------------------
export const tierUpgradeEmail = (input: { name: string; newTier: string; rate: number; amount: number; dailyProfit: number }): BuiltEmail => {
  // `rate` is the 60-day TOTAL target rate (see note on investmentActivatedEmail).
  return baseLayout({
    lang: "en",
    title: `You reached ${input.newTier} — ${input.rate}% target over 60 days`,
    preheader: `Your new investment moved you up to the ${input.newTier} tier.`,
    heading: `You reached ${input.newTier}`,
    bodyHtml: `${p(GREETINGS.en(input.name))}${p(`Your latest investment of ${money(input.amount)} moved you up to the <strong>${input.newTier}</strong> tier — a ${input.rate}% target over 60 days (${input.rate / 2}% per month), ${money(input.dailyProfit)} per day on this investment.`)}${detailsTable([["New tier", `${input.newTier} — ${input.rate}%`], ["This investment", money(input.amount)], ["Daily profit", money(input.dailyProfit)]])}${p("Bigger capital means a bigger target return. The next tier up is always one investment away — targets are not guaranteed.")}${signoff("en")}`,
    bodyText: `${GREETINGS.en(input.name)}\n\nYour latest investment of ${money(input.amount)} moved you up to the ${input.newTier} tier — a ${input.rate}% target over 60 days (${input.rate / 2}% per month), ${money(input.dailyProfit)} per day on this investment.\n\nBigger capital means a bigger target return. Targets are not guaranteed.\n\n${SIGNOFFS.en}`,
  })
}

// ---------------------------------------------------------------------------
// (h) Withdrawal requested — EN
// ---------------------------------------------------------------------------
export const withdrawalRequestedEmail = (input: { name: string; amount: number }): BuiltEmail => {
  return baseLayout({
    lang: "en",
    title: `Withdrawal requested — ${money(input.amount)}`,
    preheader: "We received your withdrawal request. It is pending admin approval.",
    heading: "Withdrawal requested",
    bodyHtml: `${p(GREETINGS.en(input.name))}${p(`We received your withdrawal request for ${money(input.amount)}. It is now pending admin approval — you will get another email once it is paid or if anything is needed from you.`)}${detailsTable([["Amount", money(input.amount)], ["Status", "Pending approval"]])}${signoff("en")}`,
    bodyText: `${GREETINGS.en(input.name)}\n\nWe received your withdrawal request for ${money(input.amount)}. It is now pending admin approval.\n\n${SIGNOFFS.en}`,
  })
}

// ---------------------------------------------------------------------------
// (i) Withdrawal approved / paid — TRILINGUAL
// ---------------------------------------------------------------------------
export const withdrawalApprovedEmail = (input: { name: string; amount: number; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; line2: string }> = {
    en: {
      subject: `Withdrawal paid — ${money(input.amount)} sent`,
      heading: "Withdrawal paid",
      line1: `Your withdrawal of ${money(input.amount)} has been approved and paid to your wallet. Please allow a short time for the transfer to arrive.`,
      line2: "Your daily profit keeps building every day — you can withdraw again whenever you like.",
    },
    ar: {
      subject: `تم دفع السحب — ${money(input.amount)} أُرسلت`,
      heading: "تم دفع السحب",
      line1: `تمت الموافقة على سحبك بمبلغ ${money(input.amount)} ودفعه إلى محفظتك. يُرجى إتاحة وقت قصير لوصول التحويل.`,
      line2: "ربحك اليومي يستمر في التراكم كل يوم — ويمكنك السحب مجددًا متى شئت.",
    },
    ur: {
      subject: `نکاسی ادا — ${money(input.amount)} بھیج دی گئی`,
      heading: "نکاسی ادا کر دی گئی",
      line1: `آپ کی ${money(input.amount)} نکاسی منظور کر کے آپ کے والیٹ میں ادا کر دی گئی ہے۔ منتقلی پہنچنے کے لیے تھوڑا وقت دیں۔`,
      line2: "آپ کا روزانہ منافع ہر دن بڑھتا رہتا ہے — آپ جب چاہیں دوبارہ نکال سکتے ہیں۔",
    },
  }
  const c = copy[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}${detailsTable([["Amount", money(input.amount)], ["Status", lang === "en" ? "Paid" : lang === "ar" ? "تم الدفع" : "ادا کر دی گئی"]])}${p(c.line2)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\nAmount: ${money(input.amount)}\n\n${c.line2}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (j) Withdrawal rejected — EN
// ---------------------------------------------------------------------------
export const withdrawalRejectedEmail = (input: { name: string; amount: number; reason?: string }): BuiltEmail => {
  const reason = input.reason || "The request could not be verified."
  return baseLayout({
    lang: "en",
    title: `Withdrawal not approved — ${money(input.amount)}`,
    preheader: "Your withdrawal request could not be approved. See the reason below.",
    heading: "Withdrawal not approved",
    bodyHtml: `${p(GREETINGS.en(input.name))}${p(`Your withdrawal request for ${money(input.amount)} could not be approved.`)}${detailsTable([["Amount", money(input.amount)], ["Reason", reason]])}${p("Your funds remain in your wallet. Please check the request details and try again, or contact support if you believe this is a mistake.")}${signoff("en")}`,
    bodyText: `${GREETINGS.en(input.name)}\n\nYour withdrawal request for ${money(input.amount)} could not be approved.\n\nReason: ${reason}\n\nYour funds remain in your wallet.\n\n${SIGNOFFS.en}`,
  })
}

// ---------------------------------------------------------------------------
// (k) Referral joined — EN
// ---------------------------------------------------------------------------
export const referralJoinedEmail = (input: { name: string; referredName: string }): BuiltEmail => {
  return baseLayout({
    lang: "en",
    title: `${input.referredName} joined with your link`,
    preheader: "Someone signed up with your referral link.",
    heading: "New referral joined",
    bodyHtml: `${p(GREETINGS.en(input.name))}${p(`<strong>${input.referredName}</strong> just signed up with your referral link. When they activate an investment, you earn 5% of their daily profit (level 1) — credited daily, automatically.`)}${p("Share your link again to grow your team: level 2 earns 2% and level 3 earns 1% of profit.")}${signoff("en")}`,
    bodyText: `${GREETINGS.en(input.name)}\n\n${input.referredName} just signed up with your referral link. When they activate an investment, you earn 5% of their daily profit (level 1) — credited daily, automatically.\n\n${SIGNOFFS.en}`,
  })
}

// ---------------------------------------------------------------------------
// (k2) Referral activated an investment — TRILINGUAL (2026-12-14: referrer
// must know earnings start; sent to each upline level with its own %)
// ---------------------------------------------------------------------------
export const referralInvestmentActivatedEmail = (input: {
  name: string
  referredName: string
  amount: number
  level: number
  percent: number
  expectedDailyEarning: number
  lang?: EmailLang
}): BuiltEmail => {
  const lang = input.lang || "en"
  const daily = money(input.expectedDailyEarning)
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string; line2: string; cta: string; labels: [string, string, string] }> = {
    en: {
      subject: `${input.referredName} activated a ${money(input.amount)} investment — you now earn ${input.percent}% of their daily profit`,
      heading: "Your referral is now earning for you",
      line1: `${input.referredName} just activated an investment of ${money(input.amount)}. As their level ${input.level} referrer, you earn ${input.percent}% of their daily profit — about ${daily} per day at the expected target rate, credited to your earning wallet automatically every day.`,
      line2: "No action needed. Keep sharing your link to grow your team: level 1 earns 5%, level 2 earns 2% and level 3 earns 1% of profit.",
      cta: "View my referrals",
      labels: ["Investment amount", "Your share", "Expected earning"],
    },
    ar: {
      subject: `فعّل ${input.referredName} استثمارًا بمبلغ ${money(input.amount)} — تكسب الآن ${input.percent}% من ربحه اليومي`,
      heading: "إحالتك بدأت تدرّ عليك دخلًا",
      line1: `فعّل ${input.referredName} للتو استثمارًا بمبلغ ${money(input.amount)}. وبصفتك المُحيل في المستوى ${input.level}، تكسب ${input.percent}% من ربحه اليومي — حوالي ${daily} يوميًا بالمعدل المستهدف المتوقع، يُضاف إلى محفظة أرباحك تلقائيًا كل يوم.`,
      line2: "لا حاجة لأي إجراء. واصل مشاركة رابطك لتنمية فريقك: المستوى 1 يكسب 5% والمستوى 2 يكسب 2% والمستوى 3 يكسب 1% من الربح.",
      cta: "عرض إحالاتي",
      labels: ["مبلغ الاستثمار", "حصتك", "الكسب المتوقع"],
    },
    ur: {
      subject: `${input.referredName} نے ${money(input.amount)} کی سرمایہ کاری فعال کی — اب آپ کو ان کے روزانہ منافع کا ${input.percent}% ملے گا`,
      heading: "آپ کا ریفرل اب آپ کے لیے کما رہا ہے",
      line1: `${input.referredName} نے ابھی ${money(input.amount)} کی سرمایہ کاری فعال کی ہے۔ لیول ${input.level} ریفرر کے طور پر آپ کو ان کے روزانہ منافع کا ${input.percent}% ملے گا — متوقع ہدف شرح پر تقریباً ${daily} روزانہ، جو ہر دن خودکار طور پر آپ کے ارننگ والیٹ میں آ جائے گا۔`,
      line2: "کوئی کارروائی درکار نہیں۔ اپنی ٹیم بڑھانے کے لیے لنک شیئر کرتے رہیں: لیول 1 کو منافع کا 5%، لیول 2 کو 2% اور لیول 3 کو 1% ملتا ہے۔",
      cta: "میرے ریفرلز دیکھیں",
      labels: ["سرمایہ کاری کی رقم", "آپ کا حصہ", "متوقع کمائی"],
    },
  }
  const c = copy[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(esc(GREETINGS[lang](input.name)))}${p(esc(c.line1))}${detailsTable([[c.labels[0], money(input.amount)], [c.labels[1], `${input.percent}% (level ${input.level})`], [c.labels[2], `${daily} / day`]])}${p(c.line2)}<p style="text-align:center;">${button(`${ZAMZAM_SITE_URL}/referrals`, c.cta)}</p>${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${c.line2}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (l) Referral earnings — weekly digest, batched (never per-transaction) — EN
// ---------------------------------------------------------------------------
export const referralEarningsEmail = (input: { name: string; weekTotal: number; level1: number; level2: number; level3: number }): BuiltEmail => {
  return baseLayout({
    lang: "en",
    title: `Referral earnings this week — ${money(input.weekTotal)}`,
    preheader: "Your weekly referral earnings summary.",
    heading: "Your referral earnings this week",
    bodyHtml: `${p(GREETINGS.en(input.name))}${p(`You earned <strong>${money(input.weekTotal)}</strong> in referral bonuses this week — a share of your referrals' profit, credited daily with their profit.`)}${detailsTable([["Level 1 (5%)", money(input.level1)], ["Level 2 (2%)", money(input.level2)], ["Level 3 (1%)", money(input.level3)], ["Total this week", money(input.weekTotal)]])}${p("Bonuses land in your earning wallet and are withdrawable under the same rules as daily profit. Keep sharing your link to grow the team.")}${signoff("en")}`,
    bodyText: `${GREETINGS.en(input.name)}\n\nYou earned ${money(input.weekTotal)} in referral bonuses this week.\n\nLevel 1 (5%): ${money(input.level1)}\nLevel 2 (2%): ${money(input.level2)}\nLevel 3 (1%): ${money(input.level3)}\n\n${SIGNOFFS.en}`,
  })
}

// ---------------------------------------------------------------------------
// (m) Weekly profit summary — TRILINGUAL
// ---------------------------------------------------------------------------
export const weeklySummaryEmail = (input: {
  name: string
  invested: number
  earnedWeek: number
  totalEarned: number
  daysLeft: number
  nextTierName?: string | null
  nextTierGap?: number
  lang?: EmailLang
}): BuiltEmail => {
  const lang = input.lang || "en"
  const gapLine =
    input.nextTierName && input.nextTierGap
      ? lang === "en"
        ? `Invest ${money(input.nextTierGap)} more to reach ${input.nextTierName}.`
        : lang === "ar"
          ? `استثمر ${money(input.nextTierGap)} إضافية لتصل إلى ${input.nextTierName}.`
          : `${input.nextTierName} تک پہنچنے کے لیے ${money(input.nextTierGap)} مزید لگائیں۔`
      : lang === "en"
        ? "You are already in the top tier — Elite (60% per month)."
        : lang === "ar"
          ? "أنت في أعلى فئة بالفعل — النخبة (60٪ شهريًا)."
          : "آپ پہلے ہی سب سے اوپر والے ٹیئر میں ہیں — ایلیٹ (60٪ ماہانہ)۔"
  const copy: Record<EmailLang, { subject: string; heading: string; line1: string }> = {
    en: {
      subject: `Your week at Zamzam Invest — ${money(input.earnedWeek)} earned`,
      heading: "Your weekly profit summary",
      line1: `Here is how your investment did this week. Daily profit is credited every day toward your tier's target — targets are not guaranteed.`,
    },
    ar: {
      subject: `أسبوعك في زمزم إنفست — ربحت ${money(input.earnedWeek)}`,
      heading: "ملخص أرباحك الأسبوعي",
      line1: "إليك أداء استثمارك هذا الأسبوع. الربح اليومي يُضاف كل يوم نحو هدف فئتك — الأهداف ليست مضمونة.",
    },
    ur: {
      subject: `زمزم انویسٹ میں آپ کا ہفتہ — ${money(input.earnedWeek)} کمایا`,
      heading: "آپ کا ہفتہ وار منافع خلاصہ",
      line1: "آپ کی سرمایہ کاری کا اس ہفتے کا حال یہ ہے۔ روزانہ منافع ہر دن آپ کے ٹیئر کے ہدف کی طرف جمع ہوتا ہے — اہداف کی ضمانت نہیں۔",
    },
  }
  const c = copy[lang]
  const labels: Record<EmailLang, [string, string, string, string, string]> = {
    en: ["Invested", "Earned this week", "Total earned", "Days left", "Next tier"],
    ar: ["المستثمر", "ربح هذا الأسبوع", "إجمالي الربح", "الأيام المتبقية", "الفئة التالية"],
    ur: ["لگائی گئی رقم", "اس ہفتے کمایا", "کل منافع", "باقی دن", "اگلا ٹیئر"],
  }
  const L = labels[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.line1,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.line1)}${detailsTable([[L[0], money(input.invested)], [L[1], money(input.earnedWeek)], [L[2], money(input.totalEarned)], [L[3], String(input.daysLeft)]])}${p(gapLine)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.line1}\n\n${L[0]}: ${money(input.invested)}\n${L[1]}: ${money(input.earnedWeek)}\n${L[2]}: ${money(input.totalEarned)}\n${L[3]}: ${input.daysLeft}\n\n${gapLine}\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// (n) Day-60 capital unlocked / cycle complete — EN
// ---------------------------------------------------------------------------
export const capitalUnlockedEmail = (input: { name: string; amount: number; totalProfit: number; totalReturn: number }): BuiltEmail => {
  return baseLayout({
    lang: "en",
    title: `Cycle complete — ${money(input.amount)} capital unlocked`,
    preheader: "Your 60-day cycle is complete. Your capital is back in your wallet.",
    heading: "Cycle complete — capital unlocked",
    bodyHtml: `${p(GREETINGS.en(input.name))}${p(`Your 60-day cycle is complete. Your capital of ${money(input.amount)} is back in your wallet, plus ${money(input.totalProfit)} profit — ${money(input.totalReturn)} in total.`)}${detailsTable([["Capital returned", money(input.amount)], ["Profit earned", money(input.totalProfit)], ["Total received", money(input.totalReturn)]])}${p("Ready for the next cycle? Reinvest any amount from 100 to 1,000,000 USDT — and remember, bigger capital means a bigger target return, up to 60% per month (120% over 60 days). Targets are not guaranteed.")}<p style="text-align:center;">${button(`${ZAMZAM_SITE_URL}/invest`, "Reinvest now")}</p>${signoff("en")}`,
    bodyText: `${GREETINGS.en(input.name)}\n\nYour 60-day cycle is complete. Your capital of ${money(input.amount)} is back in your wallet, plus ${money(input.totalProfit)} profit — ${money(input.totalReturn)} in total.\n\nReady for the next cycle? Reinvest any amount from 100 to 1,000,000 USDT.\n\n${SIGNOFFS.en}`,
  })
}

// ---------------------------------------------------------------------------
// (o) Admin replied to your chat — EN
// ---------------------------------------------------------------------------
export const adminChatReplyEmail = (input: { name: string; preview: string }): BuiltEmail => {
  return baseLayout({
    lang: "en",
    title: "Admin replied to your chat",
    preheader: "An admin replied to your Investment Assistant chat.",
    heading: "Admin replied to your chat",
    bodyHtml: `${p(GREETINGS.en(input.name))}${p("An admin replied to your message in the Investment Assistant chat:")}<p style="margin:0 0 12px;padding:14px 16px;background-color:#f7f5f0;border-left:3px solid #C9A227;font-size:15px;line-height:1.7;color:#374151;">${input.preview}</p>${p("Open your dashboard to read the full reply and continue the conversation.")}<p style="text-align:center;">${button(`${ZAMZAM_SITE_URL}/dashboard`, "Open dashboard")}</p>${signoff("en")}`,
    bodyText: `${GREETINGS.en(input.name)}\n\nAn admin replied to your message in the Investment Assistant chat:\n\n"${input.preview}"\n\nOpen your dashboard to read the full reply.\n\n${SIGNOFFS.en}`,
  })
}

// ---------------------------------------------------------------------------
// Admin announcements / campaigns (marketing — with unsubscribe note)
// ---------------------------------------------------------------------------
export const announcementEmail = (input: { name: string; title: string; body: string; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  return baseLayout({
    lang,
    title: input.title,
    preheader: input.body.slice(0, 120),
    heading: input.title,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${input.body
      .split("\n")
      .filter(Boolean)
      .map((line) => p(line))
      .join("")}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${input.body}\n\n${SIGNOFFS[lang]}`,
    marketing: true,
  })
}

// ---------------------------------------------------------------------------
// Account banned / unbanned (owner request 2026-12-20: banned user cannot
// open support chat, so the email + login message must carry the support
// address). Trilingual, reason shown when the admin gave one.
// ---------------------------------------------------------------------------
const BAN_COPY: Record<EmailLang, { subject: string; heading: string; body: string; reasonLabel: string; appeal: string }> = {
  en: {
    subject: "Your Zamzam Invest account has been banned",
    heading: "Your account has been banned",
    body: "Your Zamzam Invest account has been banned by our team, so you can no longer log in.",
    reasonLabel: "Reason",
    appeal: `If you believe this is a mistake, or you want to explain your side, email us at ${ZAMZAM_SUPPORT_EMAIL} from this email address and we will review your case.`,
  },
  ur: {
    subject: "آپ کا زمزم انویسٹ اکاؤنٹ بند کر دیا گیا ہے",
    heading: "آپ کا اکاؤنٹ بند کر دیا گیا ہے",
    body: "ہماری ٹیم نے آپ کا زمزم انویسٹ اکاؤنٹ بند کر دیا ہے، اس لیے اب آپ لاگ ان نہیں کر سکتے۔",
    reasonLabel: "وجہ",
    appeal: `اگر آپ سمجھتے ہیں کہ یہ غلطی ہے، یا آپ اپنی بات بتانا چاہتے ہیں، تو اسی ای میل سے ${ZAMZAM_SUPPORT_EMAIL} پر ہمیں لکھیں، ہم آپ کا معاملہ دوبارہ دیکھیں گے۔`,
  },
  ar: {
    subject: "تم حظر حسابك في زمزم إنفست",
    heading: "تم حظر حسابك",
    body: "قام فريقنا بحظر حسابك في زمزم إنفست، لذلك لم يعد بإمكانك تسجيل الدخول.",
    reasonLabel: "السبب",
    appeal: `إذا كنت تعتقد أن هذا خطأ، أو تريد شرح موقفك، راسلنا من هذا البريد على ${ZAMZAM_SUPPORT_EMAIL} وسنراجع حالتك.`,
  },
}

export const accountBannedEmail = (input: { name: string; reason?: string; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  const c = BAN_COPY[lang]
  const reason = (input.reason || "").trim()
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.body,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.body)}${reason ? detailsTable([[c.reasonLabel, esc(reason)]]) : ""}${p(c.appeal)}${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.body}${reason ? `\n\n${c.reasonLabel}: ${reason}` : ""}\n\n${c.appeal}\n\n${SIGNOFFS[lang]}`,
  })
}

const UNBAN_COPY: Record<EmailLang, { subject: string; heading: string; body: string; cta: string }> = {
  en: {
    subject: "Your Zamzam Invest account is active again",
    heading: "Your account is active again",
    body: "Good news: the ban on your Zamzam Invest account has been removed. You can log in again as normal.",
    cta: "Log in",
  },
  ur: {
    subject: "آپ کا زمزم انویسٹ اکاؤنٹ دوبارہ فعال ہو گیا ہے",
    heading: "آپ کا اکاؤنٹ دوبارہ فعال ہو گیا ہے",
    body: "اچھی خبر: آپ کے زمزم انویسٹ اکاؤنٹ سے پابندی ہٹا دی گئی ہے۔ اب آپ معمول کے مطابق دوبارہ لاگ ان کر سکتے ہیں۔",
    cta: "لاگ ان کریں",
  },
  ar: {
    subject: "حسابك في زمزم إنفست نشط من جديد",
    heading: "حسابك نشط من جديد",
    body: "خبر سار: تم رفع الحظر عن حسابك في زمزم إنفست. يمكنك الآن تسجيل الدخول من جديد كالمعتاد.",
    cta: "تسجيل الدخول",
  },
}

export const accountUnbannedEmail = (input: { name: string; lang?: EmailLang }): BuiltEmail => {
  const lang = input.lang || "en"
  const c = UNBAN_COPY[lang]
  return baseLayout({
    lang,
    title: c.subject,
    preheader: c.body,
    heading: c.heading,
    bodyHtml: `${p(GREETINGS[lang](input.name))}${p(c.body)}<p style="text-align:center;">${button(`${ZAMZAM_SITE_URL}/login`, c.cta)}</p>${signoff(lang)}`,
    bodyText: `${GREETINGS[lang](input.name)}\n\n${c.body}\n\n${ZAMZAM_SITE_URL}/login\n\n${SIGNOFFS[lang]}`,
  })
}

// ---------------------------------------------------------------------------
// Admin inbox reply / compose (owner request 2026-12-22: no plain one-line
// mail to users — every admin reply/send uses the branded template)
// ---------------------------------------------------------------------------
export const adminInboxReplyEmail = (input: {
  subject: string
  message: string
  recipientName?: string
  isReply?: boolean
}): BuiltEmail => {
  const message = input.message.trim()
  const name = (input.recipientName || "").trim()
  const greeting = name ? `Hello ${name},` : "Hello,"
  // Admins often type their own greeting/sign-off; do not duplicate them.
  const hasGreeting = /^(hello|hi|dear|salam|assalam|مرحبًا|سلام)\b/i.test(message)
  const hasSignoff = /(best regards|kind regards|regards|thank you|thanks|zamzam invest team)[\s\S]{0,80}$/i.test(message)
  const paragraphs = message
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => p(esc(para).replace(/\n/g, "<br>")))
    .join("")
  const helpLine = `If you need anything else, reply to this email or write to us at ${ZAMZAM_SUPPORT_EMAIL}.`
  return baseLayout({
    lang: "en",
    title: input.subject,
    preheader: message.replace(/\s+/g, " ").slice(0, 120),
    heading: input.isReply ? "Reply from Zamzam Invest" : "Message from Zamzam Invest",
    bodyHtml: `${hasGreeting ? "" : p(esc(greeting))}${paragraphs}${p(helpLine)}${hasSignoff ? "" : signoff("en")}`,
    bodyText: `${hasGreeting ? "" : `${greeting}\n\n`}${message}\n\n${helpLine}${hasSignoff ? "" : `\n\n${SIGNOFFS.en}`}`,
  })
}

// ---------------------------------------------------------------------------
// Registry for the admin template picker (id → label + kind)
// ---------------------------------------------------------------------------
export const ZAMZAM_EMAIL_TEMPLATES: Array<{
  id: string
  label: string
  kind: "transactional" | "marketing"
  description: string
}> = [
  { id: "welcome", label: "Welcome + email verification", kind: "transactional", description: "Sent at signup. Trilingual." },
  { id: "password_reset", label: "Password reset", kind: "transactional", description: "Forgot-password link. Trilingual." },
  { id: "login_code", label: "Login code (OTP)", kind: "transactional", description: "6-digit sign-in code, 10 minutes. Trilingual." },
  { id: "email_change", label: "Email change — confirm new address", kind: "transactional", description: "Verify link to the new address. Trilingual." },
  { id: "email_changed", label: "Email changed — notice to old address", kind: "transactional", description: "Security notice after an email change. Trilingual." },
  { id: "deposit_received", label: "Deposit received", kind: "transactional", description: "Proof submitted, under review. Trilingual." },
  { id: "deposit_approved", label: "Deposit approved", kind: "transactional", description: "Funds in wallet. Trilingual." },
  { id: "deposit_rejected", label: "Deposit rejected", kind: "transactional", description: "With the rejection reason. Trilingual." },
  { id: "investment_activated", label: "Investment activated", kind: "transactional", description: "Amount, tier, daily profit, unlock date. Trilingual." },
  { id: "tier_upgrade", label: "Tier upgrade", kind: "transactional", description: "New investment reached a higher tier." },
  { id: "withdrawal_requested", label: "Withdrawal requested", kind: "transactional", description: "Pending admin approval." },
  { id: "withdrawal_approved", label: "Withdrawal approved / paid", kind: "transactional", description: "Funds sent. Trilingual." },
  { id: "withdrawal_rejected", label: "Withdrawal rejected", kind: "transactional", description: "With the rejection reason." },
  { id: "referral_joined", label: "Referral joined", kind: "transactional", description: "Someone signed up with their link." },
  { id: "referral_investment_activated", label: "Referral activated investment", kind: "transactional", description: "Upline told earnings start, with their level %. Trilingual." },
  { id: "referral_earnings", label: "Referral earnings (weekly digest)", kind: "transactional", description: "Batched weekly — never per transaction." },
  { id: "weekly_summary", label: "Weekly profit summary", kind: "transactional", description: "Invested, earned, days left, next-tier gap. Trilingual." },
  { id: "capital_unlocked", label: "Day-60 capital unlocked", kind: "transactional", description: "Cycle complete + reinvest invitation." },
  { id: "admin_chat_reply", label: "Admin chat reply", kind: "transactional", description: "Admin replied in the assistant chat." },
  { id: "admin_inbox_reply", label: "Admin inbox reply / send", kind: "transactional", description: "Branded template for admin reply and compose from support@ / info@." },
  { id: "announcement", label: "Announcement (marketing)", kind: "marketing", description: "Admin broadcast with unsubscribe note." },
  { id: "account_banned", label: "Account banned", kind: "transactional", description: "Ban notice with reason + support email. Trilingual." },
  { id: "account_unbanned", label: "Account unbanned", kind: "transactional", description: "Ban removed, can log in again. Trilingual." },
]
