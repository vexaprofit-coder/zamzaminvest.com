/**
 * POST /api/chat/request-human — user asks for a live person (handover).
 *
 * Auth: Bearer Firebase ID token of the USER themselves (uid from token,
 * never from the body). Server-side so the admin email alert can fire:
 * on the needsHuman false -> true transition only, one alert email goes
 * to ADMIN_EMAILS / ADMIN_EMAIL (owner 2026-12-20 — admin offline ho to
 * pata chale). Double-clicks / retries while needsHuman is already true
 * are no-ops: no duplicate messages, no duplicate email. A new request
 * after the admin resolves or closes is a new handover session (the
 * handoverCount increments) and alerts again.
 *
 * Posts the same two messages the client used to write directly: the
 * user's request + the assistant's connecting message, in the user's
 * language. Auto-replies pause until the admin resolves/closes.
 */
import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { sendAdminHandoverAlert } from "@/lib/admin-handover-alert"
import { ar, en, ur } from "@/lib/zamzam-i18n"

export const runtime = "nodejs"

export async function POST(req: Request) {
  try {
    const authorization = req.headers.get("authorization")
    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized - No token provided" }, { status: 401 })
    }
    const token = authorization.split("Bearer ")[1]
    const { auth: adminAuth, db } = ensureAdminInitialized()

    let decodedToken
    try {
      decodedToken = await adminAuth.verifyIdToken(token)
    } catch {
      return NextResponse.json({ error: "Unauthorized - Invalid token" }, { status: 401 })
    }
    const uid = decodedToken.uid

    const body = await req.json().catch(() => ({}))
    const language = ["en", "ur", "ar"].includes(String(body?.language)) ? String(body.language) : "en"
    const t = language === "ar" ? ar.chat : language === "ur" ? ur.chat : en.chat

    const userSnap = await db.collection("users").doc(uid).get()
    const userData = userSnap.data() || {}
    const userEmail = String(userData.email || decodedToken.email || "")
    const userName =
      String(userData.displayName || userData.firstName || "").trim() || userEmail.split("@")[0]

    const chatRef = db.collection("chats").doc(uid)
    const userMessageRef = db.collection("chatMessages").doc()
    const assistantMessageRef = db.collection("chatMessages").doc()

    // Transition guard inside the transaction: only the caller that flips
    // needsHuman false -> true writes messages and earns the alert.
    const { outcome, sessionKey } = await db.runTransaction(async (tx) => {
      const chatSnap = await tx.get(chatRef)
      const chat = chatSnap.data() || {}
      if (chat.status === "closed") {
        return { outcome: "closed" as const, sessionKey: "" }
      }
      if (chat.needsHuman === true) {
        return { outcome: "already" as const, sessionKey: "" }
      }
      const handoverCount = Number(chat.handoverCount || 0) + 1
      const sessionKey = `${uid}_${handoverCount}`
      tx.set(userMessageRef, {
        chatId: uid,
        userId: uid,
        sender: "user",
        text: t.humanRequest,
        createdAt: FieldValue.serverTimestamp(),
        readByUser: true,
        readByAdmin: false,
      })
      tx.set(assistantMessageRef, {
        chatId: uid,
        userId: uid,
        sender: "assistant",
        text: t.humanConnecting,
        createdAt: FieldValue.serverTimestamp(),
        readByUser: false,
        readByAdmin: true,
      })
      tx.set(
        chatRef,
        {
          userId: uid,
          userName,
          userEmail,
          language,
          needsHuman: true,
          humanRequestedAt: FieldValue.serverTimestamp(),
          handoverCount,
          lastMessage: t.humanConnecting.slice(0, 200),
          lastMessageAt: FieldValue.serverTimestamp(),
          unreadAdmin: FieldValue.increment(1),
          unreadUser: 1,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      )
      return { outcome: "requested" as const, sessionKey }
    })

    if (outcome === "closed") {
      return NextResponse.json({ error: "Chat is closed" }, { status: 400 })
    }
    if (outcome === "requested") {
      // Fire-and-forget inside the helper (never throws): one alert email
      // per handover session, quota-aware.
      await sendAdminHandoverAlert({
        db,
        sessionKey,
        uid,
        name: userName,
        email: userEmail,
        message: t.humanRequest,
      })
    }

    return NextResponse.json({ success: true, alreadyRequested: outcome === "already" })
  } catch (error: any) {
    console.error("Request human handover failed:", error)
    return NextResponse.json({ error: "Failed to request a live person" }, { status: 500 })
  }
}
