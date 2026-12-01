import { NextResponse, type NextRequest } from "next/server"
import { FieldValue } from "firebase-admin/firestore"
import { ensureAdminInitialized } from "@/lib/firebase-admin"

export const runtime = "nodejs"

const normalizeText = (value: unknown) => {
  if (typeof value !== "string") return ""
  return value.trim()
}

export async function PATCH(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { auth, db } = ensureAdminInitialized()
    const decoded = await auth.verifyIdToken(token)
    const userId = decoded.uid

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json().catch(() => ({}))
    const displayName = normalizeText(body.displayName)
    const phone = normalizeText(body.phone)
    const photoURL = normalizeText(body.photoURL || body.profilePicture)

    if (!displayName) {
      return NextResponse.json({ error: "Display name is required" }, { status: 400 })
    }

    const userRef = db.collection("users").doc(userId)
    const userSettingsRef = db.collection("userSettings").doc(userId)

    await auth.updateUser(userId, {
      displayName,
      ...(photoURL ? { photoURL } : {}),
    })

    await userRef.set(
      {
        displayName,
        phone,
        ...(photoURL ? { photoURL, profilePicture: photoURL } : {}),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )

    await userSettingsRef.set(
      {
        displayName,
        phone,
        ...(photoURL ? { profilePicture: photoURL } : {}),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )

    const updatedUserSnap = await userRef.get()
    const updatedUser = updatedUserSnap.data() || {}

    return NextResponse.json({
      success: true,
      user: {
        id: userId,
        email: decoded.email || "",
        displayName: updatedUser.displayName || displayName,
        phone: updatedUser.phone || phone,
        photoURL: updatedUser.photoURL || updatedUser.profilePicture || photoURL || null,
      },
    })
  } catch (error: any) {
    console.error("Profile update failed:", error)
    return NextResponse.json({ error: error?.message || "Failed to update profile" }, { status: 500 })
  }
}
