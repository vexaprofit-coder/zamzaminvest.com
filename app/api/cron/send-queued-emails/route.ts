import { NextResponse } from "next/server"

export async function GET() {
  // DISABLED: Automatic email sending to prevent spam
  console.log("🛑 Auto email sending is DISABLED")

  return NextResponse.json({
    success: true,
    message: "Auto email sending is disabled",
    timestamp: new Date().toISOString(),
  })
}

export async function POST() {
  // DISABLED: Automatic email sending to prevent spam
  console.log("🛑 Auto email sending is DISABLED")

  return NextResponse.json({
    success: true,
    message: "Auto email sending is disabled",
    timestamp: new Date().toISOString(),
  })
}
