/**
 * POST /api/chat/admin-reply — admin replies in a user's assistant thread.
 *
 * Auth: Bearer Firebase ID token; caller must have role "admin" on their
 * users/{uid} doc (and be on ADMIN_EMAILS when the allowlist is set) —
 * same check as app/api/process-deposit. Writes the admin message to
 * chatMessages, updates the chats thread, and notifies the user. The
 * notification email (template "admin_chat_reply") is sent by the caller
 * path in lib/email.ts when configured — see sendAdminChatReplyEmail.
 */
import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createUserNotification } from "@/lib/server-notifications"
import { adminChatReplyEmail } from "@/lib/email-templates"
import { displayNameOf, sendZamzamEmail } from "@/lib/email"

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

    const adminId = decodedToken.uid
    const adminSnap = await db.collection("users").doc(adminId).get()
    if (!adminSnap.exists) {
      return NextResponse.json({ error: "Unauthorized - Admin user not found" }, { status: 403 })
    }
    const adminData = adminSnap.data() || {}
    if (adminData.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized - Admin role required" }, { status: 403 })
    }
    const allowlist = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
    const callerEmail = String(decodedToken.email || "").toLowerCase()
    if (allowlist.length > 0 && !allowlist.includes(callerEmail)) {
      return NextResponse.json({ error: "Unauthorized - Email not on admin allowlist" }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const userId = String(body?.userId || "").trim()
    const text = String(body?.text || "").trim()
    if (!userId || !text) {
      return NextResponse.json({ error: "userId and text are required" }, { status: 400 })
    }
    if (text.length > 4000) {
      return NextResponse.json({ error: "Reply is too long" }, { status: 400 })
    }

    const userSnap = await db.collection("users").doc(userId).get()
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const messageRef = db.collection("chatMessages").doc()
    const chatRef = db.collection("chats").doc(userId)
    await db.runTransaction(async (tx) => {
      tx.set(messageRef, {
        chatId: userId,
        userId,
        sender: "admin",
        text,
        createdAt: FieldValue.serverTimestamp(),
        readByUser: false,
        readByAdmin: true,
      })
      tx.set(
        chatRef,
        {
          userId,
          lastMessage: text.slice(0, 200),
          lastMessageAt: FieldValue.serverTimestamp(),
          unreadUser: FieldValue.increment(1),
          unreadAdmin: 0,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      )
    })

    await createUserNotification({
      db,
      userId,
      title: "Admin replied to your chat",
      message: text.slice(0, 200),
      type: "info",
      priority: "normal",
      metadata: { event: "admin_chat_reply", messageId: messageRef.id },
      dedupeKey: `admin-chat-reply:${messageRef.id}`,
    })

    // (o) Admin-chat-reply email (best-effort).
    {
      const userData = userSnap.data() || {}
      const userEmail = String(userData.email || "")
      if (userEmail) {
        await sendZamzamEmail({
          to: userEmail,
          email: adminChatReplyEmail({ name: displayNameOf(userData), preview: text.slice(0, 300) }),
          templateId: "admin_chat_reply",
        })
      }
    }

    return NextResponse.json({ success: true, messageId: messageRef.id })
  } catch (error: any) {
    console.error("Admin chat reply failed:", error)
    return NextResponse.json({ error: error?.message || "Failed to send reply" }, { status: 500 })
  }
}
