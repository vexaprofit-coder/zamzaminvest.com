import { NextResponse } from "next/server"
import { isFirebaseConfigured } from "@/lib/firebase-config"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const timestamp = new Date().toLocaleString()

    // Get environment information
    const env = {
      nodeEnv: process.env.NODE_ENV || "development",
      vercelEnv: process.env.VERCEL_ENV || "development",
      vercelUrl: process.env.VERCEL_URL || "localhost",
      hasRequiredVars: checkRequiredVars(),
      missingVars: getMissingVars(),
    }

    // Get client information (this will be minimal in a server context)
    const client = {
      host: process.env.VERCEL_URL || "localhost",
    }

    return NextResponse.json({
      status: "ok",
      timestamp,
      env,
      client,
    })
  } catch (error) {
    console.error("Health check error:", error)
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toLocaleString(),
      },
      { status: 500 },
    )
  }
}

// Helper functions
// NOTE: client web config is env vars with the reused vexa-a7d64 defaults
// (lib/firebase-config.ts) — env absence is NOT a failure there, so the
// client check uses the EFFECTIVE config (isFirebaseConfigured), not env
// presence. Server Admin SDK credentials come ONLY from env
// (FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY or
// FIREBASE_SERVICE_ACCOUNT_JSON) — set from Gamca's original service
// account; they were NOT in the zip (see FIREBASE-SETUP.md §6).
const CLIENT_VARS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
]

// Admin SDK credentials: EITHER (client email + private key) OR the whole
// service-account JSON. Requiring both forms would false-alarm.
const hasAdminCreds = () =>
  (Boolean(process.env.FIREBASE_CLIENT_EMAIL) && Boolean(process.env.FIREBASE_PRIVATE_KEY)) ||
  Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)

function checkRequiredVars() {
  return (
    isFirebaseConfigured() &&
    Boolean(process.env.RESEND_API_KEY) &&
    Boolean(process.env.CRON_SECRET) &&
    hasAdminCreds()
  )
}

function getMissingVars() {
  // Report env names for the operator; the Firebase client vars are only
  // "missing" when the effective config is unconfigured (defaults apply).
  const missing: string[] = []
  if (!isFirebaseConfigured()) missing.push(...CLIENT_VARS)
  if (!process.env.RESEND_API_KEY) missing.push("RESEND_API_KEY")
  if (!process.env.CRON_SECRET) missing.push("CRON_SECRET")
  if (!hasAdminCreds()) missing.push("FIREBASE_CLIENT_EMAIL+FIREBASE_PRIVATE_KEY (or FIREBASE_SERVICE_ACCOUNT_JSON)")

  return missing
}
