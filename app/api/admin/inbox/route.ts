/**
 * Admin inbox API (owner request 2026-12-20): list received mail
 * (support@ / info@ via Resend inbound webhook -> admin_inbox),
 * mark read, reply, and compose new mail from support@ or info@.
 */
import { NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"
import { FieldValue } from "firebase-admin/firestore"

import { verifyAdmin } from "@/lib/admin-api-auth"
import { adminInboxReplyEmail } from "@/lib/email-templates"

export const runtime = "nodejs"

const SENDERS = ["support@zamzaminvest.com", "info@zamzaminvest.com"]

/** Display name from an inbox `from` value like `m khan <user@mail.com>`. */
const senderNameOf = (from: unknown): string => {
  const value = String(from || "").trim()
  const match = value.match(/^"?([^"<]+?)"?\s*</)
  return match ? match[1].trim() : ""
}

export async function GET(request: NextRequest) {
  try {
    const { db } = await verifyAdmin(request)
    const snap = await db.collection("admin_inbox").orderBy("receivedAt", "desc").limit(100).get()
    const emails = snap.docs.map((doc) => {
      const d = doc.data()
      return {
        id: doc.id,
        from: d.from || "",
        to: d.to || [],
        subject: d.subject || "",
        text: d.text || "",
        read: Boolean(d.read),
        repliedAt: d.repliedAt?.toDate?.()?.toISOString() || null,
        receivedAt: d.receivedAt?.toDate?.()?.toISOString() || null,
        attachments: d.attachments || [],
        source: d.source || "email",
      }
    })
    return NextResponse.json({ emails })
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Unauthorized" }, { status: 401 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { db } = await verifyAdmin(request)
    const body = await request.json().catch(() => ({}))
    const action = String(body.action || "")

    if (action === "mark-read") {
      await db.collection("admin_inbox").doc(String(body.id)).update({ read: true })
      return NextResponse.json({ ok: true })
    }

    if (action === "send") {
      const from = SENDERS.includes(String(body.from)) ? String(body.from) : SENDERS[0]
      const to = String(body.to || "").trim()
      const subject = String(body.subject || "").trim()
      const text = String(body.text || "").trim()
      if (!to || !subject || !text) {
        return NextResponse.json({ error: "To, subject and message are required" }, { status: 400 })
      }
      const apiKey = process.env.RESEND_API_KEY
      if (!apiKey) return NextResponse.json({ error: "RESEND_API_KEY not set" }, { status: 500 })
      // Branded template (owner 2026-12-22): header/logo/colors, greeting
      // with the original sender's name on replies, clean paragraphs,
      // support-email footer + website link, plain-text fallback.
      const replyRef = body.replyToId ? db.collection("admin_inbox").doc(String(body.replyToId)) : null
      const replySnap = replyRef ? await replyRef.get().catch(() => null) : null
      const built = adminInboxReplyEmail({
        subject,
        message: text,
        recipientName: senderNameOf(replySnap?.data()?.from),
        isReply: Boolean(replyRef),
      })
      const resend = new Resend(apiKey)
      const { data, error } = await resend.emails.send({
        from: `Zamzam Invest <${from}>`,
        replyTo: from,
        to,
        subject: built.subject,
        text: built.text,
        html: built.html,
      })
      if (error) return NextResponse.json({ error: error.message }, { status: 502 })
      if (replyRef) {
        await replyRef.update({ read: true, repliedAt: FieldValue.serverTimestamp() }).catch(() => {})
      }
      return NextResponse.json({ ok: true, id: data?.id })
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 })
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Unauthorized" }, { status: 401 })
  }
}
