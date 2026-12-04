/**
 * POST /api/chat/close — admin closes a user's chat thread.
 *
 * Auth: Bearer Firebase ID token; caller must have role "admin" on their
 * users/{uid} doc (and be on ADMIN_EMAILS when the allowlist is set) —
 * same check as /api/chat/admin-reply and /api/chat/resolve-human.
 *
 * SEPARATE from resolve-human: resolve hands the thread back to
 * auto-replies, close ENDS the thread. Posts the closing reply from
 * support (sender "admin", in the user's language), marks the thread
 * closed (closedReason "admin") and clears needsHuman. The user then
 * sees "This chat is closed" + the 5-star rating prompt, and can start
 * a new chat. The admin inbox live-updates via its chats subscription.
 */
import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createUserNotification } from "@/lib/server-notifications"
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
    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 })
    }

    const userSnap = await db.collection("users").doc(userId).get()
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const chatSnap = await db.collection("chats").doc(userId).get()
    if (!chatSnap.exists) {
      return NextResponse.json({ error: "Chat not found" }, { status: 404 })
    }
    if (chatSnap.data?.()?.status === "closed") {
      return NextResponse.json({ error: "Chat is already closed" }, { status: 400 })
    }
    const language = String(chatSnap.data?.()?.language || "en")
    const text =
      language === "ar" ? ar.chat.chatClosed : language === "ur" ? ur.chat.chatClosed : en.chat.chatClosed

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
          status: "closed",
          closedAt: FieldValue.serverTimestamp(),
          closedReason: "admin",
          needsHuman: false,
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
      title: "Your support chat was closed",
      message: text.slice(0, 200),
      type: "info",
      priority: "normal",
      metadata: { event: "chat_closed", messageId: messageRef.id },
      dedupeKey: `chat-closed:${messageRef.id}`,
    })

    return NextResponse.json({ success: true, messageId: messageRef.id })
  } catch (error: any) {
    console.error("Close chat failed:", error)
    return NextResponse.json({ error: "Failed to close the chat" }, { status: 500 })
  }
}
