import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const normalizeText = (value: unknown) => {
  if (typeof value !== "string") return ""
  return value.trim()
}

const verifyAdmin = async (request: NextRequest) => {
  const authHeader = request.headers.get("authorization")
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null

  if (!token) {
    throw new Error("Unauthorized")
  }

  const { auth, db } = ensureAdminInitialized()
  const decoded = await auth.verifyIdToken(token)
  const adminSnap = await db.collection("users").doc(decoded.uid).get()

  if (!adminSnap.exists) {
    throw new Error("Unauthorized")
  }

  const adminData = adminSnap.data() || {}
  if (adminData.role !== "admin") {
    throw new Error("Unauthorized")
  }

  const allowlist = parseAllowlist(process.env.ADMIN_EMAILS)
  const email = (decoded.email || "").toLowerCase()
  if (allowlist.length > 0 && !allowlist.includes(email)) {
    throw new Error("Unauthorized")
  }

  return { adminId: decoded.uid, auth, db }
}

const deleteCollectionMatches = async (collectionName: string, field: string, value: string) => {
  const { db } = ensureAdminInitialized()
  const snapshot = await db.collection(collectionName).where(field, "==", value).get()
  if (snapshot.empty) return

  let batch = db.batch()
  let operationCount = 0

  for (const docSnap of snapshot.docs) {
    batch.delete(docSnap.ref)
    operationCount += 1

    if (operationCount === 400) {
      await batch.commit()
      batch = db.batch()
      operationCount = 0
    }
  }

  if (operationCount > 0) {
    await batch.commit()
  }
}

const resolveAuthTargetUid = async (auth: Awaited<ReturnType<typeof ensureAdminInitialized>>["auth"], userId: string, email?: string) => {
  try {
    const record = await auth.getUser(userId)
    return record.uid
  } catch (error: any) {
    if (error?.code !== "auth/user-not-found") {
      throw error
    }
  }

  if (email) {
    try {
      const record = await auth.getUserByEmail(email)
      return record.uid
    } catch (error: any) {
      if (error?.code !== "auth/user-not-found") {
        throw error
      }
    }
  }

  return null
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { adminId, auth, db } = await verifyAdmin(request)
    const { userId } = await params
    const body = await request.json().catch(() => ({}))

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    const firstName = normalizeText(body.firstName)
    const lastName = normalizeText(body.lastName)
    const email = normalizeText(body.email).toLowerCase()
    const phone = normalizeText(body.phone)
    const role = normalizeText(body.role)
    const displayName = `${firstName} ${lastName}`.trim()

    const userRef = db.collection("users").doc(userId)
    const userSettingsRef = db.collection("userSettings").doc(userId)
    const userSnap = await userRef.get()
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }
    const existingUserData = userSnap.data() || {}

    const updateData: Record<string, unknown> = {
      updatedAt: FieldValue.serverTimestamp(),
    }
    const authUpdate: Record<string, unknown> = {}

    if ("firstName" in body) updateData.firstName = firstName
    if ("lastName" in body) updateData.lastName = lastName
    if ("email" in body && email) {
      updateData.email = email
      authUpdate.email = email
    }
    if ("phone" in body) updateData.phone = phone
    if ("role" in body && role) updateData.role = role

    if ("firstName" in body || "lastName" in body) {
      updateData.displayName = displayName
      authUpdate.displayName = displayName
    }

    if ("isBanned" in body) {
      const isBanned = Boolean(body.isBanned)
      updateData.isBanned = isBanned
      updateData.bannedAt = isBanned ? FieldValue.serverTimestamp() : null
      updateData.bannedReason = isBanned ? normalizeText(body.bannedReason) : null
      updateData.bannedBy = isBanned ? adminId : null
      updateData.accountStatus = isBanned ? "banned" : "active"
      updateData.isActive = !isBanned
      authUpdate.disabled = isBanned
    }

    if ("accountStatus" in body) {
      updateData.accountStatus = normalizeText(body.accountStatus)
    }

    if ("isActive" in body) {
      updateData.isActive = Boolean(body.isActive)
    }

    const authTargetUid = await resolveAuthTargetUid(auth, userId, String(existingUserData.email || email || ""))
    if (authTargetUid) {
      updateData.authUid = authTargetUid
    }

    await userRef.set(updateData, { merge: true })

    if ("firstName" in body || "lastName" in body || "phone" in body) {
      await userSettingsRef.set(
        {
          ...(displayName ? { displayName } : {}),
          ...(phone || "phone" in body ? { phone } : {}),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      )
    }

    if (Object.keys(authUpdate).length > 0 && authTargetUid) {
      await auth.updateUser(authTargetUid, authUpdate)
    }

    const updatedSnap = await userRef.get()
    return NextResponse.json({
      success: true,
      user: { id: userId, ...(updatedSnap.data() || {}) },
    })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    return NextResponse.json({ error: error?.message || "Failed to update user" }, { status })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { auth, db } = await verifyAdmin(request)
    const { userId } = await params

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    const userSnap = await db.collection("users").doc(userId).get()
    const userData = userSnap.data() || {}
    const authTargetUid = await resolveAuthTargetUid(auth, userId, String(userData.email || ""))

    await Promise.all([
      db.collection("users").doc(userId).delete(),
      db.collection("userStats").doc(userId).delete(),
      db.collection("userSettings").doc(userId).delete(),
      db.collection("user_otps").doc(userId).delete().catch(() => undefined),
      deleteCollectionMatches("userActivities", "userId", userId),
      deleteCollectionMatches("investments", "userId", userId),
      deleteCollectionMatches("transactions", "userId", userId),
      deleteCollectionMatches("deposits", "userId", userId),
      deleteCollectionMatches("withdrawals", "userId", userId),
      deleteCollectionMatches("userNotifications", "userId", userId),
      deleteCollectionMatches("referrals", "referredUserId", userId),
      deleteCollectionMatches("referrals", "referrerId", userId),
    ])

    try {
      if (authTargetUid) {
        await auth.deleteUser(authTargetUid)
      }
    } catch (error: any) {
      if (error?.code !== "auth/user-not-found") {
        throw error
      }
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    const status = error?.message === "Unauthorized" ? 403 : 500
    return NextResponse.json({ error: error?.message || "Failed to delete user" }, { status })
  }
}
