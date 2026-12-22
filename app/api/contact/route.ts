/**
 * POST /api/contact — public contact form (guest-safe).
 *
 * Owner 2026-12-22: guest submit failed with Firestore
 * "Missing or insufficient permissions" because the browser wrote
 * directly to `contactMessages` and rules deny unauthenticated writes.
 * Now the server (Admin SDK) saves the message, mirrors it into the
 * admin Receiving inbox (`admin_inbox`, addressed to support@) so it
 * shows beside received email, and alerts ADMIN_EMAIL.
 */
import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { sendZamzamEmail } from "@/lib/email"

export const runtime = "nodejs"

const TOPICS = [
  "General question",
  "Deposit help",
  "Investment question",
  "Withdrawal help",
  "Citizenship consultation",
  "Other",
]

const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    // Honeypot: bots fill hidden fields; humans never see it.
    if (String(body?.website || "").trim()) return NextResponse.json({ ok: true })

    const name = String(body?.name || "").trim().slice(0, 100)
    const email = String(body?.email || "").trim().toLowerCase().slice(0, 254)
    const topic = TOPICS.includes(String(body?.topic)) ? String(body.topic) : "General question"
    const message = String(body?.message || "").trim().slice(0, 3000)
    const language = ["en", "ur", "ar"].includes(String(body?.language)) ? String(body.language) : "en"

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 3) {
      return NextResponse.json(
        { error: "Please add your name, a valid email and your message." },
        { status: 400 },
      )
    }

    const { db } = ensureAdminInitialized()

    // Light spam guard: max 5 messages per email per hour.
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000)
    const recent = await db
      .collection("contactMessages")
      .where("email", "==", email)
      .where("createdAt", ">=", hourAgo)
      .limit(5)
      .get()
      .catch(() => null)
    if (recent && recent.size >= 5) {
      return NextResponse.json(
        { error: "Too many messages from this email. Please email support@zamzaminvest.com directly." },
        { status: 429 },
      )
    }

    const ref = await db.collection("contactMessages").add({
      name,
      email,
      topic,
      message,
      status: "new",
      createdAt: FieldValue.serverTimestamp(),
    })

    // Mirror into the admin Receiving inbox so every incoming message
    // (real email + contact form) is in one place.
    await db
      .collection("admin_inbox")
      .doc(`contact-${ref.id}`)
      .set({
        emailId: `contact-${ref.id}`,
        source: "contact-form",
        from: `${name} <${email}>`,
        to: ["support@zamzaminvest.com"],
        subject: `[${topic}] Contact form message from ${name}`,
        text: message,
        html: "",
        messageId: "",
        attachments: [],
        read: false,
        repliedAt: null,
        receivedAt: FieldValue.serverTimestamp(),
      })
      .catch((e: any) => console.error("[CONTACT] inbox mirror failed", e?.message))

    // Admin alert (ADMIN_EMAIL first, allowlist only as fallback).
    const alertEnv = process.env.ADMIN_EMAIL?.trim() ? process.env.ADMIN_EMAIL : process.env.ADMIN_EMAILS || ""
    const admins = alertEnv.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)
    for (const to of admins) {
      await sendZamzamEmail({
        to,
        email: {
          subject: `New contact message (${topic}): ${name}`,
          html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
            <h2 style="margin:0 0 12px">New contact form message</h2>
            <p><b>${escapeHtml(name)}</b> (${escapeHtml(email)}) — ${escapeHtml(topic)}</p>
            <p style="white-space:pre-wrap">${escapeHtml(message)}</p>
            <p><a href="https://www.zamzaminvest.com/admin/emails">Open admin inbox</a></p>
          </div>`,
          text: `New contact form message\n${name} (${email}) - ${topic}\n\n${message}\n\nAdmin inbox: https://www.zamzaminvest.com/admin/emails`,
        },
        templateId: "admin-contact-alert",
      }).catch(() => {})
    }

    // Confirmation email to the sender, from support@ (owner 2026-12-22):
    // "your message reached us, the team will reply soon."
    const confirmCopy = {
      en: {
        subject: "We received your message - Zamzam Invest",
        title: "We received your message",
        body: `Thank you, ${name}. Your message has reached the Zamzam Invest team. We will reply to this email address soon.`,
        extra: "If you need anything else, write to us at support@zamzaminvest.com.",
        yourMessage: "Your message",
      },
      ur: {
        subject: "آپ کا پیغام ہمیں مل گیا ہے - زمزم انویسٹ",
        title: "آپ کا پیغام ہمیں مل گیا ہے",
        body: `شکریہ، ${name}۔ آپ کا پیغام زمزم انویسٹ ٹیم تک پہنچ گیا ہے۔ ہم جلد اسی ای میل پر جواب دیں گے۔`,
        extra: "مزید کسی مدد کے لیے ہمیں support@zamzaminvest.com پر لکھیں۔",
        yourMessage: "آپ کا پیغام",
      },
      ar: {
        subject: "استلمنا رسالتك - زمزم إنفست",
        title: "استلمنا رسالتك",
        body: `شكرًا لك، ${name}. وصلت رسالتك إلى فريق زمزم إنفست. سنرد على هذا البريد قريبًا.`,
        extra: "إذا احتجت إلى أي شيء آخر، راسلنا على support@zamzaminvest.com.",
        yourMessage: "رسالتك",
      },
    }[language as "en" | "ur" | "ar"]
    await sendZamzamEmail({
      to: email,
      from: "Zamzam Invest <support@zamzaminvest.com>",
      email: {
        subject: confirmCopy.subject,
        html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111" dir="${language === "en" ? "ltr" : "rtl"}">
          <h2 style="margin:0 0 12px">${escapeHtml(confirmCopy.title)}</h2>
          <p>${escapeHtml(confirmCopy.body)}</p>
          <p>${escapeHtml(confirmCopy.extra)}</p>
          <p style="margin-top:20px;color:#555"><b>${escapeHtml(confirmCopy.yourMessage)} (${escapeHtml(topic)}):</b></p>
          <p style="white-space:pre-wrap;color:#555">${escapeHtml(message)}</p>
        </div>`,
        text: `${confirmCopy.title}\n\n${confirmCopy.body}\n${confirmCopy.extra}\n\n${confirmCopy.yourMessage} (${topic}):\n${message}`,
      },
      templateId: "contact-confirmation",
    }).catch(() => {})

    return NextResponse.json({ ok: true })
  } catch (error: any) {
    console.error("[CONTACT]", error?.message || error)
    return NextResponse.json(
      { error: "Could not send your message. Please email support@zamzaminvest.com directly." },
      { status: 500 },
    )
  }
}
