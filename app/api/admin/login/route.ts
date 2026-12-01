import { NextResponse, type NextRequest } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { normalizeEmailAddress, syncFirestoreUserToAuth } from "@/lib/server-auth-sync"
import * as bcrypt from "bcryptjs"

export const runtime = "nodejs"

const parseAllowlist = (value?: string) =>
  (value || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const email = normalizeEmailAddress(body.email)
    const password = typeof body.password === "string" ? body.password : ""

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 })
    }

    const { auth, db } = ensureAdminInitialized()
    const userQuery = await db.collection("users").where("email", "==", email).limit(1).get()

    if (userQuery.empty) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
    }

    const userDoc = userQuery.docs[0]
    const userData = userDoc.data() || {}

    if (userData.role !== "admin") {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    const allowlist = parseAllowlist(process.env.ADMIN_EMAILS)
    if (allowlist.length > 0 && !allowlist.includes(email)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    const passwordHash = typeof userData.password === "string" ? userData.password : ""
    if (!passwordHash) {
      return NextResponse.json(
        {
          error: "Admin account needs a password reset before it can sign in.",
          requiresPasswordReset: true,
        },
        { status: 401 },
      )
    }

    const passwordMatches = await bcrypt.compare(password, passwordHash)
    if (!passwordMatches) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
    }

    const displayName =
      String(userData.displayName || "").trim() ||
      `${String(userData.firstName || "").trim()} ${String(userData.lastName || "").trim()}`.trim()

    const { uid: authUid } = await syncFirestoreUserToAuth({
      auth,
      userId: userDoc.id,
      authUid: String(userData.authUid || ""),
      email,
      displayName,
      password,
    })

    await userDoc.ref.set(
      {
        authUid,
        updatedAt: new Date(),
      },
      { merge: true },
    )

    const token = await auth.createCustomToken(authUid)
    return NextResponse.json({
      success: true,
      token,
    })
  } catch (error: any) {
    console.error("Admin fallback login failed:", error)
    return NextResponse.json({ error: error?.message || "Admin login failed" }, { status: 500 })
  }
}
