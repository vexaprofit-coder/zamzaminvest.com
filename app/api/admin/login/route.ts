import { NextResponse, type NextRequest } from "next/server"
import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { normalizeEmailAddress, syncFirestoreUserToAuth } from "@/lib/server-auth-sync"
import { checkRateLimit, clearRateLimit } from "@/lib/rate-limit"
import * as bcrypt from "bcryptjs"

export const runtime = "nodejs"

// SECURITY AUDIT 2026-12-04: this is the admin front door and it had NO
// rate limit — anyone could brute-force an admin password forever
// (bcrypt is slow, but unlimited guesses still win eventually). Max 5
// attempts per 15 minutes per email; a successful login clears the bucket.
const MAX_ADMIN_LOGIN_ATTEMPTS = 5
const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000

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

    if (!email || !password || password.length > 128) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 })
    }

    const limited = await checkRateLimit({
      key: `admin-login:${email}`,
      max: MAX_ADMIN_LOGIN_ATTEMPTS,
      windowMs: ADMIN_LOGIN_WINDOW_MS,
    })
    if (!limited.allowed) {
      return NextResponse.json(
        { error: "Too many failed admin sign-in attempts. Please wait 15 minutes and try again." },
        { status: 429 },
      )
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
    await clearRateLimit(`admin-login:${email}`)
    return NextResponse.json({
      success: true,
      token,
    })
  } catch (error: any) {
    console.error("[ADMIN_LOGIN]", error?.message || error)
    return NextResponse.json({ error: "Admin login failed" }, { status: 500 })
  }
}
