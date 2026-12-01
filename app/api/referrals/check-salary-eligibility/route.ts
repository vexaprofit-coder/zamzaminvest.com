import { type NextRequest, NextResponse } from "next/server"
import { checkAndCreatePendingSalary } from "@/lib/referral-salary-service"

// NOTE: referral salaries are DISABLED — rates not confirmed (see
// lib/referral-salary-service.ts). checkAndCreatePendingSalary currently
// returns { success: false, message: "Referral salaries are not configured yet." }
// and creates nothing. This route stays as the read-through for that answer.

export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    const result = await checkAndCreatePendingSalary(userId)

    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] Error checking salary eligibility:", error)
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
