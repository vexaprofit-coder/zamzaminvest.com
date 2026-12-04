import { NextResponse, type NextRequest } from "next/server"

// SECURITY AUDIT 2026-12-04: even a disabled stub should not answer
// unauthenticated callers — gate it on CRON_SECRET like the live crons.
const checkCronSecret = (request: NextRequest) => {
  if (!process.env.CRON_SECRET) return false
  return request.headers.get("authorization") === `Bearer ${process.env.CRON_SECRET}`
}

export async function GET(request: NextRequest) {
  // DISABLED: Automatic email queue processing
  if (!checkCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  console.log("🛑 Email queue processing is DISABLED")

  return NextResponse.json({
    success: true,
    message: "Email queue processing is disabled",
    timestamp: new Date().toISOString(),
  })
}

export async function POST(request: NextRequest) {
  // DISABLED: Automatic email queue processing
  if (!checkCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  console.log("🛑 Email queue processing is DISABLED")

  return NextResponse.json({
    success: true,
    message: "Email queue processing is disabled",
    timestamp: new Date().toISOString(),
  })
}
