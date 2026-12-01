import { NextResponse } from "next/server"

export async function GET() {
  // DISABLED: Automatic email queue processing
  console.log("🛑 Email queue processing is DISABLED")

  return NextResponse.json({
    success: true,
    message: "Email queue processing is disabled",
    timestamp: new Date().toISOString(),
  })
}

export async function POST() {
  // DISABLED: Automatic email queue processing
  console.log("🛑 Email queue processing is DISABLED")

  return NextResponse.json({
    success: true,
    message: "Email queue processing is disabled",
    timestamp: new Date().toISOString(),
  })
}
