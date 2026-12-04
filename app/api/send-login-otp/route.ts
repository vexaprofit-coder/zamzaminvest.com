/**
 * POST /api/send-login-otp — generate + send a login code (SECURITY AUDIT 2026-12-04).
 *
 * The OTP is generated SERVER-SIDE with crypto.randomInt and stored in
 * `user_otps/{uid}` via the Admin SDK. The old flow generated the code in
 * the browser with Math.random and wrote it to Firestore from the client —
 * and `user_otps` rules were `allow read, write: if true`, so ANYONE could
 * read any user's live OTP and take over the account. Both holes are closed:
 * the client never sees or stores the code, and the rules now keep
 * `user_otps` admin-only.
 *
 * Body: { email, userId? }. The email must belong to the user (when both
 * are given they must agree) — a caller cannot mint codes for an address
 * they do not own the account of, beyond the normal "this email has an
 * account" signal that forgot-password already gives.
 *
 * Rate limits (per user): at most one code per 60s, at most 5 per hour —
 * so this route cannot be used to mail-bomb an address.
 *
 * The code is NEVER logged and NEVER returned in the response. The email
 * carries a one-tap auto-verify link (/login?code=&uid=&email=); the code
 * in the URL is the same 6-digit code already in the email, and the server
 * still enforces its 10-minute expiry + attempt limit on verify.
 */
import { randomInt } from "crypto"
import { type NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { loginCodeEmail, ZAMZAM_SITE_URL } from "@/lib/email-templates"

export const runtime = "nodejs"

const OTP_EXPIRY_MS = 10 * 60 * 1000
const MIN_RESEND_MS = 60 * 1000
const MAX_PER_HOUR = 5

export async function POST(request: NextRequest) {
  try {
    const { email, userId } = await request.json().catch(() => ({}))
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : ""
    const requestedUserId = typeof userId === "string" ? userId.trim() : ""

    if (!normalizedEmail && !requestedUserId) {
      return NextResponse.json({ error: "Email or user ID is required" }, { status: 400 })
    }
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 })
    }

    const { db } = ensureAdminInitialized()

    // Resolve the account — by uid when given, else by email. Never trust
    // the caller's claim: the stored doc's email is authoritative.
    let userSnap: FirebaseFirestore.DocumentSnapshot | null = null
    if (requestedUserId) {
      const snap = await db.collection("users").doc(requestedUserId).get()
      if (snap.exists) userSnap = snap
    }
    if (!userSnap && normalizedEmail) {
      const q = await db.collection("users").where("email", "==", normalizedEmail).limit(1).get()
      if (!q.empty) userSnap = q.docs[0]
    }
    if (!userSnap) {
      // Same answer as forgot-password: do not reveal whether the account
      // exists, and do not create an OTP for a non-account.
      return NextResponse.json({ success: true, message: "If an account exists, a code was sent." })
    }

    const accountId = userSnap.id
    const accountEmail = String(userSnap.data()?.email || "").trim().toLowerCase()
    if (!accountEmail) {
      return NextResponse.json({ success: true, message: "If an account exists, a code was sent." })
    }
    if (normalizedEmail && normalizedEmail !== accountEmail) {
      return NextResponse.json({ error: "Email does not match this account." }, { status: 400 })
    }
    if (requestedUserId && requestedUserId !== accountId) {
      return NextResponse.json({ error: "User ID does not match this account." }, { status: 400 })
    }

    // Rate limits: 60s between codes + 5/hour, per account.
    const otpDocRef = db.collection("user_otps").doc(accountId)
    const otpSnap = await otpDocRef.get()
    const otpData = otpSnap.exists ? otpSnap.data() || {} : {}
    const lastSentMs = otpData.lastSentAt?.toMillis ? otpData.lastSentAt.toMillis() : 0
    if (lastSentMs && Date.now() - lastSentMs < MIN_RESEND_MS) {
      return NextResponse.json(
        { error: "A code was just sent. Please wait a minute before requesting a new one." },
        { status: 429 },
      )
    }
    const hourly = await checkRateLimit({
      key: `otp-send:${accountId}`,
      max: MAX_PER_HOUR,
      windowMs: 60 * 60 * 1000,
    })
    if (!hourly.allowed) {
      return NextResponse.json(
        { error: "Too many codes sent. Please wait an hour and try again." },
        { status: 429 },
      )
    }

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "Email service not configured" }, { status: 500 })
    }

    // Cryptographically secure 6-digit code, server-side only.
    const otp = String(randomInt(100000, 1000000))
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS)
    await otpDocRef.set({
      otp,
      email: accountEmail,
      createdAt: FieldValue.serverTimestamp(),
      lastSentAt: FieldValue.serverTimestamp(),
      expiresAt,
      status: "pending",
      attempts: 0,
    })

    let origin = ZAMZAM_SITE_URL
    try {
      origin = new URL(request.url).origin || ZAMZAM_SITE_URL
    } catch {
      // fall back to the production site URL
    }
    // One-tap auto-verify link: admins land on /admin-login (their OTP
    // gate lives there), users on /login. The code in the URL is the same
    // 6-digit code already in the email, and the server still enforces its
    // 10-minute expiry + attempt limit on verify.
    const isAdminAccount = String(userSnap.data()?.role || "").toLowerCase() === "admin"
    const verifyPath = isAdminAccount ? "/admin-login" : "/login"
    const verifyUrl = `${origin}${verifyPath}?code=${encodeURIComponent(otp)}&uid=${encodeURIComponent(accountId)}&email=${encodeURIComponent(accountEmail)}`
    const codeEmail = loginCodeEmail({
      name: accountEmail.split("@")[0],
      code: otp,
      verifyUrl,
    })

    const resend = new Resend(apiKey)
    const fromEmail = process.env.SMTP_FROM_EMAIL || "noreply@zamzaminvest.com"
    const { data, error } = await resend.emails.send({
      from: `Zamzam Invest Security <${fromEmail}>`,
      to: accountEmail,
      subject: codeEmail.subject,
      html: codeEmail.html,
      text: codeEmail.text,
      headers: {
        "X-Priority": "1",
        "X-MSMail-Priority": "High",
        Importance: "high",
      },
    })

    if (error) {
      // Code stays valid — the user can re-request it.
      await otpDocRef.set({ status: "failed" }, { merge: true }).catch(() => {})
      return NextResponse.json({ error: "Could not send the code. Please try again." }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: "OTP sent successfully", resendId: data?.id })
  } catch (error: any) {
    console.error("[SEND_LOGIN_OTP]", error?.message || error)
    return NextResponse.json({ error: "Failed to send OTP" }, { status: 500 })
  }
}
