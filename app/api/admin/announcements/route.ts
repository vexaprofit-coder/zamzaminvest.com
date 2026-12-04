import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

/**
 * Admin only: Bearer Firebase ID token, users/{uid}.role === "admin", and
 * when the ADMIN_EMAILS allowlist env var is set the caller's email must be
 * on it — same pattern as /api/admin/process-withdrawal and
 * /api/admin/users/[userId]. Empty allowlist = role check alone (matches
 * /api/admin/authorize).
 */
const verifyAdmin = async (request: Request) => {
  const authHeader = request.headers.get("authorization")
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
  if (!token) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  }

  const { auth, db } = ensureAdminInitialized()
  const decoded = await auth.verifyIdToken(token)
  if (!decoded.uid) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
  }

  const userSnap = await db.collection("users").doc(decoded.uid).get()
  if (!userSnap.exists || userSnap.data()?.role !== "admin") {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) }
  }

  const allowlist = parseAllowlist(process.env.ADMIN_EMAILS)
  const email = (decoded.email || "").toLowerCase()
  if (allowlist.length > 0 && !allowlist.includes(email)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) }
  }

  return { auth, db, adminId: decoded.uid }
}

export async function POST(request: Request) {
  try {
    const verified = await verifyAdmin(request)
    if ("error" in verified) return verified.error
    const { db, adminId } = verified

    const body = await request.json().catch(() => ({}))
    // SECURITY AUDIT 2026-12-04: cap lengths — unbounded title/message
    // were stored verbatim and broadcast to every user.
    const title = String(body?.title || "").trim().slice(0, 200)
    const message = String(body?.message || "").trim().slice(0, 5000)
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
      createdBy: adminId,
    })

    if (sendAsNotification) {
      const { createBroadcastNotification } = await import("@/lib/server-notifications")
      const usersSnapshot = await db.collection("users").get()
      await createBroadcastNotification({
        db,
        userIds: usersSnapshot.docs.map((doc) => doc.id),
        title,
        message,
        type: "info",
        priority: "normal",
        createdBy: adminId,
        metadata: {
          event: "announcement",
          announcementId: announcementRef.id,
        },
      })
    }

    return NextResponse.json({ success: true, id: announcementRef.id })
  } catch (error: any) {
    console.error("[ADMIN_ANNOUNCEMENT_POST]", error)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}

/**
 * PATCH /api/admin/announcements — activate / deactivate an announcement.
 * Body: { id, active: boolean }. Deactivated announcements stop showing on
 * user dashboards (user feed filters active == true).
 */
export async function PATCH(request: Request) {
  try {
    const verified = await verifyAdmin(request)
    if ("error" in verified) return verified.error
    const { db } = verified

    const body = await request.json()
    const id = String(body?.id || "").trim()
    const active = Boolean(body?.active)
    if (!id) {
      return NextResponse.json({ error: "Announcement id is required" }, { status: 400 })
    }

    const ref = db.collection("adminAnnouncements").doc(id)
    const snap = await ref.get()
    if (!snap.exists) {
      return NextResponse.json({ error: "Announcement not found" }, { status: 404 })
    }

    await ref.update({ active, updatedAt: FieldValue.serverTimestamp() })
    return NextResponse.json({ success: true, id, active })
  } catch (error: any) {
    console.error("[ADMIN_ANNOUNCEMENT_PATCH]", error)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}

/** DELETE /api/admin/announcements — permanently remove an announcement. Body: { id }. */
export async function DELETE(request: Request) {
  try {
    const verified = await verifyAdmin(request)
    if ("error" in verified) return verified.error
    const { db } = verified

    const body = await request.json().catch(() => ({}))
    const id = String(body?.id || "").trim()
    if (!id) {
      return NextResponse.json({ error: "Announcement id is required" }, { status: 400 })
    }

    const ref = db.collection("adminAnnouncements").doc(id)
    const snap = await ref.get()
    if (!snap.exists) {
      return NextResponse.json({ error: "Announcement not found" }, { status: 404 })
    }

    await ref.delete()
    return NextResponse.json({ success: true, id })
  } catch (error: any) {
    console.error("[ADMIN_ANNOUNCEMENT_DELETE]", error)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
