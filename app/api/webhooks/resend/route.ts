/**
 * Resend inbound webhook (owner request 2026-12-20: support@ and info@
 * must receive mail, visible in admin panel).
 *
 * Resend sends `email.received` with metadata only; the body is fetched
 * via the Receiving API and stored in Firestore `admin_inbox/{email_id}`
 * (idempotent doc id = Resend email id, retries overwrite same doc).
 * Signature: Svix headers verified when RESEND_WEBHOOK_SECRET is set.
 * Until the owner sets it in Vercel, events are accepted but logged —
 * set the secret as soon as the webhook is created in Resend.
 */
import { NextRequest, NextResponse } from "next/server"
import { createHmac, timingSafeEqual } from "crypto"
import { Resend } from "resend"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const verifySvix = (rawBody: string, headers: Headers, secret: string): boolean => {
  const id = headers.get("svix-id")
  const timestamp = headers.get("svix-timestamp")
  const signature = headers.get("svix-signature")
  if (!id || !timestamp || !signature) return false
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64")
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${rawBody}`).digest("base64")
  return signature.split(" ").some((part) => {
    const value = part.split(",")[1] || ""
    try {
      return timingSafeEqual(Buffer.from(value), Buffer.from(expected))
    } catch {
      return false
    }
  })
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text()
  const secret = process.env.RESEND_WEBHOOK_SECRET || ""
  if (secret && !verifySvix(rawBody, request.headers, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
  }
  if (!secret) console.warn("[RESEND_WEBHOOK] RESEND_WEBHOOK_SECRET not set, accepting unverified event")

  let event: any
  try {
    event = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }
  if (event?.type !== "email.received") {
    return NextResponse.json({ ok: true, ignored: event?.type || "unknown" })
  }

  const data = event.data || {}
  const emailId = String(data.email_id || "")
  if (!emailId) return NextResponse.json({ error: "Missing email_id" }, { status: 400 })

  // Fetch full body (webhook carries metadata only).
  let body: any = {}
  const apiKey = process.env.RESEND_API_KEY
  if (apiKey) {
    try {
      const resend = new Resend(apiKey)
      const { data: full } = await (resend.emails as any).receiving.get(emailId)
      body = full || {}
    } catch (error: any) {
      console.error("[RESEND_WEBHOOK] receiving.get failed", error?.message)
    }
  }

  const { db } = ensureAdminInitialized()
  await db.collection("admin_inbox").doc(emailId).set(
    {
      emailId,
      from: String(body.from || data.from || ""),
      to: (body.to || data.to || []).map(String),
      subject: String(body.subject || data.subject || "(no subject)"),
      text: String(body.text || ""),
      html: String(body.html || ""),
      messageId: String(body.message_id || data.message_id || ""),
      attachments: (data.attachments || []).map((a: any) => ({
        filename: String(a.filename || ""),
        contentType: String(a.content_type || ""),
      })),
      read: false,
      repliedAt: null,
      receivedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  )
  return NextResponse.json({ ok: true })
}
