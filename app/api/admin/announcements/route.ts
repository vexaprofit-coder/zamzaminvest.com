import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createBroadcastNotification } from "@/lib/server-notifications"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    if (!decoded.uid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userSnap = await db.collection("users").doc(decoded.uid).get()
    if (!userSnap.exists || userSnap.data()?.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const title = String(body?.title || "").trim()
    const message = String(body?.message || "").trim()
    const sendAsNotification = Boolean(body?.sendAsNotification)

    if (!title || !message) {
      return NextResponse.json({ error: "Title and message are required" }, { status: 400 })
    }

    const announcementRef = await db.collection("adminAnnouncements").add({
      title,
      message,
      active: true,
      sendAsNotification,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: decoded.uid,
    })

    if (sendAsNotification) {
      const usersSnapshot = await db.collection("users").get()
      await createBroadcastNotification({
        db,
        userIds: usersSnapshot.docs.map((doc) => doc.id),
        title,
        message,
        type: "info",
        priority: "normal",
        createdBy: decoded.uid,
        metadata: {
          event: "announcement",
          announcementId: announcementRef.id,
        },
      })
    }

    return NextResponse.json({ success: true, id: announcementRef.id })
  } catch (error: any) {
    console.error("[ADMIN_ANNOUNCEMENT_POST]", error)
    return NextResponse.json({ error: error?.message || "Internal error" }, { status: 500 })
  }
}
