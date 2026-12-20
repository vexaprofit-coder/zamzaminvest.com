/**
 * POST /api/auth/google-profile — Continue with Google (2026-12-17).
 *
 * Called right after signInWithPopup. The caller's Firebase ID token is
 * verified server-side and must come from the Google provider; nothing
 * client-supplied (uid/email/name) is trusted beyond the referral code.
 *
 * First Google sign-in: creates users/{uid} exactly like email signup
 * (referral code generated, referredBy + referral relationship when a
 * valid ?ref= code was carried over) EXCEPT emailVerified is true and no
 * verification mail is sent — Google emails arrive pre-verified. This
 * must be server-side: Firestore rules forbid the client writing
 * emailVerified: true on create, by design.
 *
 * Returning Google user (or an existing password account Firebase linked
 * to Google): the existing profile is reused, never duplicated; suspended
 * and admin accounts are refused here just like password login.
 *
 * Google users skip the email OTP (see loginWithGoogle in lib/auth.ts).
 */
import { type NextRequest, NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"

import { ensureAdminInitialized } from "@/lib/firebase-admin"
import { createReferralRelationship, findReferrerByCode } from "@/lib/server-referrals"
import { sendAdminSignupAlert } from "@/lib/admin-signup-alert"

export const runtime = "nodejs"

const REFERRAL_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

const generateReferralCode = (): string => {
  let code = ""
  for (let i = 0; i < 8; i++) {
    code += REFERRAL_CODE_CHARS[Math.floor(Math.random() * REFERRAL_CODE_CHARS.length)]
  }
  return code
}

const publicUser = (id: string, data: Record<string, any>) => ({
  id,
  email: data.email || "",
  displayName: data.displayName || null,
  photoURL: data.photoURL || data.profilePicture || null,
  avatar: data.avatar || null,
  role: data.role || "user",
  emailVerified: true,
  isActive: data.isActive !== false,
  firstName: data.firstName,
  lastName: data.lastName,
  phone: data.phone,
  countryCode: data.countryCode,
  referralCode: data.referralCode,
  referredBy: data.referredBy,
  twoFactorEnabled: data.twoFactorEnabled || false,
  accountStatus: data.accountStatus || "active",
})

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization")
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null
    if (!token) {
      return NextResponse.json({ error: "Sign-in required. Please try again." }, { status: 401 })
    }
    const body = await request.json().catch(() => ({}))
    const referralCode = String(body?.referralCode || "").trim().toUpperCase() || null

    const { auth, db } = ensureAdminInitialized()
    let decoded
    try {
      decoded = await auth.verifyIdToken(token)
    } catch {
      return NextResponse.json({ error: "Session expired. Please try again." }, { status: 401 })
    }
    // Only a real Google sign-in may create a pre-verified profile.
    if (decoded.firebase?.sign_in_provider !== "google.com") {
      return NextResponse.json({ error: "Google sign-in required." }, { status: 403 })
    }
    const uid = decoded.uid
    const email = String(decoded.email || "").trim().toLowerCase()
    if (!email || decoded.email_verified !== true) {
      return NextResponse.json(
        { error: "Your Google email is not verified. Please verify it with Google first." },
        { status: 403 },
      )
    }
    const displayName = String(decoded.name || "").trim() || email.split("@")[0]
    const photoURL = typeof decoded.picture === "string" ? decoded.picture : null

    const userRef = db.collection("users").doc(uid)
    const existing = await userRef.get()
    // A doc without email is not a profile (presence/onboarding stub
    // from the old set-merge writes). Treat it as first sign-in below
    // so the full profile is created instead of stranding the user.
    const hasProfile = existing.exists && Boolean(existing.data()?.email)

    if (hasProfile) {
      const data = existing.data() || {}
      if (data.accountStatus === "suspended" || data.isBanned === true) {
        return NextResponse.json(
          { error: "Your account has been banned or suspended. Please email support@zamzaminvest.com to appeal." },
          { status: 403 },
        )
      }
      if (data.role === "admin") {
        return NextResponse.json(
          { error: "Admin accounts must use the admin login page." },
          { status: 403 },
        )
      }
      // Reuse the profile as-is; only record the Google provider, the
      // now-verified email, and fill a missing photo/name. Never refill
      // the Gmail photo when a preset avatar is chosen — picking an
      // avatar clears the photo on purpose, and refilling it here made
      // the Gmail photo override the avatar on every Google login.
      await userRef.set(
        {
          authProviders: FieldValue.arrayUnion("google.com"),
          emailVerified: true,
          ...(data.photoURL || data.profilePicture || data.avatar || !photoURL ? {} : { photoURL }),
          ...(data.displayName ? {} : { displayName }),
          lastLoginAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      )
      return NextResponse.json({ success: true, isNewUser: false, user: publicUser(uid, data) })
    }

    // First Google sign-in — create the profile like email signup.
    // An invalid referral code never strands a Google account (the Auth
    // user already exists): it is ignored, referredBy stays null.
    let referredBy: string | null = null
    if (referralCode) {
      const referrer = await findReferrerByCode(db, referralCode).catch(() => null)
      if (referrer?.id && referrer.id !== uid) referredBy = referralCode
    }

    let ownReferralCode = generateReferralCode()
    for (let attempt = 0; attempt < 5; attempt++) {
      const clash = await db.collection("users").where("referralCode", "==", ownReferralCode).limit(1).get()
      if (clash.empty) break
      ownReferralCode = generateReferralCode()
    }

    const [firstName, ...rest] = displayName.split(/\s+/)
    const userData = {
      email,
      firstName: firstName || "",
      lastName: rest.join(" "),
      phone: "",
      countryCode: "+1",
      displayName,
      photoURL,
      role: "user",
      createdAt: FieldValue.serverTimestamp(),
      referredBy,
      referralCode: ownReferralCode,
      // Google pre-verified the email — no verification mail is sent.
      emailVerified: true,
      isActive: true,
      accountStatus: "active",
      twoFactorEnabled: false,
      registrationStep: "completed",
      activatedAt: FieldValue.serverTimestamp(),
      detectedCountry: null,
      detectedCity: null,
      detectedRegion: null,
      ipAddress: null,
      timezone: null,
      registrationSource: "google",
      authProviders: ["google.com"],
      lastLoginAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }
    await userRef.set(userData)

    if (referredBy) {
      // Non-fatal: referredBy is stored, and ensureReferralRelationshipForUser
      // can repair the relationship later if this write fails.
      try {
        await createReferralRelationship({
          db,
          referralCode: referredBy,
          referredUserId: uid,
          referredUserEmail: email,
          referredUserName: displayName,
        })
      } catch (referralError) {
        console.error("[GOOGLE_PROFILE] referral relationship failed:", referralError)
      }
    }

    // Admin alert: exactly once per new Google user (idempotent claim).
    await sendAdminSignupAlert({ db, uid, email, name: displayName, source: "google", referralCode: referredBy })

    return NextResponse.json({ success: true, isNewUser: true, user: publicUser(uid, userData) })
  } catch (error: any) {
    console.error("[GOOGLE_PROFILE]", error?.message || error)
    return NextResponse.json({ error: "Google sign-in failed. Please try again." }, { status: 500 })
  }
}
